import fs from 'node:fs/promises';
import path from 'node:path';
import { decodeSessionDirName, normalizePathKey } from './format.js';
import { discoverDshRoots, type DiscoveredRoot, type DiscoverRootsOptions } from './roots.js';
import {
  DESKTOP_CACHE_ENTRIES,
  DESKTOP_LOG_ENTRIES,
  PROTECTED_DSH_HOME_ENTRIES,
  STANDARD_PROFILES,
  inspectProfileInventory,
  isBackupName,
  type ProfileInventory,
  type ProtectionPolicy,
} from './safety.js';
import {
  CATEGORY_META_LIST,
  type DirectoryEntryItem,
  type DirectoryListing,
  type DriveInfo,
  type ProtectedReason,
  type StorageCategoryId,
  type StorageCategorySummary,
  type StorageItem,
  type StorageRootSummary,
  type StorageScanSnapshot,
} from './types.js';

export interface ScanOptions extends DiscoverRootsOptions {
  /** Currently active session id (if any) so its session folder is guarded from accidental deletion. */
  activeSessionId?: string;
  /** Abort signal to cancel an in-flight scan. */
  signal?: AbortSignal;
  /** Maximum concurrent filesystem operations. */
  concurrency?: number;
}

interface MeasureResult {
  bytes: number;
  fileCount: number;
  mtimeMs: number;
}

class Semaphore {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.limit) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active += 1;
    try {
      return await fn();
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

function checkAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const err = new Error('Storage scan was cancelled.');
    err.name = 'AbortError';
    throw err;
  }
}

/**
 * Measure total bytes, file count, and latest mtime of a file or directory tree.
 * Never follows symlinks so symlink loops or junctions into external folders cannot inflate totals.
 */
export async function measurePath(
  targetPath: string,
  sem: Semaphore,
  signal?: AbortSignal,
  skipChildNames?: ReadonlySet<string>,
): Promise<MeasureResult> {
  checkAborted(signal);
  let stat;
  try {
    stat = await sem.run(() => fs.lstat(targetPath));
  } catch {
    return { bytes: 0, fileCount: 0, mtimeMs: 0 };
  }

  if (stat.isSymbolicLink()) {
    return { bytes: 0, fileCount: 0, mtimeMs: stat.mtimeMs };
  }

  if (!stat.isDirectory()) {
    return { bytes: stat.size, fileCount: 1, mtimeMs: stat.mtimeMs };
  }

  let bytes = 0;
  let fileCount = 0;
  let maxMtime = stat.mtimeMs;

  const walkDir = async (dir: string, isRootLevel: boolean): Promise<void> => {
    checkAborted(signal);
    let entries;
    try {
      entries = await sem.run(() => fs.readdir(dir, { withFileTypes: true }));
    } catch {
      return;
    }

    const subdirs: string[] = [];
    for (const entry of entries) {
      if (isRootLevel && skipChildNames?.has(entry.name)) continue;
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        subdirs.push(full);
      } else if (entry.isFile()) {
        try {
          const st = await sem.run(() => fs.lstat(full));
          if (!st.isSymbolicLink()) {
            bytes += st.size;
            fileCount += 1;
            if (st.mtimeMs > maxMtime) maxMtime = st.mtimeMs;
          }
        } catch {
          // File disappeared or locked mid-scan; skip silently.
        }
      }
    }

    if (subdirs.length > 0) {
      await Promise.all(subdirs.map((sub) => walkDir(sub, false)));
    }
  };

  await walkDir(targetPath, true);
  return { bytes, fileCount, mtimeMs: maxMtime };
}

function makeItemId(rootId: string, relativePath: string): string {
  return `${rootId}:${relativePath.replaceAll('\\', '/')}`;
}

async function safeReaddir(dir: string): Promise<import('node:fs').Dirent[]> {
  try {
    return await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function scanDshHome(
  root: DiscoveredRoot,
  inventory: ProfileInventory,
  sem: Semaphore,
  options: ScanOptions,
): Promise<StorageItem[]> {
  const platform = options.platform ?? process.platform;
  const items: StorageItem[] = [];
  const topEntries = await safeReaddir(root.path);

  const pushMeasured = async (params: {
    categoryId: StorageCategoryId;
    absPath: string;
    name: string;
    subtitle?: string;
    isDirectory: boolean;
    cleanable: boolean;
    quickClean: boolean;
    protectedReason?: ProtectedReason;
    badge?: StorageItem['badge'];
    canExplore?: boolean;
    skipChildNames?: ReadonlySet<string>;
  }) => {
    const measured = await measurePath(params.absPath, sem, options.signal, params.skipChildNames);
    const relativePath = path.relative(root.path, params.absPath);
    items.push({
      id: makeItemId(root.id, relativePath),
      categoryId: params.categoryId,
      rootId: root.id,
      path: params.absPath,
      relativePath,
      name: params.name,
      ...(params.subtitle ? { subtitle: params.subtitle } : {}),
      isDirectory: params.isDirectory,
      bytes: measured.bytes,
      fileCount: measured.fileCount,
      mtimeMs: measured.mtimeMs,
      cleanable: params.cleanable,
      quickClean: params.quickClean,
      ...(params.protectedReason ? { protectedReason: params.protectedReason } : {}),
      ...(params.badge ? { badge: params.badge } : {}),
      ...(params.canExplore !== undefined ? { canExplore: params.canExplore } : {}),
    });
  };

  const tasks: Array<Promise<void>> = [];

  for (const entry of topEntries) {
    if (entry.isSymbolicLink()) continue;
    const full = path.join(root.path, entry.name);
    const lower = entry.name.toLowerCase();
    const isDir = entry.isDirectory();

    // 1. Cache directory
    if (lower === 'cache' && isDir) {
      const children = await safeReaddir(full);
      if (children.length === 0) {
        tasks.push(
          pushMeasured({
            categoryId: 'cache',
            absPath: full,
            name: 'cache',
            isDirectory: true,
            cleanable: true,
            quickClean: true,
            badge: 'safe',
          }),
        );
      } else {
        for (const child of children) {
          if (child.isSymbolicLink()) continue;
          const childFull = path.join(full, child.name);
          tasks.push(
            pushMeasured({
              categoryId: 'cache',
              absPath: childFull,
              name: child.name,
              subtitle: `cache/${child.name}`,
              isDirectory: child.isDirectory(),
              cleanable: true,
              quickClean: true,
              badge: 'safe',
              canExplore: child.isDirectory(),
            }),
          );
        }
      }
      continue;
    }

    // 2. Attachments (split v1/tmp -> cache, v1/objects -> attachments)
    if (lower === 'attachments' && isDir) {
      const v1Dir = path.join(full, 'v1');
      const attChildren = await safeReaddir(full);
      for (const attChild of attChildren) {
        if (attChild.isSymbolicLink()) continue;
        const attChildPath = path.join(full, attChild.name);
        if (attChild.name === 'v1' && attChild.isDirectory()) {
          const v1Children = await safeReaddir(v1Dir);
          for (const v1Child of v1Children) {
            if (v1Child.isSymbolicLink()) continue;
            const v1ChildPath = path.join(v1Dir, v1Child.name);
            if (v1Child.name === 'tmp' && v1Child.isDirectory()) {
              tasks.push(
                pushMeasured({
                  categoryId: 'cache',
                  absPath: v1ChildPath,
                  name: 'attachments/v1/tmp',
                  subtitle: 'Temporary upload fragments',
                  isDirectory: true,
                  cleanable: true,
                  quickClean: true,
                  badge: 'safe',
                  canExplore: true,
                }),
              );
            } else if (v1Child.name === 'objects' && v1Child.isDirectory()) {
              // List individual attachment files inside hash buckets (objects/<xx>/<file>) for clear inspection & selective deletion
              const buckets = await safeReaddir(v1ChildPath);
              for (const bucket of buckets) {
                if (bucket.isSymbolicLink()) continue;
                const bucketPath = path.join(v1ChildPath, bucket.name);
                if (!bucket.isDirectory()) {
                  tasks.push(
                    pushMeasured({
                      categoryId: 'attachments',
                      absPath: bucketPath,
                      name: bucket.name,
                      isDirectory: false,
                      cleanable: true,
                      quickClean: false,
                      badge: 'caution',
                    }),
                  );
                  continue;
                }
                const files = await safeReaddir(bucketPath);
                if (files.length === 0) continue;
                for (const file of files) {
                  if (file.isSymbolicLink()) continue;
                  const filePath = path.join(bucketPath, file.name);
                  tasks.push(
                    pushMeasured({
                      categoryId: 'attachments',
                      absPath: filePath,
                      name: `${bucket.name}/${file.name}`,
                      subtitle: `attachments/v1/objects/${bucket.name}`,
                      isDirectory: file.isDirectory(),
                      cleanable: true,
                      quickClean: false,
                      badge: 'caution',
                    }),
                  );
                }
              }
            } else {
              tasks.push(
                pushMeasured({
                  categoryId: 'attachments',
                  absPath: v1ChildPath,
                  name: `attachments/v1/${v1Child.name}`,
                  isDirectory: v1Child.isDirectory(),
                  cleanable: true,
                  quickClean: false,
                  badge: 'caution',
                  canExplore: v1Child.isDirectory(),
                }),
              );
            }
          }
        } else {
          tasks.push(
            pushMeasured({
              categoryId: 'attachments',
              absPath: attChildPath,
              name: `attachments/${attChild.name}`,
              isDirectory: attChild.isDirectory(),
              cleanable: true,
              quickClean: false,
              badge: 'caution',
              canExplore: attChild.isDirectory(),
            }),
          );
        }
      }
      continue;
    }

    // 3. Sessions
    if (lower === 'sessions' && isDir) {
      const workspaces = await safeReaddir(full);
      for (const ws of workspaces) {
        if (ws.isSymbolicLink()) continue;
        const wsPath = path.join(full, ws.name);
        if (ws.isDirectory()) {
          const decoded = decodeSessionDirName(ws.name);
          const sessionEntries = await safeReaddir(wsPath);
          const containsActive =
            typeof options.activeSessionId === 'string' &&
            options.activeSessionId.length > 0 &&
            sessionEntries.some(
              (s) => s.name === options.activeSessionId || s.name === `session-${options.activeSessionId}`,
            );
          tasks.push(
            pushMeasured({
              categoryId: 'sessions',
              absPath: wsPath,
              name: decoded.title,
              subtitle: decoded.decodedPath,
              isDirectory: true,
              cleanable: !containsActive,
              quickClean: false,
              ...(containsActive ? { protectedReason: 'activeSession' as const, badge: 'inUse' as const } : { badge: 'caution' as const }),
              canExplore: true,
            }),
          );
        } else {
          tasks.push(
            pushMeasured({
              categoryId: 'sessions',
              absPath: wsPath,
              name: ws.name,
              isDirectory: false,
              cleanable: true,
              quickClean: false,
              badge: 'caution',
            }),
          );
        }
      }
      continue;
    }

    // 4. Session archive
    if (lower === 'dsh-session-archive' && isDir) {
      tasks.push(
        pushMeasured({
          categoryId: 'sessions',
          absPath: full,
          name: entry.name,
          subtitle: 'Archived sessions',
          isDirectory: true,
          cleanable: true,
          quickClean: false,
          badge: 'caution',
          canExplore: true,
        }),
      );
      continue;
    }

    // 5. Storages (session_projcache -> cache, workspace.json -> config)
    if (lower === 'storages' && isDir) {
      const storageChildren = await safeReaddir(full);
      for (const sc of storageChildren) {
        if (sc.isSymbolicLink()) continue;
        const scPath = path.join(full, sc.name);
        const scLower = sc.name.toLowerCase();
        if (scLower === 'session_projcache' || scLower === 'session_projcache.json') {
          tasks.push(
            pushMeasured({
              categoryId: 'cache',
              absPath: scPath,
              name: `storages/${sc.name}`,
              subtitle: 'Session projection index cache',
              isDirectory: sc.isDirectory(),
              cleanable: true,
              quickClean: true,
              badge: 'safe',
              canExplore: sc.isDirectory(),
            }),
          );
        } else {
          tasks.push(
            pushMeasured({
              categoryId: 'config',
              absPath: scPath,
              name: `storages/${sc.name}`,
              isDirectory: sc.isDirectory(),
              cleanable: false,
              quickClean: false,
              protectedReason: 'config',
              badge: 'protected',
            }),
          );
        }
      }
      continue;
    }

    // 6. Data (browser/snapshots -> cache, other -> pluginData)
    if (lower === 'data' && isDir) {
      const dataChildren = await safeReaddir(full);
      for (const dc of dataChildren) {
        if (dc.isSymbolicLink()) continue;
        const dcPath = path.join(full, dc.name);
        if (dc.name.toLowerCase() === 'browser' && dc.isDirectory()) {
          const bChildren = await safeReaddir(dcPath);
          for (const bc of bChildren) {
            if (bc.isSymbolicLink()) continue;
            const bcPath = path.join(dcPath, bc.name);
            const isSnap = bc.name.toLowerCase() === 'snapshots' || bc.name.toLowerCase() === 'cache';
            tasks.push(
              pushMeasured({
                categoryId: isSnap ? 'cache' : 'pluginData',
                absPath: bcPath,
                name: `data/browser/${bc.name}`,
                subtitle: isSnap ? 'Browser tool screenshot cache' : undefined,
                isDirectory: bc.isDirectory(),
                cleanable: true,
                quickClean: isSnap,
                badge: isSnap ? 'safe' : 'caution',
                canExplore: bc.isDirectory(),
              }),
            );
          }
        } else {
          tasks.push(
            pushMeasured({
              categoryId: 'pluginData',
              absPath: dcPath,
              name: `data/${dc.name}`,
              isDirectory: dc.isDirectory(),
              cleanable: true,
              quickClean: false,
              badge: 'caution',
              canExplore: dc.isDirectory(),
            }),
          );
        }
      }
      continue;
    }

    // 7. Plugin cache (smart protection for tarballs referenced by profiles/*/package.json!)
    if (lower === 'plugin-cache' && isDir) {
      const cacheEntries = await safeReaddir(full);
      for (const ce of cacheEntries) {
        if (ce.isSymbolicLink()) continue;
        const cePath = path.join(full, ce.name);
        const key = normalizePathKey(cePath, platform);
        const refs = inventory.referencedTarballs.get(key);
        const isReferenced = Boolean(refs && refs.length > 0);
        tasks.push(
          pushMeasured({
            categoryId: 'pluginCache',
            absPath: cePath,
            name: ce.name,
            subtitle: isReferenced ? `profiles: ${refs!.join(', ')}` : 'plugin-cache',
            isDirectory: ce.isDirectory(),
            cleanable: !isReferenced,
            quickClean: !isReferenced,
            ...(isReferenced ? { protectedReason: 'referencedTarball' as const, badge: 'inUse' as const } : { badge: 'orphan' as const }),
          }),
        );
      }
      continue;
    }

    // 8. Profiles (extract *.bak* / *backup* into backupsLogs; guard standard profiles)
    if (lower === 'profiles' && isDir) {
      const profiles = await safeReaddir(full);
      for (const prof of profiles) {
        if (prof.isSymbolicLink()) continue;
        const profPath = path.join(full, prof.name);
        if (!prof.isDirectory()) {
          const backup = isBackupName(prof.name);
          tasks.push(
            pushMeasured({
              categoryId: backup ? 'backupsLogs' : 'profiles',
              absPath: profPath,
              name: `profiles/${prof.name}`,
              isDirectory: false,
              cleanable: backup,
              quickClean: backup,
              badge: backup ? 'safe' : 'protected',
              ...(backup ? {} : { protectedReason: 'activeProfile' as const }),
            }),
          );
          continue;
        }

        const profChildren = await safeReaddir(profPath);
        const skippedBackups = new Set<string>();
        for (const pc of profChildren) {
          if (pc.isSymbolicLink()) continue;
          if (isBackupName(pc.name)) {
            skippedBackups.add(pc.name);
            const backupPath = path.join(profPath, pc.name);
            tasks.push(
              pushMeasured({
                categoryId: 'backupsLogs',
                absPath: backupPath,
                name: `${prof.name}/${pc.name}`,
                subtitle: `profiles/${prof.name}`,
                isDirectory: pc.isDirectory(),
                cleanable: true,
                quickClean: true,
                badge: 'safe',
              }),
            );
          }
        }

        const isStandard = STANDARD_PROFILES.has(prof.name.toLowerCase());
        tasks.push(
          pushMeasured({
            categoryId: 'profiles',
            absPath: profPath,
            name: prof.name,
            subtitle: `profiles/${prof.name}`,
            isDirectory: true,
            cleanable: !isStandard,
            quickClean: false,
            ...(isStandard
              ? { protectedReason: 'activeProfile' as const, badge: 'inUse' as const }
              : { badge: 'caution' as const }),
            canExplore: true,
            skipChildNames: skippedBackups,
          }),
        );
      }
      continue;
    }

    // 9. Preinstalled runtimes (dsh-runtimes)
    if (lower === 'dsh-runtimes' && isDir) {
      const rtChildren = await safeReaddir(full);
      for (const rt of rtChildren) {
        if (rt.isSymbolicLink()) continue;
        const rtPath = path.join(full, rt.name);
        const depsPath = path.join(rtPath, 'dependencies');
        const depEntries = rt.isDirectory() ? await safeReaddir(depsPath) : [];
        if (depEntries.length > 0) {
          // Include top-level files inside the runtime folder (like runtime.json) + each dependency
          for (const dep of depEntries) {
            if (dep.isSymbolicLink()) continue;
            const depFull = path.join(depsPath, dep.name);
            tasks.push(
              pushMeasured({
                categoryId: 'runtimes',
                absPath: depFull,
                name: `${rt.name} / ${dep.name}`,
                subtitle: `dsh-runtimes/${rt.name}/dependencies/${dep.name}`,
                isDirectory: dep.isDirectory(),
                cleanable: false,
                quickClean: false,
                protectedReason: 'primaryRuntime',
                badge: 'protected',
              }),
            );
          }
          const rtDirect = await safeReaddir(rtPath);
          for (const direct of rtDirect) {
            if (direct.isSymbolicLink() || direct.name === 'dependencies') continue;
            tasks.push(
              pushMeasured({
                categoryId: 'runtimes',
                absPath: path.join(rtPath, direct.name),
                name: `${rt.name}/${direct.name}`,
                isDirectory: direct.isDirectory(),
                cleanable: false,
                quickClean: false,
                protectedReason: 'primaryRuntime',
                badge: 'protected',
              }),
            );
          }
        } else {
          tasks.push(
            pushMeasured({
              categoryId: 'runtimes',
              absPath: rtPath,
              name: rt.name,
              subtitle: `dsh-runtimes/${rt.name}`,
              isDirectory: rt.isDirectory(),
              cleanable: false,
              quickClean: false,
              protectedReason: 'primaryRuntime',
              badge: 'protected',
            }),
          );
        }
      }
      continue;
    }

    // 10. Protected configs & credentials
    if (PROTECTED_DSH_HOME_ENTRIES.has(lower)) {
      const isCred = lower === '.credentials.yaml' || lower === '.env';
      tasks.push(
        pushMeasured({
          categoryId: 'config',
          absPath: full,
          name: entry.name,
          isDirectory: isDir,
          cleanable: false,
          quickClean: false,
          protectedReason: isCred ? 'credentials' : 'config',
          badge: 'protected',
        }),
      );
      continue;
    }

    // 11. Root-level backup/log files (e.g. settings.yaml.imported*)
    if (isBackupName(entry.name)) {
      tasks.push(
        pushMeasured({
          categoryId: 'backupsLogs',
          absPath: full,
          name: entry.name,
          isDirectory: isDir,
          cleanable: true,
          quickClean: true,
          badge: 'safe',
        }),
      );
      continue;
    }

    // 12. Remaining directories = third-party plugin data; remaining dotfiles/json = config
    if (isDir) {
      const isInstalled = inventory.installedPackages.has(lower);
      tasks.push(
        pushMeasured({
          categoryId: 'pluginData',
          absPath: full,
          name: entry.name,
          subtitle: entry.name,
          isDirectory: true,
          cleanable: true,
          quickClean: false,
          badge: isInstalled ? 'inUse' : 'orphan',
          canExplore: true,
        }),
      );
    } else {
      tasks.push(
        pushMeasured({
          categoryId: 'config',
          absPath: full,
          name: entry.name,
          isDirectory: false,
          cleanable: false,
          quickClean: false,
          protectedReason: 'config',
          badge: 'protected',
        }),
      );
    }
  }

  await Promise.all(tasks);
  return items;
}

async function scanDesktopUserData(
  root: DiscoveredRoot,
  sem: Semaphore,
  options: ScanOptions,
): Promise<StorageItem[]> {
  const items: StorageItem[] = [];
  const entries = await safeReaddir(root.path);
  await Promise.all(
    entries.map(async (entry) => {
      if (entry.isSymbolicLink()) return;
      const full = path.join(root.path, entry.name);
      const lower = entry.name.toLowerCase();
      const measured = await measurePath(full, sem, options.signal);
      const relativePath = path.relative(root.path, full);

      if (DESKTOP_CACHE_ENTRIES.has(lower)) {
        items.push({
          id: makeItemId(root.id, relativePath),
          categoryId: 'cache',
          rootId: root.id,
          path: full,
          relativePath,
          name: `Desktop / ${entry.name}`,
          subtitle: `dsh-desktop/${entry.name}`,
          isDirectory: entry.isDirectory(),
          bytes: measured.bytes,
          fileCount: measured.fileCount,
          mtimeMs: measured.mtimeMs,
          cleanable: true,
          quickClean: true,
          badge: 'safe',
          canExplore: entry.isDirectory(),
        });
      } else if (DESKTOP_LOG_ENTRIES.has(lower) || lower.endsWith('.log')) {
        items.push({
          id: makeItemId(root.id, relativePath),
          categoryId: 'backupsLogs',
          rootId: root.id,
          path: full,
          relativePath,
          name: `Desktop / ${entry.name}`,
          subtitle: `dsh-desktop/${entry.name}`,
          isDirectory: entry.isDirectory(),
          bytes: measured.bytes,
          fileCount: measured.fileCount,
          mtimeMs: measured.mtimeMs,
          cleanable: true,
          quickClean: true,
          badge: 'safe',
          canExplore: entry.isDirectory(),
        });
      } else {
        items.push({
          id: makeItemId(root.id, relativePath),
          categoryId: 'config',
          rootId: root.id,
          path: full,
          relativePath,
          name: `Desktop / ${entry.name}`,
          subtitle: `dsh-desktop/${entry.name}`,
          isDirectory: entry.isDirectory(),
          bytes: measured.bytes,
          fileCount: measured.fileCount,
          mtimeMs: measured.mtimeMs,
          cleanable: false,
          quickClean: false,
          protectedReason: 'config',
          badge: 'protected',
        });
      }
    }),
  );
  return items;
}

async function scanDesktopUpdater(
  root: DiscoveredRoot,
  sem: Semaphore,
  options: ScanOptions,
): Promise<StorageItem[]> {
  const items: StorageItem[] = [];
  const entries = await safeReaddir(root.path);
  await Promise.all(
    entries.map(async (entry) => {
      if (entry.isSymbolicLink()) return;
      const full = path.join(root.path, entry.name);
      const measured = await measurePath(full, sem, options.signal);
      const relativePath = path.relative(root.path, full);
      items.push({
        id: makeItemId(root.id, relativePath),
        categoryId: 'cache',
        rootId: root.id,
        path: full,
        relativePath,
        name: `Updater / ${entry.name}`,
        subtitle: `dsh-desktop-updater/${entry.name}`,
        isDirectory: entry.isDirectory(),
        bytes: measured.bytes,
        fileCount: measured.fileCount,
        mtimeMs: measured.mtimeMs,
        cleanable: true,
        quickClean: true,
        badge: 'safe',
        canExplore: entry.isDirectory(),
      });
    }),
  );
  return items;
}

async function collectDriveStats(roots: StorageRootSummary[]): Promise<DriveInfo[]> {
  const driveMap = new Map<string, { label: string; samplePath: string; usedByDshBytes: number }>();
  for (const root of roots) {
    const existing = driveMap.get(root.driveLabel);
    if (existing) {
      existing.usedByDshBytes += root.bytes;
    } else {
      driveMap.set(root.driveLabel, {
        label: root.driveLabel,
        samplePath: root.path,
        usedByDshBytes: root.bytes,
      });
    }
  }

  const drives: DriveInfo[] = [];
  for (const [label, info] of driveMap) {
    let totalBytes = 0;
    let freeBytes = 0;
    try {
      const stats = await fs.statfs(info.samplePath);
      totalBytes = Number(stats.blocks) * Number(stats.bsize);
      freeBytes = Number(stats.bavail) * Number(stats.bsize);
    } catch {
      // Fallback if statfs fails on non-existent or virtual root
      try {
        const stats = await fs.statfs(path.dirname(info.samplePath));
        totalBytes = Number(stats.blocks) * Number(stats.bsize);
        freeBytes = Number(stats.bavail) * Number(stats.bsize);
      } catch {
        // Leave 0/0 when unavailable
      }
    }
    drives.push({
      id: label,
      label,
      totalBytes,
      freeBytes,
      usedByDshBytes: info.usedByDshBytes,
    });
  }
  drives.sort((a, b) => b.usedByDshBytes - a.usedByDshBytes);
  return drives;
}

/**
 * Scan all discovered DSH storage roots and return a complete, non-overlapping breakdown snapshot.
 */
export async function scanDshStorage(options: ScanOptions = {}): Promise<StorageScanSnapshot> {
  const startedAt = Date.now();
  const sem = new Semaphore(Math.max(4, Math.min(32, options.concurrency ?? 16)));
  const platform = options.platform ?? process.platform;
  const discoveredRoots = await discoverDshRoots(options);

  const dshHomeRoot = discoveredRoots.find((r) => r.kind === 'dshHome');
  const inventory =
    dshHomeRoot && dshHomeRoot.exists
      ? await inspectProfileInventory(dshHomeRoot.path, platform)
      : { referencedTarballs: new Map<string, string[]>(), installedPackages: new Set<string>() };

  const allItems: StorageItem[] = [];
  const rootBytes = new Map<string, number>();

  for (const root of discoveredRoots) {
    if (!root.exists) {
      rootBytes.set(root.id, 0);
      continue;
    }
    let items: StorageItem[] = [];
    if (root.kind === 'dshHome') {
      items = await scanDshHome(root, inventory, sem, options);
    } else if (root.kind === 'desktopUserData') {
      items = await scanDesktopUserData(root, sem, options);
    } else if (root.kind === 'desktopUpdater') {
      items = await scanDesktopUpdater(root, sem, options);
    }
    let sum = 0;
    for (const item of items) sum += item.bytes;
    rootBytes.set(root.id, sum);
    allItems.push(...items);
  }

  const bucketItems = new Map<StorageCategoryId, StorageItem[]>();
  for (const meta of CATEGORY_META_LIST) {
    bucketItems.set(meta.id, []);
  }
  for (const item of allItems) {
    const bucket = bucketItems.get(item.categoryId);
    if (bucket) bucket.push(item);
  }

  const categories: StorageCategorySummary[] = CATEGORY_META_LIST.map((meta) => {
    const items = bucketItems.get(meta.id) ?? [];
    items.sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
    let bytes = 0;
    let fileCount = 0;
    let quickCleanBytes = 0;
    let quickCleanCount = 0;
    let deletableBytes = 0;
    for (const item of items) {
      bytes += item.bytes;
      fileCount += item.fileCount;
      if (item.cleanable) deletableBytes += item.bytes;
      if (item.cleanable && item.quickClean) {
        quickCleanBytes += item.bytes;
        quickCleanCount += 1;
      }
    }
    return {
      id: meta.id,
      color: meta.color,
      safety: meta.safety,
      bytes,
      fileCount,
      itemCount: items.length,
      quickCleanBytes,
      quickCleanCount,
      deletableBytes,
      items,
    };
  });

  // Sort categories by size descending (preserving default order for zero-size ties)
  categories.sort((a, b) => b.bytes - a.bytes);

  const roots: StorageRootSummary[] = discoveredRoots.map((r) => ({
    id: r.id,
    kind: r.kind,
    path: r.path,
    driveLabel: r.driveLabel,
    bytes: rootBytes.get(r.id) ?? 0,
    exists: r.exists,
  }));

  const drives = await collectDriveStats(roots);

  let totalBytes = 0;
  let totalFiles = 0;
  let reclaimableBytes = 0;
  let reclaimableCount = 0;
  for (const cat of categories) {
    totalBytes += cat.bytes;
    totalFiles += cat.fileCount;
    reclaimableBytes += cat.quickCleanBytes;
    reclaimableCount += cat.quickCleanCount;
  }

  return {
    scannedAt: Date.now(),
    durationMs: Date.now() - startedAt,
    totalBytes,
    totalFiles,
    reclaimableBytes,
    reclaimableCount,
    drives,
    roots,
    categories,
  };
}

/**
 * List direct children of an explorable directory item (e.g. individual sessions inside a workspace folder
 * or sub-folders inside a third-party plugin directory).
 */
export async function listItemChildren(
  dirPath: string,
  root: DiscoveredRoot,
  categoryId: StorageCategoryId,
  options: { activeSessionId?: string; signal?: AbortSignal; parentCleanable?: boolean } = {},
): Promise<DirectoryListing> {
  const sem = new Semaphore(12);
  const dirents = await safeReaddir(dirPath);
  const entries: DirectoryEntryItem[] = [];

  await Promise.all(
    dirents.map(async (entry) => {
      if (entry.isSymbolicLink()) return;
      const full = path.join(dirPath, entry.name);
      const measured = await measurePath(full, sem, options.signal);
      const isActiveSession =
        categoryId === 'sessions' &&
        typeof options.activeSessionId === 'string' &&
        options.activeSessionId.length > 0 &&
        (entry.name === options.activeSessionId || entry.name === `session-${options.activeSessionId}`);
      const cleanable = options.parentCleanable === false ? false : !isActiveSession;
      entries.push({
        path: full,
        relativePath: path.relative(root.path, full),
        name: entry.name,
        isDirectory: entry.isDirectory(),
        bytes: measured.bytes,
        fileCount: measured.fileCount,
        mtimeMs: measured.mtimeMs,
        cleanable,
        ...(isActiveSession ? { protectedReason: 'activeSession' as const } : {}),
      });
    }),
  );

  entries.sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
  return {
    parentPath: dirPath,
    rootId: root.id,
    categoryId,
    entries,
  };
}

/**
 * Build the complete deletion protection policy from a scan snapshot.
 * - `protectedPaths`: every non-cleanable item (plus the specific active session folder if present).
 * - `lockedSubtrees`: subtrees whose internal files cannot be deleted arbitrarily (config, runtimes,
 *   protected profiles, referenced tarballs, and the exact active session folder). Session workspace
 *   directories that happen to contain an active session are NOT locked subtrees so sibling inactive
 *   sessions inside that workspace can still be deleted individually.
 * - `explicitlyCleanablePaths`: cleanable items (such as `.bak` backups inside a profile) that are
 *   explicitly allowed even if their parent profile is a locked subtree.
 */
export function buildProtectionPolicy(
  snapshot: StorageScanSnapshot,
  activeSessionId?: string,
  platform: NodeJS.Platform = process.platform,
): ProtectionPolicy {
  const protectedPaths = new Set<string>();
  const lockedSubtrees = new Set<string>();
  const explicitlyCleanablePaths = new Set<string>();

  for (const cat of snapshot.categories) {
    for (const item of cat.items) {
      const key = normalizePathKey(item.path, platform);
      if (item.cleanable) {
        explicitlyCleanablePaths.add(key);
      } else {
        protectedPaths.add(key);
        if (item.protectedReason === 'activeSession' && activeSessionId) {
          // Lock the specific active session folder/file inside the workspace rather than every sibling session.
          const directA = normalizePathKey(path.join(item.path, activeSessionId), platform);
          const directB = normalizePathKey(path.join(item.path, `session-${activeSessionId}`), platform);
          protectedPaths.add(directA);
          protectedPaths.add(directB);
          lockedSubtrees.add(directA);
          lockedSubtrees.add(directB);
        } else {
          lockedSubtrees.add(key);
        }
      }
    }
  }

  return { protectedPaths, lockedSubtrees, explicitlyCleanablePaths };
}

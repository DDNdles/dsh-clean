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
  isImportedSettings,
  isBackupName,
  realpathNative,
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
  activeSessionIds?: readonly string[];
  activeSessions?: readonly { id: string; cwd?: string }[];
  activeSessionsKnown?: boolean;
  /** Child entries verified from a live server-side directory listing. */
  authorizedDeletionEntries?: readonly DirectoryEntryItem[];
  /** Abort signal to cancel an in-flight scan. */
  signal?: AbortSignal;
  /** Maximum concurrent filesystem operations. */
  concurrency?: number;
}

interface MeasureResult {
  bytes: number;
  fileCount: number;
  mtimeMs: number;
  partial?: boolean;
}

function activeSessionNames(options: Pick<ScanOptions, 'activeSessionId' | 'activeSessionIds'>) {
  const ids = [...(options.activeSessionIds ?? []), ...(options.activeSessionId ? [options.activeSessionId] : [])];
  return new Set(ids.flatMap((id) => [id, `session-${id}`]));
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
    return { bytes: 0, fileCount: 0, mtimeMs: 0, partial: true };
  }

  if (stat.isSymbolicLink()) {
    return { bytes: 0, fileCount: 0, mtimeMs: stat.mtimeMs, partial: true };
  }

  if (!stat.isDirectory()) {
    return { bytes: stat.size, fileCount: 1, mtimeMs: stat.mtimeMs };
  }

  let bytes = 0;
  let fileCount = 0;
  let maxMtime = stat.mtimeMs;
  let partial = false;

  const walkDir = async (dir: string, isRootLevel: boolean): Promise<void> => {
    checkAborted(signal);
    let entries;
    try {
      entries = await sem.run(() => fs.readdir(dir, { withFileTypes: true }));
    } catch {
      partial = true;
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
          partial = true;
        }
      }
    }

    for (const subdir of subdirs) await walkDir(subdir, false);
  };

  await walkDir(targetPath, true);
  return { bytes, fileCount, mtimeMs: maxMtime, ...(partial ? { partial } : {}) };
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
  const liveSessions = activeSessionNames(options);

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
      cleanable: params.cleanable && !measured.partial,
      quickClean: params.quickClean && !measured.partial,
      ...(measured.partial ? { partial: true } : {}),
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
            cleanable: false,
            quickClean: false,
            badge: 'protected',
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
                if (files.length > 200) {
                  tasks.push(pushMeasured({
                    categoryId: 'attachments',
                    absPath: bucketPath,
                    name: `objects/${bucket.name}`,
                    isDirectory: true,
                    cleanable: false,
                    quickClean: false,
                    badge: 'caution',
                    canExplore: true,
                  }));
                  continue;
                }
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
        const sessionName = ws.name.replace(/\.jsonl(?:\.zstd)?$/i, '');
        let containsActive = options.activeSessionsKnown === false || liveSessions.has(sessionName);
        if (ws.isDirectory()) {
          const decoded = decodeSessionDirName(ws.name);
          const sessionEntries = await fs.readdir(wsPath).catch(() => undefined);
          containsActive ||= !sessionEntries || sessionEntries.some((name) =>
            liveSessions.has(name.replace(/\.jsonl(?:\.zstd)?$/i, '')),
          );
          const activeEntry = sessionEntries?.find((name) =>
            liveSessions.has(name.replace(/\.jsonl(?:\.zstd)?$/i, '')),
          );
          const activeId = activeEntry?.replace(/\.jsonl(?:\.zstd)?$/i, '');
          const activeCwd = options.activeSessions?.find((session) =>
            session.id === activeId || `session-${session.id}` === activeId,
          )?.cwd;
          const workspaceTitle = activeCwd ? path.basename(activeCwd) : decoded.title;
          const workspacePath = activeCwd ?? decoded.decodedPath;
          tasks.push(
            pushMeasured({
              categoryId: 'sessions',
              absPath: wsPath,
              name: workspaceTitle,
              subtitle: workspacePath,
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
              cleanable: !containsActive,
              quickClean: false,
              ...(containsActive ? { protectedReason: 'activeSession' as const, badge: 'inUse' as const } : { badge: 'caution' as const }),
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
                categoryId: isSnap ? 'cache' : 'unclassified',
                absPath: bcPath,
                name: `data/browser/${bc.name}`,
                subtitle: isSnap ? 'Browser tool screenshot cache' : undefined,
                isDirectory: bc.isDirectory(),
                cleanable: isSnap,
                quickClean: isSnap,
                badge: isSnap ? 'safe' : 'protected',
                ...(!isSnap ? { protectedReason: 'config' as const } : {}),
                canExplore: bc.isDirectory(),
              }),
            );
          }
        } else {
          const isInstalled = inventory.installedPackages.has(dc.name.toLowerCase());
          tasks.push(
            pushMeasured({
              categoryId: isInstalled ? 'pluginData' : 'unclassified',
              absPath: dcPath,
              name: `data/${dc.name}`,
              isDirectory: dc.isDirectory(),
              cleanable: false,
              quickClean: false,
              ...(isInstalled ? { protectedReason: 'installedPluginData' as const } : {}),
              badge: isInstalled ? 'inUse' : 'protected',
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
        const cleanable = inventory.complete && ce.isFile() && ce.name.toLowerCase().endsWith('.tgz') && !isReferenced;
        tasks.push(
          pushMeasured({
            categoryId: 'pluginCache',
            absPath: cePath,
            name: ce.name,
            subtitle: isReferenced ? `profiles: ${refs!.join(', ')}` : 'plugin-cache',
            isDirectory: ce.isDirectory(),
            cleanable,
            quickClean: cleanable,
            ...(isReferenced ? { protectedReason: 'referencedTarball' as const, badge: 'inUse' as const } : { badge: cleanable ? 'orphan' as const : 'protected' as const }),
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
          const backup = prof.isFile() && (isBackupName(prof.name) || isImportedSettings(prof.name));
          tasks.push(
            pushMeasured({
              categoryId: backup ? 'backupsLogs' : 'profiles',
              absPath: profPath,
              name: `profiles/${prof.name}`,
              isDirectory: false,
              cleanable: backup,
              quickClean: backup && !isImportedSettings(prof.name),
              badge: backup ? (isImportedSettings(prof.name) ? 'caution' : 'safe') : 'protected',
              ...(backup ? {} : { protectedReason: 'activeProfile' as const }),
            }),
          );
          continue;
        }

        const profChildren = await safeReaddir(profPath);
        const skippedBackups = new Set<string>();
        for (const pc of profChildren) {
          if (pc.isSymbolicLink()) continue;
          if (pc.isFile() && (isBackupName(pc.name) || isImportedSettings(pc.name))) {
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
                quickClean: !isImportedSettings(pc.name),
                badge: isImportedSettings(pc.name) ? 'caution' : 'safe',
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
    if (entry.isFile() && (isBackupName(entry.name) || isImportedSettings(entry.name))) {
      tasks.push(
        pushMeasured({
          categoryId: 'backupsLogs',
          absPath: full,
          name: entry.name,
          isDirectory: isDir,
          cleanable: true,
          quickClean: !isImportedSettings(entry.name),
          badge: isImportedSettings(entry.name) ? 'caution' : 'safe',
        }),
      );
      continue;
    }

    // 12. Remaining directories = third-party plugin data; remaining dotfiles/json = config
    if (isDir) {
      const isInstalled = inventory.installedPackages.has(lower);
      tasks.push(
        pushMeasured({
          categoryId: isInstalled ? 'pluginData' : 'unclassified',
          absPath: full,
          name: entry.name,
          subtitle: entry.name,
          isDirectory: true,
          cleanable: false,
          quickClean: false,
          ...(isInstalled ? { protectedReason: 'installedPluginData' as const } : {}),
          badge: isInstalled ? 'inUse' : 'protected',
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
          cleanable: !measured.partial,
          quickClean: !measured.partial,
          ...(measured.partial ? { partial: true } : {}),
          badge: 'safe',
          canExplore: entry.isDirectory(),
        });
      } else if (DESKTOP_LOG_ENTRIES.has(lower) || (entry.isFile() && lower.endsWith('.log'))) {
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
          cleanable: !measured.partial,
          quickClean: !measured.partial,
          ...(measured.partial ? { partial: true } : {}),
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
        cleanable: !measured.partial,
        quickClean: !measured.partial,
        ...(measured.partial ? { partial: true } : {}),
        badge: 'safe',
        canExplore: entry.isDirectory(),
      });
    }),
  );
  return items;
}

async function collectDriveStats(roots: StorageRootSummary[], platform: NodeJS.Platform): Promise<DriveInfo[]> {
  const driveMap = new Map<string, { label: string; samplePath: string; usedByDshBytes: number }>();
  for (const root of roots) {
    if (!root.exists) continue;
    const stat = await fs.stat(root.path).catch(() => undefined);
    const key = platform === 'win32' ? root.driveLabel : String(stat?.dev ?? root.path);
    if (platform !== 'win32') {
      let mount = await realpathNative(root.path).catch(() => root.path);
      while (stat && path.dirname(mount) !== mount) {
        const parent = path.dirname(mount);
        const parentStat = await fs.stat(parent).catch(() => undefined);
        if (parentStat?.dev !== stat.dev) break;
        mount = parent;
      }
      root.driveLabel = mount;
    }
    const existing = driveMap.get(key);
    if (existing) {
      existing.usedByDshBytes += root.bytes;
    } else {
      driveMap.set(key, {
        label: root.driveLabel,
        samplePath: root.path,
        usedByDshBytes: root.bytes,
      });
    }
  }

  const drives: DriveInfo[] = [];
  for (const [id, info] of driveMap) {
    let totalBytes = 0;
    let freeBytes = 0;
    try {
      const stats = await fs.statfs(info.samplePath);
      totalBytes = Number(stats.blocks) * Number(stats.bsize);
      freeBytes = Number(stats.bavail) * Number(stats.bsize);
    } catch {
      // The UI falls back to measured DSH usage when capacity is unavailable.
    }
    drives.push({
      id,
      label: info.label,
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
      : { referencedTarballs: new Map<string, string[]>(), installedPackages: new Set<string>(), complete: true };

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

  const drives = await collectDriveStats(roots, platform);
  checkAborted(options.signal);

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
  options: {
    activeSessionId?: string;
    activeSessionIds?: readonly string[];
    signal?: AbortSignal;
    parentCleanable?: boolean;
    offset?: number;
    selectedPaths?: ReadonlySet<string>;
  } = {},
): Promise<DirectoryListing> {
  const sem = new Semaphore(12);
  const dirents = (await fs.readdir(dirPath, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() || entry.isFile())
    .sort((a, b) => a.name.localeCompare(b.name));
  const offset = options.offset ?? 0;
  const selectedPaths = options.selectedPaths;
  const page = selectedPaths
    ? dirents.filter((entry) => selectedPaths.has(path.join(dirPath, entry.name)))
    : dirents.slice(offset, offset + 200);
  const entries: DirectoryEntryItem[] = [];
  const liveSessions = activeSessionNames(options);

  await Promise.all(
    page.map(async (entry) => {
      if (entry.isSymbolicLink()) return;
      const full = path.join(dirPath, entry.name);
      const measured = await measurePath(full, sem, options.signal);
      const isActiveSession = categoryId === 'sessions' &&
        liveSessions.has(entry.name.replace(/\.jsonl(?:\.zstd)?$/i, ''));
      const isProtectedProfileEntry =
        categoryId === 'profiles' && !isBackupName(entry.name);
      const cleanable = options.parentCleanable !== false && !isActiveSession && !isProtectedProfileEntry;
      entries.push({
        path: full,
        relativePath: path.relative(root.path, full),
        name: entry.name,
        isDirectory: entry.isDirectory(),
        bytes: measured.bytes,
        fileCount: measured.fileCount,
        mtimeMs: measured.mtimeMs,
        cleanable: cleanable && !measured.partial,
        ...(measured.partial ? { partial: true } : {}),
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
    ...(!selectedPaths && offset + page.length < dirents.length ? { nextOffset: offset + page.length } : {}),
  };
}

/** Authorize exact cleanable scan items and children verified by the host service. */
export function buildProtectionPolicy(
  snapshot: StorageScanSnapshot,
  extraEntries: readonly DirectoryEntryItem[] = [],
  platform: NodeJS.Platform = process.platform,
): ProtectionPolicy {
  const targets = new Map<string, boolean>();

  for (const cat of snapshot.categories) {
    for (const item of cat.items) {
      if (item.cleanable) targets.set(normalizePathKey(path.resolve(item.path), platform), item.isDirectory);
    }
  }

  for (const entry of extraEntries) {
    if (entry.cleanable) targets.set(normalizePathKey(path.resolve(entry.path), platform), entry.isDirectory);
  }

  return { targets };
}

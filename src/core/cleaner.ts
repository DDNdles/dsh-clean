import fs from 'node:fs/promises';
import type { Stats } from 'node:fs';
import path from 'node:path';
import { normalizePathKey } from './format.js';
import { discoverDshRoots } from './roots.js';
import { assertSafeDeletionPath, realpathNative } from './safety.js';
import { buildProtectionPolicy, scanDshStorage, type ScanOptions } from './scanner.js';
import type { CleanOperationResult, SkippedDeletion, StorageCategoryId, StorageScanSnapshot } from './types.js';

interface RemoveStats {
  freedBytes: number;
  deletedCount: number;
  skipped: SkippedDeletion[];
}

/**
 * Recursively remove a file or directory while tracking actual freed bytes and gracefully
 * skipping locked files (e.g. Windows EBUSY/EPERM on an active Electron cache handle)
 * without aborting the rest of the cleanup.
 */
async function removeGracefully(targetPath: string, stats: RemoveStats, expected: Stats): Promise<boolean> {
  let st;
  try {
    st = await fs.lstat(targetPath);
    if (st.dev !== expected.dev || st.ino !== expected.ino || st.isDirectory() !== expected.isDirectory() ||
        st.isSymbolicLink() !== expected.isSymbolicLink()) {
      throw new Error('The selected entry changed during cleanup.');
    }
  } catch (error: any) {
    if (error?.code === 'ENOENT') return true;
    stats.skipped.push({
      path: targetPath,
      code: String(error?.code ?? 'STAT_ERROR'),
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }

  if (st.isSymbolicLink() || !st.isDirectory()) {
    try {
      await fs.unlink(targetPath);
      if (!st.isSymbolicLink()) stats.freedBytes += st.size;
      stats.deletedCount += 1;
      return true;
    } catch (error: any) {
      if (error?.code === 'ENOENT') return true;
      stats.skipped.push({
        path: targetPath,
        code: String(error?.code ?? 'UNLINK_ERROR'),
        message: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }

  let entries;
  try {
    if (normalizePathKey(await realpathNative(targetPath)) !== normalizePathKey(targetPath)) {
      throw new Error('The directory path changed during cleanup.');
    }
    entries = await fs.readdir(targetPath, { withFileTypes: true });
  } catch (error: any) {
    if (error?.code === 'ENOENT') return true;
    stats.skipped.push({
      path: targetPath,
      code: String(error?.code ?? 'READDIR_ERROR'),
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }

  let allChildrenRemoved = true;
  for (const entry of entries) {
    const child = path.join(targetPath, entry.name);
    try {
      const parent = await fs.lstat(targetPath);
      if (parent.dev !== st.dev || parent.ino !== st.ino || !parent.isDirectory()) {
        throw new Error('The parent directory changed during cleanup.');
      }
      const childStat = await fs.lstat(child);
      if (childStat.dev !== st.dev || childStat.isDirectory() !== entry.isDirectory() ||
          childStat.isSymbolicLink() !== entry.isSymbolicLink()) {
        throw new Error('The child entry changed or is on another filesystem.');
      }
      if (!(await removeGracefully(child, stats, childStat))) allChildrenRemoved = false;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      allChildrenRemoved = false;
      stats.skipped.push({ path: child, code: 'ENTRY_CHANGED', message: String(error) });
    }
  }

  if (allChildrenRemoved) {
    try {
      await fs.rmdir(targetPath);
      return true;
    } catch (error: any) {
      if (error?.code === 'ENOENT') return true;
      stats.skipped.push({
        path: targetPath,
        code: String(error?.code ?? 'RMDIR_ERROR'),
        message: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }
  return false;
}

/**
 * Safely delete an explicit list of paths after validating containment and protection rules
 * against a fresh scan snapshot, then return updated storage metrics.
 */
export async function deleteStoragePaths(
  targetPaths: readonly string[],
  options: ScanOptions = {},
  cachedSnapshot?: StorageScanSnapshot,
): Promise<CleanOperationResult> {
  const platform = options.platform ?? process.platform;
  const roots = await discoverDshRoots(options);
  const baseline = cachedSnapshot ?? (await scanDshStorage(options));
  const policy = buildProtectionPolicy(baseline, options.authorizedDeletionEntries, platform);

  // Deduplicate input paths
  const uniquePaths = new Set(targetPaths.filter((target) => typeof target === 'string'));
  const stats: RemoveStats = { freedBytes: 0, deletedCount: 0, skipped: [] };
  const deletedPaths: string[] = [];

  for (const rawPath of uniquePaths) {
    let validated;
    try {
      validated = await assertSafeDeletionPath(rawPath, roots, policy, platform);
    } catch (error: any) {
      stats.skipped.push({
        path: rawPath,
        code: 'PROTECTED_OR_INVALID',
        message: error instanceof Error ? error.message : String(error),
      });
      continue;
    }

    const beforeCount = stats.deletedCount;
    const removedAll = await removeGracefully(validated.resolvedPath, stats, validated.stat);
    if (removedAll || stats.deletedCount > beforeCount) {
      deletedPaths.push(path.resolve(rawPath));
    }
  }

  const snapshot = await scanDshStorage(options).catch(() => null);
  return {
    freedBytes: stats.freedBytes,
    deletedCount: stats.deletedCount,
    deletedPaths,
    skipped: stats.skipped,
    snapshot,
  };
}

/**
 * Quick-clean all `quickClean: true` items inside a specific category (e.g. cache, pluginCache orphans, backupsLogs).
 */
export async function cleanCategoryQuick(
  categoryId: StorageCategoryId,
  options: ScanOptions = {},
  cachedSnapshot?: StorageScanSnapshot,
): Promise<CleanOperationResult> {
  const baseline = await scanDshStorage(options);
  const category = baseline.categories.find((c) => c.id === categoryId);
  if (!category) {
    throw new Error(`Unknown storage category: ${categoryId}`);
  }
  const preview = cachedSnapshot?.categories.find((candidate) => candidate.id === categoryId)?.items;
  const targets = quickCleanTargets(category.items, preview);
  if (targets.length === 0) {
    return {
      freedBytes: 0,
      deletedCount: 0,
      deletedPaths: [],
      skipped: [],
      snapshot: baseline,
    };
  }
  return deleteStoragePaths(targets, options, baseline);
}

/**
 * One-click safe cleanup across all categories: removes regenerable caches, backups/logs,
 * and unreferenced plugin tarballs while leaving sessions, attachments, active profiles,
 * runtimes, and credentials completely untouched.
 */
export async function cleanAllSafe(
  options: ScanOptions = {},
  cachedSnapshot?: StorageScanSnapshot,
): Promise<CleanOperationResult> {
  const baseline = await scanDshStorage(options);
  const targets = quickCleanTargets(
    baseline.categories.flatMap((category) => category.items),
    cachedSnapshot?.categories.flatMap((category) => category.items),
  );
  if (targets.length === 0) {
    return {
      freedBytes: 0,
      deletedCount: 0,
      deletedPaths: [],
      skipped: [],
      snapshot: baseline,
    };
  }
  return deleteStoragePaths(targets, options, baseline);
}

function quickCleanTargets(
  current: readonly { path: string; cleanable: boolean; quickClean: boolean }[],
  preview?: typeof current,
): string[] {
  const eligible = (item: (typeof current)[number]) => item.cleanable && item.quickClean;
  const previewPaths = preview && new Set(preview.filter(eligible).map((item) => item.path));
  return current.filter((item) => eligible(item) && (!previewPaths || previewPaths.has(item.path)))
    .map((item) => item.path);
}

import fs from 'node:fs/promises';
import path from 'node:path';
import { discoverDshRoots } from './roots.js';
import { assertSafeDeletionPath } from './safety.js';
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
async function removeGracefully(targetPath: string, stats: RemoveStats): Promise<boolean> {
  let st;
  try {
    st = await fs.lstat(targetPath);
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
    const childOk = await removeGracefully(path.join(targetPath, entry.name), stats);
    if (!childOk) allChildrenRemoved = false;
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
  const policy = buildProtectionPolicy(baseline, options.activeSessionId, platform);

  // Deduplicate input paths
  const uniquePaths = Array.from(new Set(targetPaths.map((p) => path.resolve(p))));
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
    const removedAll = await removeGracefully(validated.resolvedPath, stats);
    if (removedAll || stats.deletedCount > beforeCount) {
      deletedPaths.push(validated.resolvedPath);
    }
  }

  const snapshot = await scanDshStorage(options);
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
  const baseline = cachedSnapshot ?? (await scanDshStorage(options));
  const category = baseline.categories.find((c) => c.id === categoryId);
  if (!category) {
    throw new Error(`Unknown storage category: ${categoryId}`);
  }
  const targets = category.items.filter((item) => item.cleanable && item.quickClean).map((item) => item.path);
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
  const baseline = cachedSnapshot ?? (await scanDshStorage(options));
  const targets: string[] = [];
  for (const cat of baseline.categories) {
    for (const item of cat.items) {
      if (item.cleanable && item.quickClean) {
        targets.push(item.path);
      }
    }
  }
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

import fs from 'node:fs/promises';
import path from 'node:path';
import { cleanAllSafe, cleanCategoryQuick, deleteStoragePaths } from '../core/cleaner.js';
import { normalizePathKey } from '../core/format.js';
import { discoverDshRoots, type DiscoverRootsOptions } from '../core/roots.js';
import { isStrictlyInside } from '../core/safety.js';
import { listItemChildren, scanDshStorage } from '../core/scanner.js';
import type {
  CleanOperationResult,
  DirectoryListing,
  StorageCategoryId,
  StorageScanSnapshot,
} from '../core/types.js';

export interface StorageCleanServiceOptions extends DiscoverRootsOptions {}

export class StorageCleanService {
  private lastSnapshot: StorageScanSnapshot | null = null;
  private inflightScan: Promise<StorageScanSnapshot> | null = null;

  constructor(private readonly options: StorageCleanServiceOptions = {}) {}

  getCachedSnapshot(): StorageScanSnapshot | null {
    return this.lastSnapshot;
  }

  async getSnapshot(
    opts: { force?: boolean; activeSessionId?: string; signal?: AbortSignal } = {},
  ): Promise<StorageScanSnapshot> {
    if (!opts.force && this.lastSnapshot) {
      return this.lastSnapshot;
    }
    if (this.inflightScan && !opts.force) {
      return this.inflightScan;
    }

    const promise = scanDshStorage({
      ...this.options,
      activeSessionId: opts.activeSessionId,
      signal: opts.signal,
    }).then((snap) => {
      this.lastSnapshot = snap;
      return snap;
    });

    this.inflightScan = promise;
    try {
      return await promise;
    } finally {
      if (this.inflightScan === promise) {
        this.inflightScan = null;
      }
    }
  }

  async listChildren(
    targetPath: string,
    categoryId: StorageCategoryId,
    opts: { activeSessionId?: string; signal?: AbortSignal } = {},
  ): Promise<DirectoryListing> {
    const platform = this.options.platform ?? process.platform;
    const roots = await discoverDshRoots(this.options);
    const resolved = path.resolve(targetPath);

    const matchedRoot = roots.find((r) => isStrictlyInside(resolved, r.path, platform));
    if (!matchedRoot) {
      throw new Error(`Refused to inspect directory outside authorized DSH roots: ${resolved}`);
    }

    // Verify realpath containment to avoid symlink escape when browsing
    let rootReal: string;
    try {
      rootReal = await fs.realpath(matchedRoot.path);
    } catch {
      rootReal = path.resolve(matchedRoot.path);
    }
    const targetReal = await fs.realpath(resolved);
    if (!isStrictlyInside(targetReal, rootReal, platform)) {
      throw new Error(`Refused to inspect symlink escaping authorized DSH roots: ${resolved}`);
    }

    const snapshot = this.lastSnapshot ?? (await this.getSnapshot({ activeSessionId: opts.activeSessionId }));
    const key = normalizePathKey(resolved, platform);
    let parentCleanable = true;
    for (const cat of snapshot.categories) {
      const match = cat.items.find((i) => normalizePathKey(i.path, platform) === key);
      if (match) {
        // For sessions containing an active session, sibling inactive sessions inside it can still be cleaned.
        parentCleanable = match.cleanable || match.protectedReason === 'activeSession';
        break;
      }
    }

    return listItemChildren(resolved, matchedRoot, categoryId, {
      activeSessionId: opts.activeSessionId,
      signal: opts.signal,
      parentCleanable,
    });
  }

  async cleanCategory(
    categoryId: StorageCategoryId,
    opts: { activeSessionId?: string } = {},
  ): Promise<CleanOperationResult> {
    const result = await cleanCategoryQuick(
      categoryId,
      { ...this.options, activeSessionId: opts.activeSessionId },
      this.lastSnapshot ?? undefined,
    );
    this.lastSnapshot = result.snapshot;
    return result;
  }

  async cleanSafeAll(opts: { activeSessionId?: string } = {}): Promise<CleanOperationResult> {
    const result = await cleanAllSafe(
      { ...this.options, activeSessionId: opts.activeSessionId },
      this.lastSnapshot ?? undefined,
    );
    this.lastSnapshot = result.snapshot;
    return result;
  }

  async deletePaths(
    paths: readonly string[],
    opts: { activeSessionId?: string } = {},
  ): Promise<CleanOperationResult> {
    const result = await deleteStoragePaths(
      paths,
      { ...this.options, activeSessionId: opts.activeSessionId },
      this.lastSnapshot ?? undefined,
    );
    this.lastSnapshot = result.snapshot;
    return result;
  }
}

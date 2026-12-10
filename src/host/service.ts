import path from 'node:path';
import { cleanAllSafe, cleanCategoryQuick, deleteStoragePaths } from '../core/cleaner.js';
import { normalizePathKey } from '../core/format.js';
import { discoverDshRoots, type DiscoverRootsOptions } from '../core/roots.js';
import { isStrictlyInside, realpathNative } from '../core/safety.js';
import { listItemChildren, scanDshStorage } from '../core/scanner.js';
import type {
  CleanOperationResult,
  DirectoryEntryItem,
  DirectoryListing,
  StorageCategoryId,
  StorageScanSnapshot,
} from '../core/types.js';

export interface StorageCleanServiceOptions extends DiscoverRootsOptions {}

interface SessionStoreLike {
  list?: () => Array<{ id: string; header?: { cwd?: string } }>;
}

export class StorageCleanService {
  private lastSnapshot: StorageScanSnapshot | null = null;
  private inflightScan: Promise<StorageScanSnapshot> | null = null;
  private scanAbort: AbortController | null = null;
  private scanGeneration = 0;
  private pendingMutation = Promise.resolve();

  constructor(
    private readonly options: StorageCleanServiceOptions = {},
    private readonly sessions?: SessionStoreLike,
  ) {}

  private scanOptions(signal?: AbortSignal) {
    const activeSessions = this.sessions?.list?.().map((session) => ({
      id: session.id,
      ...(session.header?.cwd ? { cwd: session.header.cwd } : {}),
    })) ?? [];
    return {
      ...this.options,
      activeSessions,
      activeSessionIds: activeSessions.map((session) => session.id),
      activeSessionsKnown: typeof this.sessions?.list === 'function',
      signal,
    };
  }

  getCachedSnapshot(): StorageScanSnapshot | null {
    return this.lastSnapshot;
  }

  async getSnapshot(opts: { force?: boolean; signal?: AbortSignal } = {}): Promise<StorageScanSnapshot> {
    await this.pendingMutation;
    opts.signal?.throwIfAborted();
    if (!opts.force && this.lastSnapshot) return this.lastSnapshot;
    if (this.inflightScan && !opts.force) return this.inflightScan;

    this.scanAbort?.abort();
    const controller = new AbortController();
    this.scanAbort = controller;
    const signal = opts.signal ? AbortSignal.any([controller.signal, opts.signal]) : controller.signal;
    const generation = ++this.scanGeneration;
    const promise = scanDshStorage(this.scanOptions(signal)).then((snapshot) => {
      if (generation === this.scanGeneration) this.lastSnapshot = snapshot;
      return snapshot;
    });
    this.inflightScan = promise;
    try {
      return await promise;
    } finally {
      if (this.inflightScan === promise) this.inflightScan = null;
      if (this.scanAbort === controller) this.scanAbort = null;
    }
  }

  async listChildren(
    targetPath: string,
    categoryId: StorageCategoryId,
    opts: { signal?: AbortSignal; offset?: number } = {},
  ): Promise<DirectoryListing> {
    const platform = this.options.platform ?? process.platform;
    const roots = await discoverDshRoots(this.options);
    const resolved = path.resolve(targetPath);
    const root = roots.find((candidate) => isStrictlyInside(resolved, candidate.path, platform));
    if (!root) throw new Error(`Refused to inspect a path outside authorized DSH roots: ${resolved}`);

    const rootReal = await realpathNative(root.path);
    const targetReal = await realpathNative(resolved);
    const expectedPath = path.join(rootReal, path.relative(root.path, resolved));
    if (normalizePathKey(targetReal, platform) !== normalizePathKey(expectedPath, platform) ||
        !isStrictlyInside(targetReal, rootReal, platform)) {
      throw new Error(`Refused to inspect an aliased DSH path: ${resolved}`);
    }

    const snapshot = this.lastSnapshot ?? (await this.getSnapshot());
    return this.listSnapshotChildren(snapshot, resolved, categoryId, opts);
  }

  private async listSnapshotChildren(
    snapshot: StorageScanSnapshot, resolved: string, categoryId: StorageCategoryId,
    opts: { signal?: AbortSignal; offset?: number; selectedPaths?: ReadonlySet<string> } = {},
  ): Promise<DirectoryListing> {
    const platform = this.options.platform ?? process.platform;
    const key = normalizePathKey(resolved, platform);
    const parent = snapshot.categories.flatMap((category) => category.items)
      .find((item) => normalizePathKey(item.path, platform) === key);
    if (!parent?.isDirectory || !parent.canExplore || parent.categoryId !== categoryId) {
      throw new Error('The selected directory is not available for drill-down.');
    }
    const root = snapshot.roots.find((candidate) => candidate.id === parent.rootId);
    if (!root) throw new Error('The selected directory has no configured storage root.');
    const options = this.scanOptions(opts.signal);
    const isAttachmentBucket = parent.categoryId === 'attachments' &&
      path.dirname(parent.relativePath) === path.join('attachments', 'v1', 'objects');
    const parentCleanable = !parent.partial && (
      parent.cleanable || isAttachmentBucket ||
      (parent.protectedReason === 'activeSession' && options.activeSessionsKnown)
    );

    return listItemChildren(parent.path, root, parent.categoryId, {
      ...options,
      ...opts,
      parentCleanable,
    });
  }

  async cleanCategory(categoryId: StorageCategoryId): Promise<CleanOperationResult> {
    return this.mutate(() => cleanCategoryQuick(categoryId, this.scanOptions(), this.lastSnapshot ?? undefined));
  }

  async cleanSafeAll(): Promise<CleanOperationResult> {
    return this.mutate(() => cleanAllSafe(this.scanOptions(), this.lastSnapshot ?? undefined));
  }

  async deletePaths(paths: readonly string[]): Promise<CleanOperationResult> {
    return this.mutate(async () => {
      const options = this.scanOptions();
      const snapshot = await scanDshStorage(options);
      const items = new Map(snapshot.categories.flatMap((category) => category.items)
        .map((item) => [item.path, item]));
      const childrenByParent = new Map<string, Set<string>>();
      for (const target of new Set(paths)) {
        const parent = items.get(path.dirname(target));
        if (items.has(target) || !parent?.canExplore) continue;
        const children = childrenByParent.get(parent.path) ?? new Set<string>();
        children.add(target);
        childrenByParent.set(parent.path, children);
      }
      const authorizedDeletionEntries: DirectoryEntryItem[] = [];
      for (const [parentPath, selectedPaths] of childrenByParent) {
        const parent = items.get(parentPath)!;
        const listing = await this.listSnapshotChildren(snapshot, parentPath, parent.categoryId, { selectedPaths })
          .catch(() => undefined);
        if (listing) authorizedDeletionEntries.push(...listing.entries);
      }
      return deleteStoragePaths(paths, { ...options, authorizedDeletionEntries }, snapshot);
    });
  }

  private mutate(operation: () => Promise<CleanOperationResult>): Promise<CleanOperationResult> {
    const result = this.pendingMutation.then(async () => {
      ++this.scanGeneration;
      this.scanAbort?.abort();
      this.scanAbort = null;
      this.inflightScan = null;
      const cleaned = await operation();
      this.lastSnapshot = cleaned.snapshot;
      return cleaned;
    });
    this.pendingMutation = result.then(() => undefined, () => undefined);
    return result;
  }
}

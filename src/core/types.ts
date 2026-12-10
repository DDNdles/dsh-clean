export type StorageCategoryId =
  | 'cache'
  | 'attachments'
  | 'sessions'
  | 'pluginCache'
  | 'profiles'
  | 'runtimes'
  | 'pluginData'
  | 'backupsLogs'
  | 'config'
  | 'unclassified';

export type SafetyTier = 'safe' | 'selective' | 'protected';

export type StorageRootKind = 'dshHome' | 'desktopUserData' | 'desktopUpdater';

export type ProtectedReason =
  | 'credentials'
  | 'config'
  | 'activeProfile'
  | 'referencedTarball'
  | 'activeSession'
  | 'primaryRuntime'
  | 'installedPluginData';

export type ItemBadge = 'inUse' | 'orphan' | 'safe' | 'caution' | 'protected';

export interface DriveInfo {
  id: string;
  label: string;
  totalBytes: number;
  freeBytes: number;
  usedByDshBytes: number;
}

export interface StorageRootSummary {
  id: string;
  kind: StorageRootKind;
  path: string;
  driveLabel: string;
  bytes: number;
  exists: boolean;
}

export interface StorageItem {
  id: string;
  categoryId: StorageCategoryId;
  rootId: string;
  path: string;
  relativePath: string;
  name: string;
  subtitle?: string;
  isDirectory: boolean;
  bytes: number;
  fileCount: number;
  mtimeMs: number;
  cleanable: boolean;
  quickClean: boolean;
  protectedReason?: ProtectedReason;
  badge?: ItemBadge;
  canExplore?: boolean;
  partial?: boolean;
}

export interface StorageCategorySummary {
  id: StorageCategoryId;
  color: string;
  safety: SafetyTier;
  bytes: number;
  fileCount: number;
  itemCount: number;
  quickCleanBytes: number;
  quickCleanCount: number;
  deletableBytes: number;
  items: StorageItem[];
}

export interface StorageScanSnapshot {
  scannedAt: number;
  durationMs: number;
  totalBytes: number;
  totalFiles: number;
  reclaimableBytes: number;
  reclaimableCount: number;
  drives: DriveInfo[];
  roots: StorageRootSummary[];
  categories: StorageCategorySummary[];
}

export interface DirectoryEntryItem {
  path: string;
  relativePath: string;
  name: string;
  isDirectory: boolean;
  bytes: number;
  fileCount: number;
  mtimeMs: number;
  cleanable: boolean;
  protectedReason?: ProtectedReason;
  partial?: boolean;
}

export interface DirectoryListing {
  parentPath: string;
  rootId: string;
  categoryId: StorageCategoryId;
  entries: DirectoryEntryItem[];
  nextOffset?: number;
}

export interface SkippedDeletion {
  path: string;
  code: string;
  message: string;
}

export interface CleanOperationResult {
  freedBytes: number;
  deletedCount: number;
  deletedPaths: string[];
  skipped: SkippedDeletion[];
  snapshot: StorageScanSnapshot | null;
}

export interface CategoryMeta {
  id: StorageCategoryId;
  color: string;
  safety: SafetyTier;
  defaultOrder: number;
}

export const CATEGORY_META_LIST: readonly CategoryMeta[] = [
  { id: 'cache', color: '#3b82f6', safety: 'safe', defaultOrder: 1 },
  { id: 'sessions', color: '#22c55e', safety: 'selective', defaultOrder: 2 },
  { id: 'runtimes', color: '#8b5cf6', safety: 'protected', defaultOrder: 3 },
  { id: 'profiles', color: '#ef4444', safety: 'selective', defaultOrder: 4 },
  { id: 'pluginData', color: '#f97316', safety: 'selective', defaultOrder: 5 },
  { id: 'attachments', color: '#06b6d4', safety: 'selective', defaultOrder: 6 },
  { id: 'pluginCache', color: '#ec4899', safety: 'safe', defaultOrder: 7 },
  { id: 'backupsLogs', color: '#eab308', safety: 'safe', defaultOrder: 8 },
  { id: 'config', color: '#6b7280', safety: 'protected', defaultOrder: 9 },
  { id: 'unclassified', color: '#9ca3af', safety: 'protected', defaultOrder: 10 },
] as const;

export const CATEGORY_META_BY_ID: Record<StorageCategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORY_META_LIST.map((entry) => [entry.id, entry]),
) as Record<StorageCategoryId, CategoryMeta>;

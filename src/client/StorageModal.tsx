import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Blocks,
  Check,
  ChevronRight,
  Copy,
  Cpu,
  Database,
  Folder,
  FolderOutput,
  HardDrive,
  KeyRound,
  Lock,
  PackageCheck,
  Paperclip,
  Puzzle,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CleanOperationResult,
  DirectoryListing,
  StorageCategoryId,
  StorageCategorySummary,
  StorageItem,
  StorageScanSnapshot,
} from '../core/types.js';
import { formatBytes, formatDateShort, formatPercent } from './format.js';
import { rpc } from './rpc.js';
import type { CleanModalStore } from './store.js';

type Translator = (key: string, params?: Record<string, unknown>) => string;
type SortKey = 'size' | 'mtime' | 'name';

interface PendingConfirm {
  kind: 'safeAll' | 'categoryQuick' | 'paths';
  title: string;
  description: string;
  caution?: boolean;
  categoryId?: StorageCategoryId;
  paths?: string[];
  previewLabels: string[];
  totalBytes: number;
  count: number;
}

interface SubFolderState {
  categoryId: StorageCategoryId;
  itemName: string;
  listing: DirectoryListing;
}

function CategoryIcon({ id, size = 18 }: { id: StorageCategoryId; size?: number }) {
  switch (id) {
    case 'cache':
      return <FolderOutput size={size} strokeWidth={1.75} />;
    case 'sessions':
      return <Database size={size} strokeWidth={1.75} />;
    case 'runtimes':
      return <Cpu size={size} strokeWidth={1.75} />;
    case 'profiles':
      return <Blocks size={size} strokeWidth={1.75} />;
    case 'pluginData':
      return <Puzzle size={size} strokeWidth={1.75} />;
    case 'attachments':
      return <Paperclip size={size} strokeWidth={1.75} />;
    case 'pluginCache':
      return <PackageCheck size={size} strokeWidth={1.75} />;
    case 'backupsLogs':
      return <Archive size={size} strokeWidth={1.75} />;
    case 'config':
      return <KeyRound size={size} strokeWidth={1.75} />;
    case 'unclassified':
      return <Lock size={size} strokeWidth={1.75} />;
  }
}

export function StorageModalOverlay({
  ctx,
  t,
  store,
}: {
  ctx: any;
  t: Translator;
  store: CleanModalStore;
}) {
  const [modalState, setModalState] = useState(() => store.getSnapshot());
  useEffect(() => store.subscribe(() => setModalState(store.getSnapshot())), [store]);

  const [snapshot, setSnapshot] = useState<StorageScanSnapshot | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const [activeDriveId, setActiveDriveId] = useState<string>();
  const [selectedCategoryId, setSelectedCategoryId] = useState<StorageCategoryId | null>(null);
  const [subFolder, setSubFolder] = useState<SubFolderState | null>(null);
  const [loadingSubFolder, setLoadingSubFolder] = useState(false);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('size');
  const [visibleLimit, setVisibleLimit] = useState(120);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [selectedCategoryId, subFolder]);

  const runScan = useCallback(
    async (force: boolean) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setScanning(true);
      setError(null);
      try {
        const result = await rpc<StorageScanSnapshot>(
          ctx,
          force ? 'scan' : 'snapshot',
          { force },
          ctrl.signal,
        );
        if (!ctrl.signal.aborted) {
          setSnapshot(result);
        }
      } catch (err: any) {
        if (!ctrl.signal.aborted) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (abortRef.current === ctrl) {
          setScanning(false);
        }
      }
    },
    [ctx],
  );

  // Trigger initial scan each time modal opens
  useEffect(() => {
    if (!modalState.open) {
      abortRef.current?.abort();
      return;
    }
    setNotice(null);
    setError(null);
    void runScan(true);
  }, [modalState.open, runScan]);

  // Escape key closes confirm -> sub-folder -> category -> modal
  useEffect(() => {
    if (!modalState.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (pendingConfirm) {
        if (!cleaning) setPendingConfirm(null);
        return;
      }
      if (subFolder) {
        setSubFolder(null);
        setSelectedPaths(new Set());
        return;
      }
      if (selectedCategoryId) {
        setSelectedCategoryId(null);
        setQuery('');
        setSelectedPaths(new Set());
        return;
      }
      store.close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalState.open, pendingConfirm, cleaning, subFolder, selectedCategoryId, store]);

  const handleClose = useCallback(() => {
    if (cleaning) return;
    setPendingConfirm(null);
    setSubFolder(null);
    setSelectedCategoryId(null);
    setQuery('');
    setSelectedPaths(new Set());
    store.close();
  }, [cleaning, store]);

  const copyText = useCallback(async (value: string) => {
    try {
      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(value);
      setCopiedPath(value);
      window.setTimeout(() => {
        setCopiedPath((prev) => (prev === value ? null : prev));
      }, 1500);
    } catch {
      // Clipboard unavailable
    }
  }, []);

  const openCategory = useCallback((id: StorageCategoryId) => {
    setSelectedCategoryId(id);
    setSubFolder(null);
    setQuery('');
    setSortBy('size');
    setVisibleLimit(120);
    setSelectedPaths(new Set());
  }, []);

  const openSubFolder = useCallback(
    async (item: StorageItem) => {
      if (!item.isDirectory) return;
      setLoadingSubFolder(true);
      setError(null);
      try {
        const listing = await rpc<DirectoryListing>(ctx, 'listChildren', {
          path: item.path,
          categoryId: item.categoryId,
        });
        setSubFolder({ categoryId: item.categoryId, itemName: item.name, listing });
        setQuery('');
        setSelectedPaths(new Set());
      } catch (err: any) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingSubFolder(false);
      }
    },
    [ctx],
  );

  const loadMoreChildren = useCallback(async () => {
    if (!subFolder || subFolder.listing.nextOffset === undefined) return;
    setLoadingSubFolder(true);
    try {
      const page = await rpc<DirectoryListing>(ctx, 'listChildren', {
        path: subFolder.listing.parentPath,
        categoryId: subFolder.categoryId,
        offset: subFolder.listing.nextOffset,
      });
      setSubFolder((current) => {
        if (current !== subFolder) return current;
        const entries = new Map(current.listing.entries.map((entry) => [entry.path, entry]));
        for (const entry of page.entries) entries.set(entry.path, entry);
        return { ...current, listing: { ...page, entries: [...entries.values()] } };
      });
      setVisibleLimit((current) => current + page.entries.length);
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoadingSubFolder(false);
    }
  }, [ctx, subFolder]);

  const executeClean = useCallback(async () => {
    if (!pendingConfirm || cleaning) return;
    setCleaning(true);
    setError(null);
    setNotice(null);
    try {
      let result: CleanOperationResult;
      if (pendingConfirm.kind === 'safeAll') {
        result = await rpc<CleanOperationResult>(ctx, 'cleanSafeAll');
      } else if (pendingConfirm.kind === 'categoryQuick' && pendingConfirm.categoryId) {
        result = await rpc<CleanOperationResult>(ctx, 'cleanCategory', {
          categoryId: pendingConfirm.categoryId,
        });
      } else {
        result = await rpc<CleanOperationResult>(ctx, 'deletePaths', {
          paths: pendingConfirm.paths ?? [],
        });
      }

      if (result.snapshot) setSnapshot(result.snapshot);
      else setError(t('notice.rescanFailed'));
      setPendingConfirm(null);
      setSelectedPaths(new Set());

      // Refresh open sub-folder if still viewing one
      if (subFolder) {
        try {
          const listing = await rpc<DirectoryListing>(ctx, 'listChildren', {
            path: subFolder.listing.parentPath,
            categoryId: subFolder.categoryId,
          });
          setSubFolder({ ...subFolder, listing });
        } catch {
          setSubFolder(null);
        }
      }

      if (result.skipped.length > 0) {
        setNotice(
          t('notice.cleanedWithSkipped', {
            freed: formatBytes(result.freedBytes),
            count: result.deletedCount,
            skipped: result.skipped.length,
          }),
        );
      } else {
        setNotice(
          t('notice.cleaned', {
            freed: formatBytes(result.freedBytes),
            count: result.deletedCount,
          }),
        );
      }
    } catch (err: any) {
      setError(err instanceof Error ? err.message : String(err));
      setPendingConfirm(null);
    } finally {
      setCleaning(false);
    }
  }, [pendingConfirm, cleaning, ctx, subFolder, t]);

  const activeCategory: StorageCategorySummary | null = useMemo(() => {
    if (!snapshot || !selectedCategoryId) return null;
    return snapshot.categories.find((c) => c.id === selectedCategoryId) ?? null;
  }, [snapshot, selectedCategoryId]);

  const filteredCategoryItems = useMemo(() => {
    if (!activeCategory) return [];
    const needle = query.trim().toLowerCase();
    const list = activeCategory.items.filter((item) => {
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.relativePath.toLowerCase().includes(needle) ||
        (item.subtitle ?? '').toLowerCase().includes(needle)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'mtime') return b.mtimeMs - a.mtimeMs;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.bytes - a.bytes || a.name.localeCompare(b.name);
    });
  }, [activeCategory, query, sortBy]);

  const filteredSubEntries = useMemo(() => {
    if (!subFolder) return [];
    const needle = query.trim().toLowerCase();
    const list = subFolder.listing.entries.filter((entry) => {
      if (!needle) return true;
      return entry.name.toLowerCase().includes(needle) || entry.relativePath.toLowerCase().includes(needle);
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'mtime') return b.mtimeMs - a.mtimeMs;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.bytes - a.bytes || a.name.localeCompare(b.name);
    });
  }, [subFolder, query, sortBy]);

  const currentSelectableItems = useMemo(() => {
    if (subFolder) {
      return filteredSubEntries
        .filter((e) => e.cleanable)
        .map((e) => ({ path: e.path, name: e.name, bytes: e.bytes }));
    }
    return filteredCategoryItems
      .filter((i) => i.cleanable)
      .map((i) => ({ path: i.path, name: i.name, bytes: i.bytes }));
  }, [subFolder, filteredSubEntries, filteredCategoryItems]);

  const selectedSummary = useMemo(() => {
    let bytes = 0;
    let count = 0;
    const paths: string[] = [];
    const labels: string[] = [];
    for (const item of currentSelectableItems) {
      if (selectedPaths.has(item.path)) {
        bytes += item.bytes;
        count += 1;
        paths.push(item.path);
        labels.push(`${item.name} (${formatBytes(item.bytes)})`);
      }
    }
    return { bytes, count, paths, labels };
  }, [currentSelectableItems, selectedPaths]);

  const toggleSelectPath = useCallback((p: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (currentSelectableItems.length === 0) return;
    setSelectedPaths((prev) => {
      const allSelected = currentSelectableItems.every((i) => prev.has(i.path));
      if (allSelected) return new Set();
      return new Set(currentSelectableItems.map((i) => i.path));
    });
  }, [currentSelectableItems]);

  const requestQuickCleanCategory = useCallback(
    (cat: StorageCategorySummary) => {
      const targets = cat.items.filter((i) => i.cleanable && i.quickClean);
      setPendingConfirm({
        kind: 'categoryQuick',
        categoryId: cat.id,
        title: t('confirm.cleanCategoryTitle', { category: t(`category.${cat.id}.name`) }),
        description: t('confirm.cleanCategoryDesc', {
          count: targets.length,
          size: formatBytes(cat.quickCleanBytes),
        }),
        previewLabels: targets.slice(0, 6).map((i) => `${i.relativePath} (${formatBytes(i.bytes)})`),
        totalBytes: cat.quickCleanBytes,
        count: targets.length,
      });
    },
    [t],
  );

  const requestSafeAllClean = useCallback(() => {
    if (!snapshot || snapshot.reclaimableBytes <= 0) return;
    const targets: StorageItem[] = [];
    for (const cat of snapshot.categories) {
      for (const item of cat.items) {
        if (item.cleanable && item.quickClean) targets.push(item);
      }
    }
    setPendingConfirm({
      kind: 'safeAll',
      title: t('confirm.safeAllTitle'),
      description: t('confirm.safeAllDesc', {
        count: targets.length,
        size: formatBytes(snapshot.reclaimableBytes),
      }),
      previewLabels: targets
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 6)
        .map((i) => `${i.relativePath} (${formatBytes(i.bytes)})`),
      totalBytes: snapshot.reclaimableBytes,
      count: targets.length,
    });
  }, [snapshot, t]);

  const requestDeleteSingle = useCallback(
    (target: { path: string; name: string; bytes: number }, caution: boolean) => {
      setPendingConfirm({
        kind: 'paths',
        title: t('confirm.deleteItemsTitle', { count: 1 }),
        description: caution
          ? t('confirm.deleteCautionDesc', { count: 1, size: formatBytes(target.bytes) })
          : t('confirm.deleteSafeDesc', { count: 1, size: formatBytes(target.bytes) }),
        caution,
        paths: [target.path],
        previewLabels: [`${target.name} (${formatBytes(target.bytes)})`],
        totalBytes: target.bytes,
        count: 1,
      });
    },
    [t],
  );

  const requestDeleteSelected = useCallback(() => {
    if (selectedSummary.count === 0) return;
    const caution = activeCategory?.safety !== 'safe';
    setPendingConfirm({
      kind: 'paths',
      title: t('confirm.deleteItemsTitle', { count: selectedSummary.count }),
      description: caution
        ? t('confirm.deleteCautionDesc', {
            count: selectedSummary.count,
            size: formatBytes(selectedSummary.bytes),
          })
        : t('confirm.deleteSafeDesc', {
            count: selectedSummary.count,
            size: formatBytes(selectedSummary.bytes),
          }),
      caution,
      paths: selectedSummary.paths,
      previewLabels: selectedSummary.labels.slice(0, 6),
      totalBytes: selectedSummary.bytes,
      count: selectedSummary.count,
    });
  }, [selectedSummary, activeCategory, t]);

  if (!modalState.open || typeof document === 'undefined') return null;

  const drives = snapshot?.drives ?? [];
  const currentDrive = drives.find((drive) => drive.id === activeDriveId) ?? drives[0];
  const nonEmptyCategories = (snapshot?.categories ?? []).filter((c) => c.bytes > 0 || c.itemCount > 0);
  const topLegendCategories = nonEmptyCategories.slice(0, 6);
  const restCategories = nonEmptyCategories.slice(6);
  const restBytes = restCategories.reduce((sum, c) => sum + c.bytes, 0);

  const badgeLabel = (badge?: StorageItem['badge']) => {
    if (!badge) return null;
    return (
      <span className={`dcl-badge dcl-badge-${badge}`}>
        {t(`badge.${badge}`)}
      </span>
    );
  };

  const protectedTooltip = (reason?: StorageItem['protectedReason']) => {
    if (!reason) return t('protected.generic');
    return t(`protected.${reason}`);
  };

  return createPortal(
    <div className="dcl-backdrop" role="presentation">
      <div className="dcl-mask" onMouseDown={handleClose} aria-hidden="true" />
      <div
        className="dcl-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('modal.title')}
      >
        {/* Top bar (matches DSH Settings modal header) */}
        <div className="dcl-topbar">
          <div className="dcl-topbar-left">
            <h2 className="dcl-topbar-title">{t('modal.title')}</h2>
          </div>
          <div className="dcl-topbar-right">
            <button
              type="button"
              className="dcl-btn dcl-btn-sm"
              onClick={() => void runScan(true)}
              disabled={scanning || cleaning}
            >
              <RefreshCw size={12.5} className={scanning ? 'dcl-spin' : undefined} />
              {t('actions.recalculate')}
            </button>
            <button
              type="button"
              className="dcl-close-btn"
              onClick={handleClose}
              aria-label={t('actions.close')}
              title={t('actions.close')}
              disabled={cleaning}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="dcl-body" ref={bodyRef}>
          <div className="dcl-body-stack">
            {error && (
              <div className="dcl-banner dcl-banner-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  className="dcl-banner-close"
                  onClick={() => setError(null)}
                  aria-label={t('actions.close')}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {notice && (
              <div className="dcl-banner dcl-banner-success" role="status">
                <span>{notice}</span>
                <button
                  type="button"
                  className="dcl-banner-close"
                  onClick={() => setNotice(null)}
                  aria-label={t('actions.close')}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* OVERVIEW VIEW */}
            {!activeCategory && (
              <>
                {/* DSH-style Summary Card (mirrors Settings Account balanceCard) */}
                <div className="dcl-card dcl-summary-card">
                  <div className="dcl-summary-row">
                    <div className="dcl-summary-label-group">
                      <span className="dcl-summary-title">{t('overview.totalLabel')}</span>
                      {scanning ? (
                        <span className="dcl-summary-sub">
                          <RefreshCw size={11.5} className="dcl-spin" />
                          {t('overview.scanning')}
                        </span>
                      ) : snapshot ? (
                        <span className="dcl-summary-sub">
                          {snapshot.totalFiles.toLocaleString()} {t('drill.files')}
                        </span>
                      ) : null}
                    </div>
                    <span className="dcl-summary-amount">
                      {snapshot ? formatBytes(snapshot.totalBytes) : '—'}
                    </span>
                  </div>

                  {snapshot && snapshot.reclaimableBytes > 0 && (
                    <div className="dcl-summary-row">
                      <span className="dcl-summary-muted">
                        {t('overview.reclaimable', { size: formatBytes(snapshot.reclaimableBytes) })}
                      </span>
                      <div className="dcl-summary-actions">
                        <button
                          type="button"
                          className="dcl-btn dcl-btn-primary"
                          onClick={requestSafeAllClean}
                          disabled={scanning || cleaning}
                        >
                          {t('actions.quickCleanAll')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Drive Breakdown Card */}
                <div className="dcl-card dcl-drive-card">
                <div className="dcl-drive-head">
                  <div className="dcl-drive-title">
                    <HardDrive size={15} strokeWidth={1.75} />
                    <span>{currentDrive?.label ?? 'DSH'}</span>
                  </div>
                  {drives.length > 1 && (
                    <div className="dcl-drive-tabs">
                      {drives.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`dcl-drive-tab${d.id === currentDrive?.id ? ' is-active' : ''}`}
                          onClick={() => setActiveDriveId(d.id)}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Segmented colorful bar */}
                <div className="dcl-bar-track" role="img" aria-label={t('overview.barAria')}>
                  {snapshot &&
                    snapshot.totalBytes > 0 &&
                    nonEmptyCategories
                      .filter((c) => c.bytes > 0)
                      .map((cat) => {
                        const pct = (cat.bytes / snapshot.totalBytes) * 100;
                        return (
                          <div
                            key={cat.id}
                            className="dcl-bar-seg"
                            style={{ width: `${pct}%`, backgroundColor: cat.color }}
                            title={`${t(`category.${cat.id}.name`)} · ${formatBytes(cat.bytes)} (${formatPercent(cat.bytes, snapshot.totalBytes)})`}
                            onClick={() => openCategory(cat.id)}
                          />
                        );
                      })}
                </div>

                {/* Drive capacity subtitle */}
                <div className="dcl-drive-sub">
                  {currentDrive && currentDrive.totalBytes > 0
                    ? t('overview.driveSummary', {
                        used: formatBytes(currentDrive.usedByDshBytes),
                        free: formatBytes(currentDrive.freeBytes),
                        total: formatBytes(currentDrive.totalBytes),
                      })
                    : snapshot
                      ? t('overview.filesSummary', {
                          used: formatBytes(snapshot.totalBytes),
                          files: snapshot.totalFiles,
                        })
                      : t('overview.scanning')}
                </div>

                {/* Category Legend */}
                {snapshot && (
                  <div className="dcl-legend">
                    {topLegendCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className="dcl-legend-row"
                        onClick={() => openCategory(cat.id)}
                      >
                        <span className="dcl-legend-left">
                          <span className="dcl-dot" style={{ backgroundColor: cat.color }} />
                          <span className="dcl-legend-name">{t(`category.${cat.id}.name`)}</span>
                        </span>
                        <span className="dcl-legend-size">{formatBytes(cat.bytes)}</span>
                      </button>
                    ))}
                    {restCategories.length > 0 && (
                      <div className="dcl-legend-row is-static">
                        <span className="dcl-legend-left">
                          <span className="dcl-dot" style={{ backgroundColor: '#6b7280' }} />
                          <span className="dcl-legend-name">
                            {t('overview.otherCategories', { count: restCategories.length })}
                          </span>
                        </span>
                        <span className="dcl-legend-size">{formatBytes(restBytes)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Data Directories */}
                {snapshot && snapshot.roots.length > 0 && (
                  <div className="dcl-roots-block">
                    <span className="dcl-roots-heading">{t('overview.dataDirs')}</span>
                    {snapshot.roots.map((root) => (
                      <div key={root.id} className="dcl-root-row">
                        <div className="dcl-root-path-wrap">
                          <span className="dcl-root-path" title={root.path}>
                            {root.path}
                          </span>
                          <button
                            type="button"
                            className="dcl-copy-btn"
                            onClick={() => copyText(root.path)}
                            title={t('actions.copyPath')}
                            aria-label={t('actions.copyPath')}
                          >
                            {copiedPath === root.path ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                        </div>
                        <span className="dcl-root-size">{formatBytes(root.bytes)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="dcl-footnote">{t('overview.footnote')}</p>

              {/* Category Drill-Down List Card (exact ZCode Screenshot 2) */}
              {snapshot && (
                <div className="dcl-card">
                  {nonEmptyCategories.length === 0 ? (
                    <div className="dcl-empty">{t('overview.empty')}</div>
                  ) : (
                    nonEmptyCategories.map((cat) => (
                      <div
                        key={cat.id}
                        className="dcl-cat-row"
                        role="button"
                        tabIndex={0}
                        onClick={() => openCategory(cat.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openCategory(cat.id);
                          }
                        }}
                      >
                        <div className="dcl-cat-left">
                          <span className="dcl-cat-icon">
                            <CategoryIcon id={cat.id} size={17} />
                          </span>
                          <div className="dcl-cat-meta">
                            <div className="dcl-cat-name-line">
                              <span className="dcl-cat-name">{t(`category.${cat.id}.name`)}</span>
                              {cat.safety === 'protected' && (
                                <span className="dcl-badge dcl-badge-protected">
                                  {t('badge.protected')}
                                </span>
                              )}
                            </div>
                            <div className="dcl-cat-size-line">
                              <span>{formatBytes(cat.bytes)}</span>
                              {cat.quickCleanBytes > 0 && (
                                <span className="dcl-cat-reclaim-note">
                                  · {t('category.safeReclaimable', { size: formatBytes(cat.quickCleanBytes) })}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="dcl-cat-right">
                          {cat.quickCleanBytes > 0 && (
                            <button
                              type="button"
                              className="dcl-btn dcl-btn-sm"
                              disabled={cleaning || scanning}
                              onClick={(e) => {
                                e.stopPropagation();
                                requestQuickCleanCategory(cat);
                              }}
                            >
                              {t('actions.clean')}
                            </button>
                          )}
                          <span className="dcl-chevron">
                            <ChevronRight size={16} />
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}

          {/* CATEGORY / SUBFOLDER DRILL-DOWN VIEW */}
          {activeCategory && (
            <>
              <div className="dcl-drill-head">
                <div className="dcl-breadcrumbs">
                  <button
                    type="button"
                    className="dcl-crumb-btn"
                    onClick={() => {
                      if (subFolder) {
                        setSubFolder(null);
                        setQuery('');
                        setSelectedPaths(new Set());
                      } else {
                        setSelectedCategoryId(null);
                        setQuery('');
                        setSelectedPaths(new Set());
                      }
                    }}
                  >
                    <ArrowLeft size={14} />
                    {subFolder ? t(`category.${activeCategory.id}.name`) : t('actions.backOverview')}
                  </button>
                  {subFolder && (
                    <>
                      <span>/</span>
                      <span>{subFolder.itemName}</span>
                    </>
                  )}
                </div>

                <div className="dcl-card dcl-drill-card-head">
                  <div className="dcl-drill-head-left">
                    <span className="dcl-cat-icon">
                      {subFolder ? (
                        <Folder size={17} strokeWidth={1.75} />
                      ) : (
                        <CategoryIcon id={activeCategory.id} size={17} />
                      )}
                    </span>
                    <div className="dcl-drill-title-wrap">
                      <div className="dcl-drill-title-row">
                        <span className="dcl-drill-title">
                          {subFolder ? subFolder.itemName : t(`category.${activeCategory.id}.name`)}
                        </span>
                        <span className="dcl-legend-size">
                          {formatBytes(
                            subFolder
                              ? subFolder.listing.entries.reduce((s, e) => s + e.bytes, 0)
                              : activeCategory.bytes,
                          )}
                        </span>
                      </div>
                      <span className="dcl-drill-desc">
                        {subFolder
                          ? subFolder.listing.parentPath
                          : t(`category.${activeCategory.id}.desc`)}
                      </span>
                    </div>
                  </div>

                  {!subFolder && activeCategory.quickCleanBytes > 0 && (
                    <button
                      type="button"
                      className="dcl-btn dcl-btn-primary"
                      disabled={cleaning || scanning}
                      onClick={() => requestQuickCleanCategory(activeCategory)}
                    >
                      {t('actions.cleanSafeInCategory', {
                        size: formatBytes(activeCategory.quickCleanBytes),
                      })}
                    </button>
                  )}
                </div>

                {/* Search & Sort Toolbar */}
                <div className="dcl-toolbar">
                  <div className="dcl-search-wrap">
                    <span className="dcl-search-icon">
                      <Search size={13} />
                    </span>
                    <input
                      type="text"
                      className="dcl-search-input"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t('drill.searchPlaceholder')}
                    />
                  </div>
                  <div className="dcl-sort-group">
                    {(['size', 'mtime', 'name'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        className={`dcl-pill-btn${sortBy === key ? ' is-active' : ''}`}
                        onClick={() => setSortBy(key)}
                      >
                        {t(`sort.${key}`)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bulk Selection Bar */}
              {selectedSummary.count > 0 && (
                <div className="dcl-select-bar">
                  <span>
                    {t('drill.selectedCount', {
                      count: selectedSummary.count,
                      size: formatBytes(selectedSummary.bytes),
                    })}
                  </span>
                  <div className="dcl-select-bar-actions">
                    <button
                      type="button"
                      className="dcl-btn dcl-btn-sm"
                      onClick={() => setSelectedPaths(new Set())}
                      disabled={cleaning}
                    >
                      {t('actions.clearSelection')}
                    </button>
                    <button
                      type="button"
                      className="dcl-btn dcl-btn-sm dcl-btn-danger"
                      onClick={requestDeleteSelected}
                      disabled={cleaning}
                    >
                      <Trash2 size={13} />
                      {t('actions.deleteSelected')}
                    </button>
                  </div>
                </div>
              )}

              {/* Items List */}
              <div className="dcl-card">
                {currentSelectableItems.length > 0 && (
                  <div className="dcl-item-list-head">
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        className="dcl-checkbox"
                        checked={
                          currentSelectableItems.length > 0 &&
                          currentSelectableItems.every((i) => selectedPaths.has(i.path))
                        }
                        onChange={toggleSelectAll}
                      />
                      <span>{t('drill.selectAllCleanable', { count: currentSelectableItems.length })}</span>
                    </label>
                    <span>
                      {t('drill.totalItems', {
                        count: subFolder ? filteredSubEntries.length : filteredCategoryItems.length,
                      })}
                    </span>
                  </div>
                )}

                {loadingSubFolder ? (
                  <div className="dcl-empty">
                    <RefreshCw size={15} className="dcl-spin" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    {t('overview.scanning')}
                  </div>
                ) : subFolder ? (
                  filteredSubEntries.length === 0 && subFolder.listing.nextOffset === undefined ? (
                    <div className="dcl-empty">{t('drill.empty')}</div>
                  ) : (
                    <>
                      {filteredSubEntries.slice(0, visibleLimit).map((entry) => (
                        <div key={entry.path} className="dcl-item-row">
                          <div className="dcl-item-left">
                            <input
                              type="checkbox"
                              className="dcl-checkbox"
                              disabled={!entry.cleanable}
                              checked={selectedPaths.has(entry.path)}
                              onChange={() => toggleSelectPath(entry.path)}
                            />
                            <div className="dcl-item-body">
                              <div className="dcl-item-top">
                                <span className="dcl-item-name" title={entry.name}>
                                  {entry.name}
                                </span>
                                {!entry.cleanable && (
                                  <span className="dcl-badge dcl-badge-protected">
                                    {t('badge.protected')}
                                  </span>
                                )}
                              </div>
                              <span className="dcl-item-sub" title={entry.path}>
                                {entry.fileCount} {t('drill.files')} · {formatDateShort(entry.mtimeMs)} · {entry.relativePath}
                              </span>
                            </div>
                          </div>
                          <div className="dcl-item-right">
                            <span className="dcl-item-size">{entry.partial ? t('notice.partial') : formatBytes(entry.bytes)}</span>
                            {entry.cleanable ? (
                              <button
                                type="button"
                                className="dcl-icon-action"
                                title={t('actions.delete')}
                                aria-label={t('actions.delete')}
                                disabled={cleaning}
                                onClick={() =>
                                  requestDeleteSingle(
                                    { path: entry.path, name: entry.name, bytes: entry.bytes },
                                    activeCategory.safety !== 'safe',
                                  )
                                }
                              >
                                <Trash2 size={14} />
                              </button>
                            ) : (
                              <span className="dcl-icon-locked" title={protectedTooltip(entry.protectedReason)}>
                                <Lock size={14} />
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                      {(filteredSubEntries.length > visibleLimit || subFolder.listing.nextOffset !== undefined) && (
                        <div className="dcl-empty" style={{ padding: '12px' }}>
                          <button
                            type="button"
                            className="dcl-btn dcl-btn-sm"
                            disabled={loadingSubFolder}
                            onClick={() => {
                              if (visibleLimit < filteredSubEntries.length) {
                                setVisibleLimit((n) => n + 150);
                              } else {
                                void loadMoreChildren();
                              }
                            }}
                          >
                            {t('drill.loadMore')}
                          </button>
                        </div>
                      )}
                    </>
                  )
                ) : filteredCategoryItems.length === 0 ? (
                  <div className="dcl-empty">{t('drill.empty')}</div>
                ) : (
                  <>
                    {filteredCategoryItems.slice(0, visibleLimit).map((item) => (
                      <div key={item.id} className="dcl-item-row">
                        <div className="dcl-item-left">
                          <input
                            type="checkbox"
                            className="dcl-checkbox"
                            disabled={!item.cleanable}
                            checked={selectedPaths.has(item.path)}
                            onChange={() => toggleSelectPath(item.path)}
                          />
                          <div className="dcl-item-body">
                            <div className="dcl-item-top">
                              {item.canExplore && item.isDirectory ? (
                                <button
                                  type="button"
                                  className="dcl-item-name-link"
                                  onClick={() => void openSubFolder(item)}
                                  title={item.path}
                                >
                                  <Folder size={13} />
                                  <span>{item.name}</span>
                                </button>
                              ) : (
                                <span className="dcl-item-name" title={item.path}>
                                  {item.name}
                                </span>
                              )}
                              {badgeLabel(item.badge)}
                            </div>
                            <span className="dcl-item-sub" title={item.path}>
                              {item.fileCount} {t('drill.files')} · {formatDateShort(item.mtimeMs)} · {item.subtitle ?? item.relativePath}
                            </span>
                          </div>
                        </div>
                        <div className="dcl-item-right">
                          <span className="dcl-item-size">{item.partial ? t('notice.partial') : formatBytes(item.bytes)}</span>
                          {item.canExplore && item.isDirectory && (
                            <button
                              type="button"
                              className="dcl-icon-action is-explore"
                              title={t('actions.inspect')}
                              aria-label={t('actions.inspect')}
                              onClick={() => void openSubFolder(item)}
                            >
                              <ChevronRight size={15} />
                            </button>
                          )}
                          {item.cleanable ? (
                            <button
                              type="button"
                              className="dcl-icon-action"
                              title={t('actions.delete')}
                              aria-label={t('actions.delete')}
                              disabled={cleaning}
                              onClick={() =>
                                requestDeleteSingle(
                                  { path: item.path, name: item.name, bytes: item.bytes },
                                  !item.quickClean,
                                )
                              }
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : (
                            <span className="dcl-icon-locked" title={protectedTooltip(item.protectedReason)}>
                              <Lock size={14} />
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                    {filteredCategoryItems.length > visibleLimit && (
                      <div className="dcl-empty" style={{ padding: '12px' }}>
                        <button
                          type="button"
                          className="dcl-btn dcl-btn-sm"
                          onClick={() => setVisibleLimit((n) => n + 150)}
                        >
                          +{filteredCategoryItems.length - visibleLimit}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
          </div>
        </div>

        {/* 2-Step Confirmation Overlay */}
        {pendingConfirm && (
          <div
            className="dcl-confirm-overlay"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !cleaning) setPendingConfirm(null);
            }}
          >
            <div className="dcl-confirm-card" role="alertdialog" aria-modal="true">
              <div className="dcl-confirm-head">
                <AlertTriangle
                  size={17}
                  style={{
                    color: pendingConfirm.caution
                      ? 'var(--dsw-alias-state-danger-primary, #dc2626)'
                      : 'var(--dsw-alias-label-secondary)',
                    flex: 'none',
                  }}
                />
                <h3 className="dcl-confirm-title">{pendingConfirm.title}</h3>
              </div>
              <p className="dcl-confirm-desc">{pendingConfirm.description}</p>
              {pendingConfirm.previewLabels.length > 0 && (
                <div className="dcl-confirm-paths">
                  {pendingConfirm.previewLabels.map((label, idx) => (
                    <div key={idx} className="dcl-confirm-path" title={label}>
                      {label}
                    </div>
                  ))}
                  {pendingConfirm.count > pendingConfirm.previewLabels.length && (
                    <div className="dcl-confirm-path">
                      {t('confirm.moreItems', {
                        count: pendingConfirm.count - pendingConfirm.previewLabels.length,
                      })}
                    </div>
                  )}
                </div>
              )}
              <div className="dcl-confirm-footer">
                <button
                  type="button"
                  className="dcl-btn"
                  disabled={cleaning}
                  onClick={() => setPendingConfirm(null)}
                >
                  {t('actions.cancel')}
                </button>
                <button
                  type="button"
                  className={`dcl-btn ${pendingConfirm.caution ? 'dcl-btn-danger-solid' : 'dcl-btn-primary'}`}
                  disabled={cleaning}
                  onClick={() => void executeClean()}
                >
                  {cleaning ? (
                    <>
                      <RefreshCw size={13} className="dcl-spin" />
                      {t('actions.cleaning')}
                    </>
                  ) : (
                    t('actions.confirmDelete')
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths';
import { extractDriveLabel, normalizePathKey } from './format.js';
import { isStrictlyInside, realpathNative } from './safety.js';
import type { StorageRootKind, StorageRootSummary } from './types.js';

export interface DiscoverRootsOptions {
  dshHome?: string;
  /**
   * Whether to also discover OS Desktop Electron userData & updater caches.
   * Defaults to true when scanning the default user DSH home, and false when an explicit custom dshHome is supplied.
   */
  includeDesktopData?: boolean;
  desktopUserDataDir?: string;
  desktopUpdaterDir?: string;
  platform?: NodeJS.Platform;
  env?: Record<string, string | undefined>;
  homeDir?: string;
}

export interface DiscoveredRoot {
  id: string;
  kind: StorageRootKind;
  path: string;
  driveLabel: string;
  exists: boolean;
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.lstat(target);
    return true;
  } catch {
    return false;
  }
}

export function resolveDesktopUserDataPath(
  platform: NodeJS.Platform = process.platform,
  env: Record<string, string | undefined> = process.env,
  homeDir: string = os.homedir(),
): string {
  if (platform === 'win32') {
    const appData = env.APPDATA?.trim() || path.join(homeDir, 'AppData', 'Roaming');
    return path.join(appData, '@deepseek-ai', 'dsh-desktop');
  }
  if (platform === 'darwin') {
    return path.join(homeDir, 'Library', 'Application Support', '@deepseek-ai', 'dsh-desktop');
  }
  const configHome = env.XDG_CONFIG_HOME?.trim() || path.join(homeDir, '.config');
  return path.join(configHome, '@deepseek-ai', 'dsh-desktop');
}

/**
 * electron-builder generates `updaterCacheDirName` in `app-update.yml` by
 * stripping `/` from the scoped npm package name (`@deepseek-ai/dsh-desktop`
 * -> `@deepseek-aidsh-desktop-updater`). This is intentionally a single path
 * segment without a separator, not a missing comma typo.
 */
export const ELECTRON_UPDATER_CACHE_DIR_NAME = '@deepseek-aidsh-desktop-updater';

export function resolveDesktopUpdaterPath(
  platform: NodeJS.Platform = process.platform,
  env: Record<string, string | undefined> = process.env,
  homeDir: string = os.homedir(),
): string {
  if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA?.trim() || path.join(homeDir, 'AppData', 'Local');
    return path.join(localAppData, ELECTRON_UPDATER_CACHE_DIR_NAME);
  }
  if (platform === 'darwin') {
    return path.join(homeDir, 'Library', 'Caches', ELECTRON_UPDATER_CACHE_DIR_NAME);
  }
  const cacheHome = env.XDG_CACHE_HOME?.trim() || path.join(homeDir, '.cache');
  return path.join(cacheHome, ELECTRON_UPDATER_CACHE_DIR_NAME);
}

export function resolveDesktopUpdaterCandidates(
  platform: NodeJS.Platform = process.platform,
  env: Record<string, string | undefined> = process.env,
  homeDir: string = os.homedir(),
): string[] {
  const primary = resolveDesktopUpdaterPath(platform, env, homeDir);
  if (platform === 'win32') {
    return [primary];
  }
  // On macOS/Linux also check scoped fallback in case a custom build splits the scope segment.
  const fallback =
    platform === 'darwin'
      ? path.join(homeDir, 'Library', 'Caches', '@deepseek-ai', 'dsh-desktop-updater')
      : path.join(env.XDG_CACHE_HOME?.trim() || path.join(homeDir, '.cache'), '@deepseek-ai', 'dsh-desktop-updater');
  return [primary, fallback];
}

export async function discoverDshRoots(options: DiscoverRootsOptions = {}): Promise<DiscoveredRoot[]> {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? os.homedir();
  const explicitHome = typeof options.dshHome === 'string' && options.dshHome.trim().length > 0;
  const dshHome = explicitHome ? path.resolve(options.dshHome!.trim()) : resolveDshHome(undefined, env);
  const includeDesktop = options.includeDesktopData ?? !explicitHome;

  const candidates: Array<{ id: string; kind: StorageRootKind; dir: string; alwaysInclude: boolean }> = [
    { id: 'dsh-home', kind: 'dshHome', dir: dshHome, alwaysInclude: true },
  ];

  if (options.desktopUserDataDir) {
    candidates.push({
      id: 'desktop-userdata',
      kind: 'desktopUserData',
      dir: path.resolve(options.desktopUserDataDir),
      alwaysInclude: false,
    });
  } else if (includeDesktop) {
    candidates.push({
      id: 'desktop-userdata',
      kind: 'desktopUserData',
      dir: path.resolve(resolveDesktopUserDataPath(platform, env, homeDir)),
      alwaysInclude: false,
    });
  }

  if (options.desktopUpdaterDir) {
    candidates.push({
      id: 'desktop-updater',
      kind: 'desktopUpdater',
      dir: path.resolve(options.desktopUpdaterDir),
      alwaysInclude: false,
    });
  } else if (includeDesktop) {
    const updaterDirs = resolveDesktopUpdaterCandidates(platform, env, homeDir);
    for (let i = 0; i < updaterDirs.length; i += 1) {
      candidates.push({
        id: i === 0 ? 'desktop-updater' : `desktop-updater-${i}`,
        kind: 'desktopUpdater',
        dir: path.resolve(updaterDirs[i]),
        alwaysInclude: false,
      });
    }
  }

  const seen = new Set<string>();
  const results: DiscoveredRoot[] = [];
  const canonicalRoots: string[] = [];
  for (const candidate of candidates) {
    const key = normalizePathKey(candidate.dir, platform);
    if (seen.has(key)) continue;
    const exists = await pathExists(candidate.dir);
    if (!exists && !candidate.alwaysInclude) continue;
    if (exists) {
      const canonical = await realpathNative(candidate.dir);
      if (canonicalRoots.some((root) =>
        normalizePathKey(root, platform) === normalizePathKey(canonical, platform) ||
        isStrictlyInside(root, canonical, platform) || isStrictlyInside(canonical, root, platform),
      )) {
        throw new Error('DSH storage roots overlap. Configure separate storage directories before scanning.');
      }
      canonicalRoots.push(canonical);
    }
    seen.add(key);
    results.push({
      id: candidate.id,
      kind: candidate.kind,
      path: candidate.dir,
      driveLabel: extractDriveLabel(candidate.dir, platform),
      exists,
    });
  }
  return results;
}

export function toEmptyRootSummaries(roots: DiscoveredRoot[]): StorageRootSummary[] {
  return roots.map((r) => ({
    id: r.id,
    kind: r.kind,
    path: r.path,
    driveLabel: r.driveLabel,
    bytes: 0,
    exists: r.exists,
  }));
}

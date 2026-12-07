import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths';
import { extractDriveLabel, normalizePathKey } from './format.js';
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

export function resolveDesktopUpdaterPath(
  platform: NodeJS.Platform = process.platform,
  env: Record<string, string | undefined> = process.env,
  homeDir: string = os.homedir(),
): string {
  if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA?.trim() || path.join(homeDir, 'AppData', 'Local');
    return path.join(localAppData, '@deepseek-aidsh-desktop-updater');
  }
  if (platform === 'darwin') {
    return path.join(homeDir, 'Library', 'Caches', '@deepseek-ai', 'dsh-desktop-updater');
  }
  const cacheHome = env.XDG_CACHE_HOME?.trim() || path.join(homeDir, '.cache');
  return path.join(cacheHome, '@deepseek-ai', 'dsh-desktop-updater');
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
    candidates.push({
      id: 'desktop-updater',
      kind: 'desktopUpdater',
      dir: path.resolve(resolveDesktopUpdaterPath(platform, env, homeDir)),
      alwaysInclude: false,
    });
  }

  const seen = new Set<string>();
  const results: DiscoveredRoot[] = [];
  for (const candidate of candidates) {
    const key = normalizePathKey(candidate.dir, platform);
    if (seen.has(key)) continue;
    const exists = await pathExists(candidate.dir);
    if (!exists && !candidate.alwaysInclude) continue;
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

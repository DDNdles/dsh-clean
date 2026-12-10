import { realpath } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { normalizePathKey } from './format.js';
import type { DiscoveredRoot } from './roots.js';

export const realpathNative = promisify(realpath.native);
export const STANDARD_PROFILES = new Set(['desktop', 'web', 'cli', 'acp', 'headless']);

export const PROTECTED_DSH_HOME_ENTRIES = new Set([
  '.credentials.yaml', '.env', 'agents.md', 'cordis.patch.yml', 'skills', '.agent-presets',
  '.anonymous-user-id', '.cc-switch-profile-sync.json', 'pet.json', 'skin-center-active.json',
  'remote-web-ui-devices.json', 'settings.yaml', 'settings.yml', 'config.yaml', 'config.yml',
]);

export const DESKTOP_CACHE_ENTRIES = new Set([
  'cache', 'code cache', 'gpucache', 'grshadercache', 'dawnwebgpucache', 'dawngraphitecache',
  'shadercache', 'gpupersistentcache', 'videodecodestats',
]);

export const DESKTOP_LOG_ENTRIES = new Set(['logs']);

export interface ProfileInventory {
  referencedTarballs: Map<string, string[]>;
  installedPackages: Set<string>;
  complete: boolean;
}

export interface ProtectionPolicy {
  targets: ReadonlyMap<string, boolean>;
}

/** Read available profiles, withholding cache cleanup if the inventory is incomplete. */
export async function inspectProfileInventory(
  dshHome: string,
  platform: NodeJS.Platform = process.platform,
): Promise<ProfileInventory> {
  const referencedTarballs = new Map<string, string[]>();
  const installedPackages = new Set<string>();
  const profilesDir = path.join(dshHome, 'profiles');
  let complete = true;

  let entries;
  try {
    entries = await fs.readdir(profilesDir, { withFileTypes: true });
  } catch (error) {
    return { referencedTarballs, installedPackages, complete: (error as NodeJS.ErrnoException).code === 'ENOENT' };
  }

  const addPackage = (name: string) => {
    installedPackages.add(name.toLowerCase());
    if (name.startsWith('@')) installedPackages.add(name.split('/')[0].toLowerCase());
  };
  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const profileDir = path.join(profilesDir, entry.name);
    try {
      const manifest = JSON.parse(await fs.readFile(path.join(profileDir, 'package.json'), 'utf8'));
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
        complete = false;
        continue;
      }
      const dependencies = { ...manifest.dependencies, ...manifest.devDependencies };
      for (const [name, spec] of Object.entries(dependencies)) {
        addPackage(name);
        if (typeof spec !== 'string' || !spec.startsWith('file:')) continue;
        const file = spec.startsWith('file://') ? fileURLToPath(spec) : decodeURIComponent(spec.slice(5));
        const resolved = path.resolve(profileDir, file);
        const candidates = [resolved];
        try {
          candidates.push(await realpathNative(resolved));
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') complete = false;
        }
        for (const candidate of candidates) {
          const key = normalizePathKey(candidate, platform);
          const profiles = referencedTarballs.get(key) ?? [];
          if (!profiles.includes(entry.name)) profiles.push(entry.name);
          referencedTarballs.set(key, profiles);
        }
      }
      const bundles = manifest.dsh?.profile?.bundles;
      if (Array.isArray(bundles)) {
        for (const bundle of bundles) {
          if (typeof bundle === 'string') addPackage(bundle);
        }
      }
    } catch {
      complete = false;
    }
  }
  return { referencedTarballs, installedPackages, complete };
}

export function isBackupName(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith('.log') ||
    /^(?:cordis\.patch\.ya?ml|settings\.ya?ml|config\.ya?ml|package(?:-lock)?\.json)\.bak(?:-[0-9][0-9t:.z-]*)?$/.test(lower);
}

export function isImportedSettings(name: string): boolean {
  return /^settings\.ya?ml\.imported(?:-[0-9][0-9t:.z-]*)?$/i.test(name);
}

export function isStrictlyInside(candidate: string, parent: string, platform = process.platform): boolean {
  const mod = platform === 'win32' ? path.win32 : path.posix;
  const key = normalizePathKey(candidate, platform);
  const base = normalizePathKey(parent, platform);
  const separator = mod.sep;
  const prefix = base.endsWith(separator) ? base : `${base}${separator}`;
  return key !== base && key.startsWith(prefix);
}

/** Authorize only paths classified by the current scan or a server-side drill-down. */
export async function assertSafeDeletionPath(
  target: string,
  roots: readonly DiscoveredRoot[],
  policy: ProtectionPolicy,
  platform: NodeJS.Platform = process.platform,
) {
  if (!path.isAbsolute(target) || target.includes(String.fromCharCode(0))) {
    throw new Error('Deletion requires an absolute path.');
  }
  const resolved = path.resolve(target);
  const requestedStat = await fs.lstat(resolved);
  if (requestedStat.isSymbolicLink()) {
    throw new Error('Symbolic links cannot be deleted through a resolved alias.');
  }
  const canonicalPath = await realpathNative(resolved);
  const isDirectory = policy.targets.get(normalizePathKey(canonicalPath, platform));
  if (isDirectory === undefined) throw new Error('The selected entry is not eligible for deletion.');
  const root = roots.find((candidate) => isStrictlyInside(canonicalPath, candidate.path, platform));
  if (!root) throw new Error('The selected entry is outside the configured DSH roots.');

  const rootReal = await realpathNative(root.path);
  const [rootStat, stat] = await Promise.all([fs.stat(rootReal), fs.lstat(canonicalPath)]);
  if (requestedStat.dev !== stat.dev || requestedStat.ino !== stat.ino ||
      !isStrictlyInside(canonicalPath, rootReal, platform) ||
      stat.dev !== rootStat.dev ||
      (isDirectory ? !stat.isDirectory() : !stat.isFile())) {
    throw new Error('The selected entry resolves to a different filesystem path or type.');
  }
  return { resolvedPath: canonicalPath, stat };
}

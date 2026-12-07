import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizePathKey } from './format.js';
import type { DiscoveredRoot } from './roots.js';

export const STANDARD_PROFILES = new Set(['desktop', 'web', 'cli', 'acp', 'headless']);

export const PROTECTED_DSH_HOME_ENTRIES = new Set([
  '.credentials.yaml',
  '.env',
  'agents.md',
  'cordis.patch.yml',
  'skills',
  '.agent-presets',
  '.anonymous-user-id',
  '.cc-switch-profile-sync.json',
  'pet.json',
  'skin-center-active.json',
  'remote-web-ui-devices.json',
  'settings.yaml',
  'settings.yml',
  'config.yaml',
  'config.yml',
]);

export const DESKTOP_CACHE_ENTRIES = new Set([
  'cache',
  'code cache',
  'gpucache',
  'grshadercache',
  'dawnwebgpucache',
  'dawngraphitecache',
  'shadercache',
  'gpupersistentcache',
  'service worker',
  'videodecodestats',
  'blob_storage',
]);

export const DESKTOP_LOG_ENTRIES = new Set(['logs', 'plugin-operations']);

export interface ProfileInventory {
  /** Map from normalized tarball path -> referencing profile names */
  referencedTarballs: Map<string, string[]>;
  /** Lowercased package / bundle names currently installed in any profile */
  installedPackages: Set<string>;
}

export interface ProtectionPolicy {
  /** Exact normalized paths that may never be deleted (nor any ancestor containing them). */
  protectedPaths: ReadonlySet<string>;
  /**
   * Normalized directory/file paths whose entire subtrees are off-limits to deletion,
   * EXCEPT for paths explicitly listed in `explicitlyCleanablePaths` (e.g. `.bak` backup files inside a profile).
   */
  lockedSubtrees: ReadonlySet<string>;
  /** Normalized paths explicitly classified as cleanable items in the current scan snapshot. */
  explicitlyCleanablePaths: ReadonlySet<string>;
}

/**
 * Inspect all `~/.dsh/profiles/*\/package.json` manifests to discover:
 * 1) Which `.tgz` files in `plugin-cache` are actively referenced via `file:` specs.
 * 2) Which plugin package names are currently installed so plugin data directories
 *    can be marked as in-use vs leftover.
 */
export async function inspectProfileInventory(
  dshHome: string,
  platform: NodeJS.Platform = process.platform,
): Promise<ProfileInventory> {
  const referencedTarballs = new Map<string, string[]>();
  const installedPackages = new Set<string>();
  const profilesDir = path.join(dshHome, 'profiles');

  let entries;
  try {
    entries = await fs.readdir(profilesDir, { withFileTypes: true });
  } catch {
    return { referencedTarballs, installedPackages };
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const profileName = entry.name;
    const profileDir = path.join(profilesDir, profileName);
    const pkgPath = path.join(profileDir, 'package.json');
    let raw: string;
    try {
      raw = await fs.readFile(pkgPath, 'utf8');
    } catch {
      continue;
    }
    let manifest: Record<string, any>;
    try {
      manifest = JSON.parse(raw);
    } catch {
      continue;
    }

    const deps = {
      ...(manifest.dependencies && typeof manifest.dependencies === 'object' ? manifest.dependencies : {}),
      ...(manifest.devDependencies && typeof manifest.devDependencies === 'object' ? manifest.devDependencies : {}),
    };
    for (const [depName, spec] of Object.entries(deps)) {
      installedPackages.add(depName.toLowerCase());
      if (depName.startsWith('@')) {
        const scope = depName.split('/')[0];
        if (scope) installedPackages.add(scope.toLowerCase());
      }
      if (typeof spec === 'string' && spec.startsWith('file:')) {
        let fileSpec = spec.slice('file:'.length);
        if (fileSpec.startsWith('///') && platform === 'win32') {
          fileSpec = fileSpec.slice(3);
        } else if (fileSpec.startsWith('//') && platform !== 'win32') {
          fileSpec = fileSpec.slice(2);
        }
        const resolved = path.isAbsolute(fileSpec) ? path.resolve(fileSpec) : path.resolve(profileDir, fileSpec);
        const key = normalizePathKey(resolved, platform);
        const list = referencedTarballs.get(key) ?? [];
        if (!list.includes(profileName)) list.push(profileName);
        referencedTarballs.set(key, list);
      }
    }

    const bundles = manifest?.dsh?.profile?.bundles;
    if (Array.isArray(bundles)) {
      for (const b of bundles) {
        if (typeof b === 'string') {
          installedPackages.add(b.toLowerCase());
          if (b.startsWith('@')) {
            const scope = b.split('/')[0];
            if (scope) installedPackages.add(scope.toLowerCase());
          }
        }
      }
    }
  }

  return { referencedTarballs, installedPackages };
}

export function isBackupName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes('.bak') ||
    lower.includes('-backup-') ||
    lower.endsWith('-backup') ||
    lower.startsWith('.backup') ||
    lower.endsWith('.backup') ||
    lower.endsWith('.log') ||
    lower.startsWith('settings.yaml.imported')
  );
}

/**
 * Returns true if `candidate` is strictly inside `parent` (not equal to `parent` and not outside).
 */
export function isStrictlyInside(
  candidate: string,
  parent: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const normCandidate = normalizePathKey(candidate, platform);
  const normParent = normalizePathKey(parent, platform);
  if (normCandidate === normParent) return false;
  const sep = path.sep;
  const prefix = normParent.endsWith(sep) ? normParent : `${normParent}${sep}`;
  return normCandidate.startsWith(prefix);
}

/**
 * Resolve and validate that a path proposed for deletion is:
 * 1) Strictly inside an authorized DSH root (never a root itself and never outside via `..` or symlinks).
 * 2) Not a symlink pointing outside.
 * 3) Not protected itself, not an ancestor of any protected path, and not inside a locked subtree
 *    unless explicitly classified as a cleanable item (such as a `.bak` backup file inside a profile).
 */
export async function assertSafeDeletionPath(
  targetPath: string,
  roots: DiscoveredRoot[],
  policy: ProtectionPolicy,
  platform: NodeJS.Platform = process.platform,
): Promise<{ resolvedPath: string; root: DiscoveredRoot }> {
  if (typeof targetPath !== 'string' || targetPath.trim().length === 0) {
    throw new Error('Deletion path must be a non-empty string.');
  }
  const resolved = path.resolve(targetPath);
  const key = normalizePathKey(resolved, platform);

  const matchedRoot = roots.find((r) => isStrictlyInside(resolved, r.path, platform));
  if (!matchedRoot) {
    throw new Error(`Refused to delete path outside authorized DSH directories: ${resolved}`);
  }

  // Never delete a directly protected path or any ancestor that contains a protected path.
  if (policy.protectedPaths.has(key)) {
    throw new Error(`Refused to delete protected DSH path: ${resolved}`);
  }
  for (const prot of policy.protectedPaths) {
    if (isStrictlyInside(prot, key, platform)) {
      throw new Error(`Refused to delete directory containing protected DSH data: ${resolved}`);
    }
  }

  // Never delete inside a locked subtree (credentials, config, active profiles, runtimes, active session)
  // unless the exact path was explicitly classified as cleanable (e.g., `.bak` backup inside a profile).
  if (!policy.explicitlyCleanablePaths.has(key)) {
    for (const locked of policy.lockedSubtrees) {
      if (key === locked || isStrictlyInside(key, locked, platform)) {
        throw new Error(`Refused to delete inside protected DSH subtree: ${resolved}`);
      }
    }
  }

  // Verify realpath containment of the parent directory to defeat symlink traversal escapes.
  let rootReal: string;
  try {
    rootReal = await fs.realpath(matchedRoot.path);
  } catch {
    rootReal = path.resolve(matchedRoot.path);
  }
  const parentDir = path.dirname(resolved);
  let parentReal: string;
  try {
    parentReal = await fs.realpath(parentDir);
  } catch {
    throw new Error(`Target parent directory does not exist: ${parentDir}`);
  }
  const normParentReal = normalizePathKey(parentReal, platform);
  const normRootReal = normalizePathKey(rootReal, platform);
  if (normParentReal !== normRootReal && !isStrictlyInside(parentReal, rootReal, platform)) {
    throw new Error(`Refused to delete through symlink escaping DSH root: ${resolved}`);
  }

  const stat = await fs.lstat(resolved);
  if (!stat.isSymbolicLink()) {
    const targetReal = await fs.realpath(resolved);
    if (!isStrictlyInside(targetReal, rootReal, platform)) {
      throw new Error(`Refused to delete resolved path outside DSH root: ${resolved}`);
    }
  }

  return { resolvedPath: resolved, root: matchedRoot };
}

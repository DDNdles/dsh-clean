import path from 'node:path';

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

/**
 * Format a byte count using binary (1024-based) units matching OS/ZCode display:
 * e.g. `0 B`, `55.8 MB`, `605 MB`, `11.5 GB`, `475 GB`.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < UNITS.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  const rounded =
    value >= 100
      ? Math.round(value).toString()
      : value >= 10
        ? value.toFixed(1).replace(/\.0$/, '')
        : value.toFixed(1).replace(/\.0$/, '');
  return `${rounded} ${UNITS[unitIdx]}`;
}

/**
 * Extract the top-level drive / volume label for an absolute path (`C:\` on Windows, `/` on POSIX).
 */
export function extractDriveLabel(absPath: string, platform: NodeJS.Platform = process.platform): string {
  const mod = platform === 'win32' ? path.win32 : path.posix;
  const normalized = mod.resolve(absPath);
  if (platform === 'win32') {
    const match = /^([A-Za-z]:\\)/.exec(normalized);
    if (match) return match[1].toUpperCase();
    const unc = /^(\\\\[^\\]+\\[^\\]+)/.exec(normalized);
    if (unc) return unc[1];
  }
  const root = mod.parse(normalized).root;
  return root || '/';
}

/**
 * Decode DSH's encoded session workspace folder names such as
 * `--C-Users-30959-.claude-projects-bin-Test2--` or `--C-Users-foo-Pelican~0020bike--`
 * into a concise human-readable label.
 */
export function decodeSessionDirName(dirName: string): { title: string; decodedPath: string } {
  const trimmed = dirName.replace(/^--+/, '').replace(/--+$/, '');
  if (!trimmed) return { title: dirName, decodedPath: dirName };
  const unescaped = trimmed.replace(/~([0-9a-fA-F]{4})/g, (_match, hex: string) => {
    const code = Number.parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCharCode(code) : _match;
  });
  // Windows drive encoding starts with e.g. `C-Users-...`
  const winDrive = /^([A-Za-z])-(.+)$/.exec(unescaped);
  let decodedPath: string;
  if (winDrive) {
    decodedPath = `${winDrive[1].toUpperCase()}:\\${winDrive[2].replaceAll('-', '\\')}`;
  } else {
    decodedPath = unescaped.replaceAll('-', '/');
  }
  const segments = decodedPath.split(/[\\/]+/).filter(Boolean);
  const title = segments.length > 0 ? segments[segments.length - 1] : decodedPath;
  return { title, decodedPath };
}

/**
 * Normalize a path for case-insensitive comparison on Windows and case-sensitive on POSIX.
 */
export function normalizePathKey(targetPath: string, platform: NodeJS.Platform = process.platform): string {
  const resolved = path.resolve(targetPath);
  return platform === 'win32' ? resolved.toLowerCase() : resolved;
}

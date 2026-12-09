import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { decodeSessionDirName, extractDriveLabel, formatBytes } from '../src/core/format.js';
import { discoverDshRoots, ELECTRON_UPDATER_CACHE_DIR_NAME, resolveDesktopUpdaterPath } from '../src/core/roots.js';

describe('format helpers', () => {
  test('formatBytes uses binary units matching OS / ZCode Resource Manager style', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-5)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(Math.round(55.8 * 1024 * 1024))).toBe('55.8 MB');
    expect(formatBytes(605 * 1024 * 1024)).toBe('605 MB');
    expect(formatBytes(Math.round(11.5 * 1024 * 1024 * 1024))).toBe('11.5 GB');
    expect(formatBytes(475 * 1024 * 1024 * 1024)).toBe('475 GB');
  });

  test('decodeSessionDirName decodes Windows drive and escaped space segments', () => {
    const a = decodeSessionDirName('--C-Users-30959-.claude-projects-bin-Test2--');
    expect(a.title).toBe('Test2');
    expect(a.decodedPath).toBe('C:\\Users\\30959\\.claude\\projects\\bin\\Test2');

    const b = decodeSessionDirName('--C-Users-alice-Pelican~0020bike--');
    expect(b.title).toBe('Pelican bike');
    expect(b.decodedPath).toBe('C:\\Users\\alice\\Pelican bike');
  });

  test('extractDriveLabel extracts volume label per platform', () => {
    expect(extractDriveLabel('C:\\Users\\demo\\.dsh', 'win32')).toBe('C:\\');
    expect(extractDriveLabel('/home/demo/.dsh', 'linux')).toBe('/');
  });

  test('resolveDesktopUpdaterPath matches electron-builder updaterCacheDirName across platforms', () => {
    expect(ELECTRON_UPDATER_CACHE_DIR_NAME).toBe('@deepseek-aidsh-desktop-updater');
    expect(resolveDesktopUpdaterPath('win32', { LOCALAPPDATA: 'C:\\Users\\demo\\AppData\\Local' }, 'C:\\Users\\demo')).toBe(
      path.join('C:\\Users\\demo\\AppData\\Local', '@deepseek-aidsh-desktop-updater'),
    );
    expect(resolveDesktopUpdaterPath('darwin', {}, '/Users/demo')).toBe(
      path.join('/Users/demo', 'Library', 'Caches', '@deepseek-aidsh-desktop-updater'),
    );
    expect(resolveDesktopUpdaterPath('linux', { XDG_CACHE_HOME: '/home/demo/.cache' }, '/home/demo')).toBe(
      path.join('/home/demo/.cache', '@deepseek-aidsh-desktop-updater'),
    );
  });

  test('discoverDshRoots isolates custom dshHome without leaking host desktop dirs by default', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-clean-roots-'));
    try {
      const roots = await discoverDshRoots({ dshHome: tmp });
      expect(roots).toHaveLength(1);
      expect(roots[0].kind).toBe('dshHome');
      expect(roots[0].path).toBe(path.resolve(tmp));
      expect(roots[0].exists).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

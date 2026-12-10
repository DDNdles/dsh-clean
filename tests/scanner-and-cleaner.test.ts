import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { cleanAllSafe, cleanCategoryQuick, deleteStoragePaths } from '../src/core/cleaner.js';
import { scanDshStorage } from '../src/core/scanner.js';
import { StorageCleanService } from '../src/host/service.js';

function writeSized(filePath: string, bytes: number, content?: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (content !== undefined) {
    fs.writeFileSync(filePath, content, 'utf8');
  } else {
    fs.writeFileSync(filePath, Buffer.alloc(bytes, 0x61));
  }
}

describe('storage scanner, protection policy, and safe cleaner', () => {
  let tmpRoot: string;
  let dshHome: string;
  let desktopDir: string;
  let updaterDir: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-clean-test-'));
    dshHome = path.join(tmpRoot, 'dsh-home');
    desktopDir = path.join(tmpRoot, 'dsh-desktop');
    updaterDir = path.join(tmpRoot, 'dsh-updater');

    const activeTgz = path.join(dshHome, 'plugin-cache', 'dsh-active-1.0.0.tgz');
    const orphanTgz = path.join(dshHome, 'plugin-cache', 'dsh-old-0.1.0.tgz');
    writeSized(activeTgz, 4096);
    writeSized(orphanTgz, 8192);

    // Desktop profile referencing activeTgz + a backup file inside desktop profile
    const profilePkg = JSON.stringify(
      {
        name: 'dsh-profile-desktop',
        dependencies: {
          'dsh-active': `file:${activeTgz.replaceAll('\\', '/')}`,
        },
        dsh: { profile: { bundles: ['dsh-active'] } },
      },
      null,
      2,
    );
    writeSized(path.join(dshHome, 'profiles', 'desktop', 'package.json'), 0, profilePkg);
    writeSized(path.join(dshHome, 'profiles', 'desktop', 'node_modules', 'pkg', 'index.js'), 10000);
    writeSized(path.join(dshHome, 'profiles', 'desktop', 'cordis.patch.yml.bak-123'), 2048);
    // Custom extra profile
    writeSized(path.join(dshHome, 'profiles', 'custom-exp', 'package.json'), 0, '{"name":"custom-exp"}');
    writeSized(path.join(dshHome, 'profiles', 'custom-exp', 'node_modules', 'x.js'), 5000);

    // Caches
    writeSized(path.join(dshHome, 'cache', 'attachments', 'request-images', '00', 'img.bin'), 6000);
    writeSized(path.join(dshHome, 'attachments', 'v1', 'tmp', 'partial.tmp'), 1500);
    writeSized(path.join(dshHome, 'storages', 'session_projcache', 'sessions', 's1.json'), 1200);
    writeSized(path.join(dshHome, 'data', 'browser', 'snapshots', 'shot-1.png'), 3500);
    writeSized(path.join(dshHome, 'data', 'browser', 'Cookies'), 4096);
    writeSized(path.join(dshHome, 'data', 'dsh-active', 'state.json'), 512);
    writeSized(path.join(dshHome, 'dsh-backup', 'state.json'), 512);

    // Attachments
    writeSized(path.join(dshHome, 'attachments', 'v1', 'objects', '0a', 'obj-1.png'), 9000);

    // Sessions (one active + one old in same workspace)
    writeSized(
      path.join(dshHome, 'sessions', '--C-Users-demo-AppA--', 'session-active-1', 'session.v4.jsonl.zstd'),
      2500,
    );
    writeSized(
      path.join(dshHome, 'sessions', '--C-Users-demo-AppA--', 'session-old-2', 'session.v4.jsonl.zstd'),
      7500,
    );

    // Preinstalled runtime
    writeSized(path.join(dshHome, 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'node', 'node.bin'), 12000);

    // Third-party plugin data (one installed, one leftover)
    writeSized(path.join(dshHome, 'dsh-active', 'state.json'), 1000);
    writeSized(path.join(dshHome, 'dsh-leftover', 'blob.bin'), 11000);

    // Protected configs & credentials
    writeSized(path.join(dshHome, '.credentials.yaml'), 0, 'apiKey: secret');
    writeSized(path.join(dshHome, 'AGENTS.md'), 0, '# agents');
    writeSized(path.join(dshHome, 'skills', 'my-skill', 'SKILL.md'), 0, '# skill');
    writeSized(path.join(dshHome, 'storages', 'workspace.json'), 0, '{}');
    writeSized(path.join(dshHome, 'settings.yaml.imported'), 512);

    // Desktop userData & updater
    writeSized(path.join(desktopDir, 'Code Cache', 'js', 'entry.bin'), 4500);
    writeSized(path.join(desktopDir, 'logs', 'main.log'), 1024);
    writeSized(path.join(desktopDir, 'Preferences'), 0, '{"theme":"dark"}');
    writeSized(path.join(updaterDir, 'installer.exe'), 15000);
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  test('classifies every byte without double-counting and detects referenced plugin tarballs', async () => {
    const snap = await scanDshStorage({
      dshHome,
      includeDesktopData: true,
      desktopUserDataDir: desktopDir,
      desktopUpdaterDir: updaterDir,
      activeSessionId: 'active-1',
    });

    const sumCategories = snap.categories.reduce((s, c) => s + c.bytes, 0);
    const sumRoots = snap.roots.reduce((s, r) => s + r.bytes, 0);
    expect(sumCategories).toBe(snap.totalBytes);
    expect(sumRoots).toBe(snap.totalBytes);
    expect(snap.roots).toHaveLength(3);

    // Plugin cache: active tarball is locked, orphan is quick-cleanable
    const pluginCache = snap.categories.find((c) => c.id === 'pluginCache')!;
    const activeItem = pluginCache.items.find((i) => i.name === 'dsh-active-1.0.0.tgz')!;
    const orphanItem = pluginCache.items.find((i) => i.name === 'dsh-old-0.1.0.tgz')!;
    expect(activeItem.cleanable).toBe(false);
    expect(activeItem.protectedReason).toBe('referencedTarball');
    expect(orphanItem.cleanable).toBe(true);
    expect(orphanItem.quickClean).toBe(true);

    // Backups inside desktop profile extracted to backupsLogs
    const backups = snap.categories.find((c) => c.id === 'backupsLogs')!;
    expect(backups.items.some((i) => i.name === 'desktop/cordis.patch.yml.bak-123')).toBe(true);
    expect(backups.items.some((i) => i.name === 'settings.yaml.imported')).toBe(true);
    expect(backups.items.some((i) => i.name === 'Desktop / logs')).toBe(true);

    // Plugin data tags installed vs leftover
    const pluginData = snap.categories.find((c) => c.id === 'pluginData')!;
    expect(pluginData.items.find((i) => i.name === 'dsh-active')?.badge).toBe('inUse');
    expect(pluginData.items.find((i) => i.name === 'dsh-active')?.cleanable).toBe(false);
    expect(pluginData.items.find((i) => i.name === 'dsh-active')?.protectedReason).toBe('installedPluginData');
    const unknown = snap.categories.find((c) => c.id === 'unclassified')!;
    expect(unknown.items.find((i) => i.name === 'dsh-leftover')?.cleanable).toBe(false);
    expect(unknown.items.find((i) => i.name === 'dsh-backup')?.quickClean).toBe(false);
    expect(unknown.items.find((i) => i.name === 'data/browser/Cookies')?.cleanable).toBe(false);

    // Sessions workspace containing active session is guarded
    const sessions = snap.categories.find((c) => c.id === 'sessions')!;
    const appA = sessions.items.find((i) => i.relativePath.endsWith('--C-Users-demo-AppA--'))!;
    expect(appA.cleanable).toBe(false);
    expect(appA.protectedReason).toBe('activeSession');
  });

  test('cleanAllSafe frees caches, updater, backups, and orphan tarballs while protecting credentials & active data', async () => {
    const opts = {
      dshHome,
      includeDesktopData: true,
      desktopUserDataDir: desktopDir,
      desktopUpdaterDir: updaterDir,
      activeSessionId: 'active-1',
    };

    const result = await cleanAllSafe(opts);
    expect(result.freedBytes).toBeGreaterThan(30000);
    expect(result.skipped).toEqual([]);

    // Safe items removed
    expect(fs.existsSync(path.join(dshHome, 'plugin-cache', 'dsh-old-0.1.0.tgz'))).toBe(false);
    expect(fs.existsSync(path.join(dshHome, 'profiles', 'desktop', 'cordis.patch.yml.bak-123'))).toBe(false);
    expect(fs.existsSync(path.join(dshHome, 'settings.yaml.imported'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'data', 'browser', 'Cookies'))).toBe(true);
    expect(fs.existsSync(path.join(desktopDir, 'Code Cache'))).toBe(false);
    expect(fs.existsSync(path.join(desktopDir, 'logs'))).toBe(false);
    expect(fs.existsSync(path.join(updaterDir, 'installer.exe'))).toBe(false);

    // Protected & non-quick-clean items strictly preserved
    expect(fs.existsSync(path.join(dshHome, '.credentials.yaml'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'skills', 'my-skill', 'SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'storages', 'workspace.json'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'plugin-cache', 'dsh-active-1.0.0.tgz'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'profiles', 'desktop', 'package.json'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'node', 'node.bin'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'attachments', 'v1', 'objects', '0a', 'obj-1.png'))).toBe(true);
    expect(fs.existsSync(path.join(desktopDir, 'Preferences'))).toBe(true);
    expect(result.snapshot?.reclaimableBytes).toBe(0);
  });

  test('refuses deleting protected files, root directories, and outside paths while allowing sibling inactive sessions', async () => {
    const opts = {
      dshHome,
      includeDesktopData: true,
      desktopUserDataDir: desktopDir,
      desktopUpdaterDir: updaterDir,
      activeSessionId: 'active-1',
    };

    const outsideFile = path.join(tmpRoot, 'outside.txt');
    writeSized(outsideFile, 128);

    const attempt = await deleteStoragePaths(
      [
        dshHome,
        outsideFile,
        path.join(dshHome, '.credentials.yaml'),
        path.join(dshHome, 'profiles', 'desktop'),
        path.join(dshHome, 'profiles', 'desktop', 'package.json'),
        path.join(dshHome, 'plugin-cache', 'dsh-active-1.0.0.tgz'),
        path.join(dshHome, 'sessions', '--C-Users-demo-AppA--', 'session-active-1'),
      ],
      opts,
    );

    expect(attempt.deletedCount).toBe(0);
    expect(attempt.skipped).toHaveLength(7);
    expect(fs.existsSync(outsideFile)).toBe(true);
    expect(fs.existsSync(path.join(dshHome, '.credentials.yaml'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'profiles', 'desktop', 'package.json'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'sessions', '--C-Users-demo-AppA--', 'session-active-1'))).toBe(true);

    // Meanwhile, drilling into AppA and deleting the OTHER inactive session works!
    const service = new StorageCleanService(opts, {
      list: () => [{ id: 'active-1' }],
    });
    const appADir = path.join(dshHome, 'sessions', '--C-Users-demo-AppA--');
    const children = await service.listChildren(appADir, 'sessions');
    const activeChild = children.entries.find((e) => e.name === 'session-active-1')!;
    const oldChild = children.entries.find((e) => e.name === 'session-old-2')!;
    expect(activeChild.cleanable).toBe(false);
    expect(oldChild.cleanable).toBe(true);

    const delOld = await service.deletePaths([oldChild.path]);
    expect(delOld.freedBytes).toBe(7500);
    expect(fs.existsSync(oldChild.path)).toBe(false);
    expect(fs.existsSync(activeChild.path)).toBe(true);
  });

  test('cleanCategoryQuick cleans only the requested category', async () => {
    const opts = { dshHome, includeDesktopData: false };
    const result = await cleanCategoryQuick('pluginCache', opts);
    expect(result.freedBytes).toBe(8192);
    expect(fs.existsSync(path.join(dshHome, 'plugin-cache', 'dsh-old-0.1.0.tgz'))).toBe(false);
    expect(fs.existsSync(path.join(dshHome, 'plugin-cache', 'dsh-active-1.0.0.tgz'))).toBe(true);
    // Caches remain untouched when only cleaning pluginCache
    expect(fs.existsSync(path.join(dshHome, 'cache', 'attachments', 'request-images', '00', 'img.bin'))).toBe(true);
  });

  test('rejects a Windows 8.3 alias for a protected credential file', async () => {
    if (process.platform !== 'win32') return;
    const listing = execFileSync('cmd.exe', ['/d', '/c', 'dir', '/x', dshHome], { encoding: 'utf8' });
    const lines = listing.split(/\r?\n/);
    const credentialsLine = lines.find((entry) => entry.includes('.credentials.yaml'));
    const credentialsAlias = credentialsLine?.match(/\s([A-Z0-9~]{1,8}\.[A-Z0-9~]{1,3})\s+\.credentials\.yaml/i)?.[1];
    const runtimeLine = lines.find((entry) => /\sdsh-runtimes\s*$/i.test(entry));
    const runtimeAlias = runtimeLine?.match(/\s([A-Z0-9~_-]{1,8}(?:\.[A-Z0-9~_-]{1,3})?)\s+dsh-runtimes\s*$/i)?.[1];
    expect(credentialsAlias, 'Windows short-name alias should be available for the credential fixture').toBeTruthy();
    expect(runtimeAlias, 'Windows short-name alias should be available for the runtime fixture').toBeTruthy();

    const result = await deleteStoragePaths([
      path.join(dshHome, credentialsAlias!),
      path.join(dshHome, runtimeAlias!),
    ], {
      dshHome,
      includeDesktopData: false,
    });
    expect(result.deletedCount).toBe(0);
    expect(fs.existsSync(path.join(dshHome, '.credentials.yaml'))).toBe(true);
    expect(fs.existsSync(path.join(dshHome, 'dsh-runtimes'))).toBe(true);
  });
});

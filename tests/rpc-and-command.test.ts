import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { Context } from '@deepseek-ai/cordis';
import { TypertRegistry } from '@deepseek-ai/dsh-typert-registry';
import { TypertGatewayService } from '@deepseek-ai/dsh-api-gateway';
import { registerCleanCommand } from '../src/host/command.js';
import { CleanRpcService } from '../src/host/rpc.js';
import { StorageCleanService } from '../src/host/service.js';

describe('CleanRpcService and /clean slash command', () => {
  let tmpHome: string;
  let service: StorageCleanService;

  beforeEach(() => {
    tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-clean-rpc-'));
    fs.mkdirSync(path.join(tmpHome, 'cache', 'tmp'), { recursive: true });
    fs.writeFileSync(path.join(tmpHome, 'cache', 'tmp', 'junk.bin'), Buffer.alloc(4096));
    fs.writeFileSync(path.join(tmpHome, '.credentials.yaml'), 'key: keep', 'utf8');
    service = new StorageCleanService({ dshHome: tmpHome, includeDesktopData: false });
  });

  afterEach(() => {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  });

  test('RPC rejects unauthorized non-owner peers on mutating endpoints', async () => {
    const ctx: any = new Context();
    new TypertRegistry(ctx);
    ctx.provide('remoteAccess', { decide: () => ({ allowed: true }) });
    new TypertGatewayService(ctx, {
      websocketHeartbeatIntervalMs: 2000,
      streamInboxBytes: 262144,
      websocketCompression: 'deflate',
    });
    let currentPeer: any = { principal: { kind: 'guest' }, interactions: 'read' };
    ctx.provide('invocation', {
      get peer() {
        return currentPeer;
      },
    });
    const rpc = new CleanRpcService(ctx, service);

    // Read-only snapshot succeeds even for guest peer
    const snap = await rpc.snapshot({}, new AbortController().signal);
    expect((snap as any).totalBytes).toBeGreaterThanOrEqual(4096);

    // Mutating endpoint rejected for non-owner peer
    await expect(rpc.cleanSafeAll({}, new AbortController().signal)).rejects.toThrow(/owner/i);

    // Owner peer with answer permission succeeds
    currentPeer = { principal: { kind: 'owner' }, interactions: 'answer' };
    const cleaned = await rpc.cleanSafeAll({}, new AbortController().signal);
    expect((cleaned as any).freedBytes).toBe(4096);
  });

  test('/clean command handles status, scan, dry-run safe, and safe --yes', async () => {
    let registered: any = null;
    const fakeCtx = {
      commands: {
        register: (def: any) => {
          registered = def;
          return () => undefined;
        },
      },
    };
    registerCleanCommand(fakeCtx, service);
    expect(registered).toBeTruthy();
    expect(registered.name).toBe('clean');

    const statusRes = await registered.handler({ rawInput: 'status' });
    expect(statusRes.kind).toBe('success');
    expect(statusRes.text).toContain('dsh-clean');

    const dryRes = await registered.handler({ rawInput: 'safe' });
    expect(dryRes.kind).toBe('success');
    expect(dryRes.text).toContain('Dry-run');
    expect(fs.existsSync(path.join(tmpHome, 'cache', 'tmp', 'junk.bin'))).toBe(true);

    const execRes = await registered.handler({ rawInput: 'safe --yes' });
    expect(execRes.kind).toBe('success');
    expect(execRes.text).toContain('Cleaned');
    expect(fs.existsSync(path.join(tmpHome, 'cache', 'tmp', 'junk.bin'))).toBe(false);
    expect(fs.existsSync(path.join(tmpHome, '.credentials.yaml'))).toBe(true);
  });
});

import { formatBytes } from '../core/format.js';
import type { StorageCategoryId, StorageScanSnapshot } from '../core/types.js';
import type { StorageCleanService } from './service.js';

export const CLEAN_COMMAND_NAME = 'clean';

const CATEGORY_LABELS: Record<StorageCategoryId, string> = {
  cache: 'Caches & Temp',
  sessions: 'Sessions & Indexes',
  runtimes: 'Preinstalled Runtimes',
  profiles: 'Profiles & Plugins',
  pluginData: 'Plugin Data',
  attachments: 'Attachments & Media',
  pluginCache: 'Plugin Tarball Cache',
  backupsLogs: 'Backups & Logs',
  config: 'Config, Credentials & Skills',
};

function renderSnapshotText(snap: StorageScanSnapshot): string {
  const lines: string[] = [
    `dsh-clean · Total ${formatBytes(snap.totalBytes)} (${snap.totalFiles} files) · Safe reclaimable: ${formatBytes(snap.reclaimableBytes)}`,
  ];
  for (const drive of snap.drives) {
    if (drive.totalBytes > 0) {
      lines.push(
        `Drive ${drive.label}: DSH ${formatBytes(drive.usedByDshBytes)} · Free ${formatBytes(drive.freeBytes)} / ${formatBytes(drive.totalBytes)}`,
      );
    }
  }
  lines.push('');
  for (const cat of snap.categories) {
    if (cat.bytes === 0 && cat.itemCount === 0) continue;
    const reclaim = cat.quickCleanBytes > 0 ? ` (safe clean: ${formatBytes(cat.quickCleanBytes)})` : '';
    lines.push(`- ${CATEGORY_LABELS[cat.id]}: ${formatBytes(cat.bytes)}${reclaim}`);
  }
  lines.push('');
  lines.push('Data roots:');
  for (const root of snap.roots) {
    lines.push(`  ${root.path}  ${formatBytes(root.bytes)}`);
  }
  return lines.join('\n');
}

export function registerCleanCommand(ctx: any, service: StorageCleanService): () => void {
  const commands = typeof ctx?.get === 'function' ? ctx.get('commands') : ctx?.commands;
  if (!commands || typeof commands.register !== 'function') return () => undefined;

  return commands.register({
    name: CLEAN_COMMAND_NAME,
    description: 'Inspect DeepSeek Harness disk usage or safely clean caches (status | scan | safe [--yes])',
    input: { hint: '[status | scan | safe [--yes]]' },
    handler: async ({ agent, rawInput }: { agent?: any; rawInput?: string }) => {
      const input = String(rawInput ?? '').trim();
      const parts = input ? input.split(/\s+/) : [];
      const sub = (parts[0] ?? 'status').toLowerCase();
      const sessionId = typeof agent?.session?.id === 'string' ? agent.session.id : undefined;

      switch (sub) {
        case 'status':
        case 'open': {
          const snap = await service.getSnapshot({ force: false, activeSessionId: sessionId });
          return { kind: 'success', text: renderSnapshotText(snap) };
        }
        case 'scan': {
          const snap = await service.getSnapshot({ force: true, activeSessionId: sessionId });
          return { kind: 'success', text: renderSnapshotText(snap) };
        }
        case 'safe': {
          const confirmed = parts.includes('--yes') || parts.includes('-y');
          if (!confirmed) {
            const snap = await service.getSnapshot({ force: true, activeSessionId: sessionId });
            if (snap.reclaimableBytes === 0) {
              return { kind: 'success', text: 'Nothing to clean — safe caches, backups, and orphan plugin tarballs are already clean.' };
            }
            return {
              kind: 'success',
              text: `Dry-run: ${formatBytes(snap.reclaimableBytes)} across ${snap.reclaimableCount} safe items can be reclaimed (caches, backups/logs, unreferenced plugin tarballs). Run \`/clean safe --yes\` to execute.`,
            };
          }
          const result = await service.cleanSafeAll({ activeSessionId: sessionId });
          const skippedNote =
            result.skipped.length > 0 ? ` (${result.skipped.length} locked/skipped)` : '';
          return {
            kind: 'success',
            text: `Cleaned ${result.deletedCount} files, freed ${formatBytes(result.freedBytes)}${skippedNote}. Remaining DSH total: ${formatBytes(result.snapshot.totalBytes)}.`,
          };
        }
        default:
          return {
            kind: 'error',
            text: 'Usage: /clean [status | scan | safe [--yes]]',
          };
      }
    },
  });
}

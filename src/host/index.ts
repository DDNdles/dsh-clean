import Schema from '@deepseek-ai/schemastery';
import { registerCleanCommand } from './command.js';
import { CleanRpcService } from './rpc.js';
import { StorageCleanService } from './service.js';

export const name = 'dsh-clean';
export const inject = ['typertGateway'];

export const Config = Schema.object({
  dshHome: Schema.string().default(''),
  includeDesktopData: Schema.boolean().default(true),
});

export interface CleanPluginConfig {
  dshHome?: string;
  includeDesktopData?: boolean;
}

export function apply(ctx: any, config: CleanPluginConfig = {}) {
  const explicitHome = typeof config?.dshHome === 'string' && config.dshHome.trim().length > 0;
  const service = new StorageCleanService({
    ...(explicitHome ? { dshHome: config.dshHome!.trim() } : {}),
    includeDesktopData: explicitHome ? config?.includeDesktopData === true : config?.includeDesktopData !== false,
  });

  // Expose Host<->Client Typert RPC service (`dshClean`).
  new CleanRpcService(ctx, service);

  // Register optional `/clean` slash command when commands service is present.
  ctx.effect(() => registerCleanCommand(ctx, service), 'dsh-clean: /clean command');

  ctx.logger?.info?.('[dsh-clean] active (Storage Manager RPC & /clean ready)');
}

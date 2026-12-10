import Schema from '@deepseek-ai/schemastery';
import { CleanRpcService } from './rpc.js';
import { StorageCleanService } from './service.js';

export const name = 'dsh-clean';
export const inject = ['typertGateway', 'sessions'];

export const Config = Schema.object({
  dshHome: Schema.string().default(''),
  includeDesktopData: Schema.boolean(),
});

export interface CleanPluginConfig {
  dshHome?: string;
  includeDesktopData?: boolean;
}

export function apply(ctx: any, config: CleanPluginConfig = {}) {
  const explicitHome = typeof config?.dshHome === 'string' && config.dshHome.trim().length > 0;
  const service = new StorageCleanService({
    ...(explicitHome ? { dshHome: config.dshHome!.trim() } : {}),
    includeDesktopData: config?.includeDesktopData ?? !explicitHome,
  }, (() => {
    try {
      return ctx.get('sessions');
    } catch {
      return undefined;
    }
  })());

  // Expose Host<->Client Typert RPC service (`dshClean`).
  new CleanRpcService(ctx, service);

  ctx.logger?.info?.('[dsh-clean] active (Storage Manager RPC ready)');
}

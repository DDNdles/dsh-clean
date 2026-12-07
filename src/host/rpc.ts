import { Remote, RemoteError, TypertRemoteService, type RemoteErrorCode } from '@deepseek-ai/dsh-typert-protocol';
import { CATEGORY_META_BY_ID, type StorageCategoryId } from '../core/types.js';
import type { StorageCleanService } from './service.js';

declare module '@deepseek-ai/dsh-typert-protocol/types' {
  interface RemoteErrorDetailsMap {
    'clean/unauthorized': Record<string, unknown>;
    'clean/invalid': Record<string, unknown>;
    'clean/error': Record<string, unknown>;
  }
}

type Payload = Record<string, unknown>;

const MUTATING_ENDPOINTS = new Set(['cleanCategory', 'cleanSafeAll', 'deletePaths']);

function assertAuthorized(endpoint: string, peer: any): void {
  if (!MUTATING_ENDPOINTS.has(endpoint)) return;
  if (!peer) return;
  const principalKind = peer?.principal?.kind;
  const interactions = peer?.interactions;
  if (principalKind !== undefined && principalKind !== 'owner') {
    throw new RemoteError(
      'clean/unauthorized' as RemoteErrorCode,
      'Only the session owner may delete DSH storage files.',
      { endpoint },
    );
  }
  if (interactions !== undefined && interactions !== 'answer') {
    throw new RemoteError(
      'clean/unauthorized' as RemoteErrorCode,
      'This connection does not have permission to delete DSH storage files.',
      { endpoint },
    );
  }
}

function parseCategoryId(raw: unknown): StorageCategoryId {
  if (typeof raw !== 'string' || !(raw in CATEGORY_META_BY_ID)) {
    throw new RemoteError('clean/invalid' as RemoteErrorCode, `Unknown storage category "${String(raw ?? '')}".`, {
      categoryId: raw,
    });
  }
  return raw as StorageCategoryId;
}

export class CleanRpcService extends TypertRemoteService {
  constructor(
    ctx: any,
    private readonly service: StorageCleanService,
  ) {
    super(ctx, 'dshClean');
  }

  private async invoke(endpoint: string, payload: Payload = {}, signal?: AbortSignal): Promise<unknown> {
    assertAuthorized(endpoint, (this.ctx as any)?.invocation?.peer);
    const activeSessionId = typeof payload.sessionId === 'string' ? payload.sessionId : undefined;
    try {
      switch (endpoint) {
        case 'snapshot':
          return await this.service.getSnapshot({
            force: payload.force === true,
            activeSessionId,
            signal,
          });
        case 'scan':
          return await this.service.getSnapshot({
            force: true,
            activeSessionId,
            signal,
          });
        case 'listChildren': {
          const targetPath = typeof payload.path === 'string' ? payload.path : '';
          if (!targetPath) {
            throw new RemoteError('clean/invalid' as RemoteErrorCode, 'Missing path for listChildren.', { endpoint });
          }
          const categoryId = parseCategoryId(payload.categoryId);
          return await this.service.listChildren(targetPath, categoryId, { activeSessionId, signal });
        }
        case 'cleanCategory': {
          const categoryId = parseCategoryId(payload.categoryId);
          return await this.service.cleanCategory(categoryId, { activeSessionId });
        }
        case 'cleanSafeAll':
          return await this.service.cleanSafeAll({ activeSessionId });
        case 'deletePaths': {
          const rawPaths = payload.paths;
          if (!Array.isArray(rawPaths) || rawPaths.length === 0 || !rawPaths.every((p) => typeof p === 'string')) {
            throw new RemoteError('clean/invalid' as RemoteErrorCode, 'paths must be a non-empty string array.', {
              endpoint,
            });
          }
          return await this.service.deletePaths(rawPaths, { activeSessionId });
        }
        default:
          throw new RemoteError('clean/invalid' as RemoteErrorCode, `Unknown dshClean endpoint "${endpoint}".`, {
            endpoint,
          });
      }
    } catch (error) {
      if ((error as any)?.isDSHRemoteError) throw error;
      throw new RemoteError(
        'clean/error' as RemoteErrorCode,
        error instanceof Error ? error.message : String(error),
        { endpoint },
        { cause: error },
      );
    }
  }

  @Remote
  async call(endpoint: string, payload: Payload, signal: AbortSignal) {
    return this.invoke(endpoint, payload, signal);
  }

  @Remote
  async snapshot(payload: Payload, signal: AbortSignal) {
    return this.invoke('snapshot', payload, signal);
  }

  @Remote
  async scan(payload: Payload, signal: AbortSignal) {
    return this.invoke('scan', payload, signal);
  }

  @Remote
  async listChildren(payload: Payload, signal: AbortSignal) {
    return this.invoke('listChildren', payload, signal);
  }

  @Remote
  async cleanCategory(payload: Payload, signal: AbortSignal) {
    return this.invoke('cleanCategory', payload, signal);
  }

  @Remote
  async cleanSafeAll(payload: Payload, signal: AbortSignal) {
    return this.invoke('cleanSafeAll', payload, signal);
  }

  @Remote
  async deletePaths(payload: Payload, signal: AbortSignal) {
    return this.invoke('deletePaths', payload, signal);
  }
}

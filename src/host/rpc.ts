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

function assertAuthorized(endpoint: string, peer: any): void {
  if (peer?.principal?.kind !== 'owner' || peer?.interactions !== 'answer') {
    throw new RemoteError(
      'clean/unauthorized' as RemoteErrorCode,
      'Only the session owner may inspect or delete DSH storage files.',
      { endpoint },
    );
  }
}

function parseCategoryId(raw: unknown): StorageCategoryId {
  if (typeof raw !== 'string' || !Object.hasOwn(CATEGORY_META_BY_ID, raw)) {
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
    try {
      switch (endpoint) {
        case 'snapshot':
          return await this.service.getSnapshot({
            force: payload.force === true,
            signal,
          });
        case 'scan':
          return await this.service.getSnapshot({
            force: true,
            signal,
          });
        case 'listChildren': {
          const targetPath = typeof payload.path === 'string' ? payload.path : '';
          if (!targetPath) {
            throw new RemoteError('clean/invalid' as RemoteErrorCode, 'Missing path for listChildren.', { endpoint });
          }
          const categoryId = parseCategoryId(payload.categoryId);
          const offset = payload.offset ?? 0;
          if (typeof offset !== 'number' || !Number.isSafeInteger(offset) || offset < 0) {
            throw new RemoteError('clean/invalid', 'offset must be a non-negative integer.', { endpoint });
          }
          return await this.service.listChildren(targetPath, categoryId, { signal, offset });
        }
        case 'cleanCategory': {
          const categoryId = parseCategoryId(payload.categoryId);
          return await this.service.cleanCategory(categoryId);
        }
        case 'cleanSafeAll':
          return await this.service.cleanSafeAll();
        case 'deletePaths': {
          const rawPaths = payload.paths;
          if (
            !Array.isArray(rawPaths) ||
            rawPaths.length === 0 ||
            rawPaths.length > 5000 ||
            !rawPaths.every((p) => typeof p === 'string' && p.length > 0 && p.length <= 32768 &&
              !p.includes(String.fromCharCode(0)))
          ) {
            throw new RemoteError('clean/invalid' as RemoteErrorCode, 'paths must contain 1 to 5000 valid paths.', {
              endpoint,
            });
          }
          return await this.service.deletePaths(rawPaths);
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

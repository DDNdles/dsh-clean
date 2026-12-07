import React from 'react';
import { HardDrive } from 'lucide-react';
import de from '../../locale/de.json' with { type: 'json' };
import en from '../../locale/en.json' with { type: 'json' };
import es from '../../locale/es.json' with { type: 'json' };
import fr from '../../locale/fr.json' with { type: 'json' };
import ja from '../../locale/ja.json' with { type: 'json' };
import pt from '../../locale/pt.json' with { type: 'json' };
import ru from '../../locale/ru.json' with { type: 'json' };
import zh from '../../locale/zh.json' with { type: 'json' };
import { flattenDictionary } from './locale.js';
import { StorageModalOverlay } from './StorageModal.js';
import { CleanModalStore } from './store.js';
import { CLEAN_CSS } from './styles.js';

export { RemoteCallError, rpc } from './rpc.js';

const NS = 'dsh-clean';
const PLUGIN_ID = 'dsh-clean';
const MENU_ICON_KEY = 'dsh-clean.storage';
const COMMAND_NAME = 'clean';

type Translator = (key: string, params?: Record<string, unknown>) => string;

export function CleanIcon({ size }: { size?: number }) {
  return <HardDrive size={size ?? 15} strokeWidth={1.75} />;
}

function HeaderStorageButton({
  sessionId,
  t,
  openStorage,
}: {
  sessionId?: string;
  t: Translator;
  openStorage: (sessionId?: string) => void;
}) {
  const label = t('menu.storage');
  return (
    <button
      type="button"
      className="dcl-header-btn"
      aria-label={label}
      title={label}
      onClick={() => openStorage(sessionId)}
    >
      <HardDrive size={15} strokeWidth={1.75} />
    </button>
  );
}

function matchesCommandLabel(label: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return false;
  const haystack = label.toLowerCase();
  if (haystack.includes(needle)) return true;
  let at = 0;
  for (const ch of needle) {
    const found = haystack.indexOf(ch, at);
    if (found < 0) return false;
    at = found + 1;
  }
  return true;
}

function registerCommandFace(ctx: any, t: Translator): void {
  if (typeof ctx?.inject !== 'function') return;
  ctx.inject(['commandUi'], (scope: any) => {
    const commandUi = scope?.commandUi ?? scope?.get?.('commandUi');
    if (!commandUi || typeof commandUi.candidates !== 'function') return;
    const ownDesc = Object.getOwnPropertyDescriptor(commandUi, 'candidates');
    const proto = Object.getPrototypeOf(commandUi);
    const original = ownDesc ? ownDesc.value : proto?.candidates ?? commandUi.candidates;
    if (typeof original !== 'function') return;

    let disposed = false;
    const decorate = (row: any) => ({
      ...row,
      label: t('command.label'),
      description: t('command.description'),
      icon: CleanIcon,
    });

    const wrapped = async function (this: any, session: any, req: any) {
      const rows = await original.call(this, session, req);
      if (disposed || !Array.isArray(rows)) return rows;

      let matched = false;
      const next = rows.map((row: any) => {
        if (row?.name !== COMMAND_NAME) return row;
        matched = true;
        return decorate(row);
      });
      if (matched) return next;

      const query = typeof req?.query === 'string' ? req.query : '';
      const label = t('command.label');
      if (!query || !matchesCommandLabel(label, query)) return next;

      const sessionId = typeof session?.sessionId === 'string' ? session.sessionId : '';
      const descriptor = sessionId ? this?.directory?.resolve?.(sessionId, COMMAND_NAME) : undefined;
      if (!descriptor) return next;
      if (req?.position !== 'leading' && descriptor.input !== undefined) return next;

      return [
        ...next,
        decorate({
          name: descriptor.name,
          description: descriptor.description,
          ...(descriptor.input !== undefined ? { hint: descriptor.input.hint } : {}),
        }),
      ];
    };

    scope.effect(() => {
      commandUi.candidates = wrapped;
      return () => {
        disposed = true;
        const currentDesc = Object.getOwnPropertyDescriptor(commandUi, 'candidates');
        if (currentDesc?.value === wrapped) {
          if (ownDesc) Object.defineProperty(commandUi, 'candidates', ownDesc);
          else delete commandUi.candidates;
        }
      };
    });
  });
}

export const inject = ['connection', 'locale', 'slots'];

export function apply(ctx: any) {
  ctx.effect(() =>
    ctx.locale.register(NS, {
      de: flattenDictionary(de),
      en: flattenDictionary(en),
      es: flattenDictionary(es),
      fr: flattenDictionary(fr),
      ja: flattenDictionary(ja),
      pt: flattenDictionary(pt),
      ru: flattenDictionary(ru),
      zh: flattenDictionary(zh),
    }),
  );
  const t = ctx.locale.bind(NS);
  const store = new CleanModalStore();
  const openStorage = (sessionId?: string) => store.open(sessionId);

  // Inject scoped CSS styles
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = CLEAN_CSS;
    document.head.append(style);
    return () => style.remove();
  });

  // 1) Entry inside DSH's top-right `...` overflow menu (`sessionHeader`)
  ctx.effect(() =>
    ctx.slots.inject('contextMenu.icon', () =>
      ctx.slots.register(
        {
          name: 'contextMenu.icon',
          key: MENU_ICON_KEY,
        },
        () => <HardDrive size={16} strokeWidth={1.75} />,
      ),
    ),
  );

  if (typeof ctx.inject === 'function') {
    ctx.inject(['contextMenus'], (scope: any) => {
      const menus = scope?.contextMenus ?? scope?.get?.('contextMenus');
      if (!menus || typeof menus.register !== 'function') return;
      scope.effect(
        () =>
          menus.register({
            id: 'dsh-clean.storage',
            target: 'sessionHeader',
            order: 550,
            observe: () => [ctx.locale],
            resolve: ({ sessionId }: { sessionId?: string }) => [
              {
                id: 'storage-manager',
                label: t('menu.storage'),
                icon: { key: MENU_ICON_KEY },
                separatorBefore: true,
                run: () => openStorage(sessionId),
              },
            ],
          }),
        'dsh-clean: top-right sessionHeader menu entry',
      );
    });
  }

  // 2) Direct compact icon button in DSH's top-right header utility cluster (left of `...`)
  ctx.effect(() =>
    ctx.slots.inject('conversation.session.header.utilities', () =>
      ctx.slots.register(
        {
          name: 'conversation.session.header.utilities',
          id: 'dsh-clean-storage',
          order: -2,
          locale: NS,
          inject: (sessionId?: string) => ({ sessionId, t, openStorage }),
        },
        HeaderStorageButton,
      ),
    ),
  );

  // 3) Root modal overlay (portaled to document.body above window-drag chrome)
  ctx.effect(() =>
    ctx.slots.inject('shell.overlay', () =>
      ctx.slots.register(
        {
          name: 'shell.overlay',
          id: 'dsh-clean-modal',
          locale: NS,
          inject: () => ({ ctx, t, store }),
        },
        StorageModalOverlay,
      ),
    ),
  );

  // 4) Also open Storage Manager UI when user runs `/clean` or `/clean open` in chat
  if (typeof ctx.on === 'function') {
    ctx.on('command/executed', (sessionId: string, commandName: string, result: any) => {
      if (commandName === COMMAND_NAME && result?.kind === 'success') {
        openStorage(sessionId);
      }
    });
  }

  registerCommandFace(ctx, t);
}

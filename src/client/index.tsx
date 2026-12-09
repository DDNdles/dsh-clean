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

  // 2) Root modal overlay (portaled to document.body above window-drag chrome)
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
}

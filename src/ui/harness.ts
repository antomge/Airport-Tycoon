/** Outils communs aux tests des menus : monter le jeu, toucher, attendre, et changer la partie sous les menus. */
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, vi } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import type { Ads } from '../app/ads.ts';
import type { Pocket } from '../app/pocket.ts';
import type { SoundId } from '../audio/types.ts';
import type { AirportId, ElementId, GameState } from '../sim/types.ts';
import { mountUI } from './App.tsx';
import type { DemoCloud } from './demoCloud.ts';
import { demoStore, type DemoOptions, type DemoStore } from './demoStore.ts';
import { GUIDE_END } from './guide.ts';

export const RICH = 1e30;
export const levels = (airport: AirportId, n: number) =>
  Object.fromEntries(AIRPORTS[airport].elements.map((e) => [e.id, n])) as GameState['levels'];

/** À appeler une fois en haut du fichier : prépare et range la page autour de chaque test. */
export function setup() {
  let root: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('div');
    document.body.append(root);
  });
  const unmount = () => act(() => render(null, root));
  afterEach(() => {
    unmount();
    root.remove();
    vi.useRealTimers();
  });
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  return {
    $, all, unmount,
    /** ce que contient toute la page */
    page: () => root,
    mount(o: DemoOptions & { cloud?: DemoCloud; back?: boolean; pocket?: Pocket; ads?: Ads } = {}) {
      const store = demoStore({ ...o, state: { tutorialStep: GUIDE_END, ...o.state } });
      const onFocus = vi.fn<(id: ElementId) => void>(), onInsets = vi.fn(), onSound = vi.fn<(id: SoundId) => void>();
      let ui = { select: (_: ElementId) => {}, collect: () => {} };
      act(() => { ui = mountUI(root, store, { base: './', onFocus, onInsets, onSound, cloud: o.cloud ?? null, pocket: o.pocket ?? null, ads: o.ads ?? null, back: o.back ?? false }); });
      return {
        store, onFocus, onInsets, ui,
        /** les effets demandés depuis la dernière lecture */
        heard: () => onSound.mock.calls.splice(0).map(([id]) => id),
      };
    },
    dialog: () => root.querySelector<HTMLElement>('[role=dialog]'),
    actions: () => all('.actions .btn'),
    /** la dernière annonce faite au lecteur d'écran */
    news: () => all('[aria-live]').at(-1)!.textContent,
    buyButton: (id: ElementId) => $(`[data-guide="buy-${id}"]`),
    /** un vrai toucher se termine par un clic dont `detail` vaut 1 ; le clavier envoie 0 */
    click: (el: Element, detail = 1) => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })); }),
    /** toucher fait à l'instant `at`, mais traité seulement maintenant : le téléphone était occupé */
    clickLate: (el: Element, at: number) => act(() => {
      const e = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
      Object.defineProperty(e, 'timeStamp', { value: at });
      el.dispatchEvent(e);
    }),
    pointer: (el: Element, type: string) =>
      act(() => { el.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, button: 0, pointerId: 1 })); }),
    key: (el: Element, k: string, more: KeyboardEventInit = {}) =>
      act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more })); }),
    /** laisse répondre ce qui passe par le réseau */
    settle: () => act(async () => { for (let i = 0; i < 10; i++) await null; }),
    wait: (ms: number) => act(() => { vi.advanceTimersByTime(ms); }),
    patch: (store: DemoStore, p: Partial<GameState>) => act(() => store.patch(p)),
  };
}

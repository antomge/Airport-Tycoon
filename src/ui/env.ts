import { createContext } from 'preact';
import { useContext, useLayoutEffect, useReducer, useRef } from 'preact/hooks';
import type { Ads } from '../app/ads.ts';
import type { Habits, Pocket } from '../app/pocket.ts';
import type { Store, View } from '../app/types.ts';
import type { Cloud, CloudView } from '../cloud/sync.ts';
import type { SoundId } from '../audio/types.ts';
import type { Key, Lang } from '../content/i18n.ts';
import type { AirportId, ElementId } from '../sim/types.ts';

/** Ce que tous les menus partagent. Ne change ni avec l'argent ni avec le temps : voir useShown. */
export interface Env {
  store: Store;
  /** null quand cette version du jeu n'a pas de comptes */
  cloud: Cloud | null;
  lang: Lang;
  airport: AirportId;
  tr(key: Key, vars?: Record<string, string | number>): string;
  /** accordé avec un nombre, écrit à la place de {n} */
  trn(key: Key, n: number, vars?: Record<string, string | number>): string;
  nameOf(id: ElementId): string;
  /** le même en un mot */
  shortOf(id: ElementId): string;
  icon(name: string): string;
  /** ce que le jeu fait en plus dans l'application pour téléphone ; null ailleurs */
  pocket: Pocket | null;
  /** les pubs choisies ; null là où il n'y en a pas */
  ads: Ads | null;
  /** l'appareil et son navigateur, pour l'e-mail d'avis */
  about: string;
  /** joue l'effet qui répond à un geste */
  sound(id: SoundId): void;
  /** annonce au lecteur d'écran */
  say(text: string): void;
}

export const EnvContext = createContext<Env | null>(null);

export function useEnv(): Env {
  const env = useContext(EnvContext);
  if (!env) throw new Error('EnvContext manquant');
  return env;
}

/** Le compte, et ce qu'il y a à en dire. Il change rarement : on redessine à chaque fois. */
export function useCloud(cloud: Cloud | null = useEnv().cloud): { cloud: Cloud | null; view: CloudView | null } {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => cloud?.subscribe(() => redraw(undefined)), [cloud]);
  return { cloud, view: cloud?.get() ?? null };
}

export function usePocket(): { pocket: Pocket | null; habits: Habits | null } {
  const { pocket } = useEnv(), [, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => pocket?.subscribe(() => redraw(undefined)), [pocket]);
  return { pocket, habits: pocket?.get() ?? null };
}

type Shown = Record<string, unknown>;
const same = (a: Shown, b: Shown) => {
  const keys = Object.keys(b);
  return keys.length === Object.keys(a).length && keys.every((k) => Object.is(a[k], b[k]));
};

/**
 * Suit la partie et ne redessine le composant que si ce qu'il affiche change.
 * `pick` renvoie des valeurs simples (textes, nombres, oui/non), déjà arrondies comme à l'écran,
 * ou null quand la question n'a plus de sens : l'élément a disparu avec l'ancien aéroport.
 */
export function useShown<T extends object>(store: Store, pick: (view: View) => T | null, everyMs = 0): T | null {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const live = useRef<{ pick: typeof pick; shown: T | null; at: number }>({ pick, shown: null, at: 0 });
  const s = live.current, now = pick(store.get());
  s.pick = pick;
  if (now && !(s.shown && same(s.shown as Shown, now as Shown))) s.shown = now;

  useLayoutEffect(() => store.subscribe(() => {
    if (everyMs) {
      const t = performance.now();
      if (t - s.at < everyMs) return;
      s.at = t;
    }
    const next = s.pick(store.get());
    if (next && !(s.shown && same(s.shown as Shown, next as Shown))) redraw(undefined);
  }), [store, everyMs]);
  return s.shown;
}

/** Ce que le jeu fait en plus dans la poche : vibrer, et prévenir quand la caisse est pleine. Réglé appareil par appareil, à côté de la partie. */
import type { SoundId } from '../audio/types.ts';
import { t } from '../content/i18n.ts';
import type { Platform } from '../platform/types.ts';
import { offline, offlineCap, working } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';
import type { Settings, Store } from './types.ts';

export type Force = 'light' | 'medium' | 'strong';
/** le téléphone : voir src/platform/phone.ts */
export interface Hands {
  buzz(force: Force): void;
  /** affiche ce message à cette heure, à la place du précédent */
  ring(at: number, title: string, text: string, topic: string): Promise<void>;
  /** retire le message, prévu ou déjà affiché */
  hush(): Promise<void>;
  allowed(): Promise<boolean>;
  /** demande au joueur le droit d'afficher des messages */
  ask(): Promise<boolean>;
  /** ouvre la fiche du jeu dans le magasin */
  update(): void;
}
export interface Habits { buzz: boolean; ring: boolean }
export interface Pocket {
  get(): Habits;
  subscribe(fn: () => void): () => void;
  start(): Promise<void>;
  /** la main ressent ce que l'oreille entend */
  feel(id: SoundId): void;
  setBuzz(on: boolean): void;
  /** faux si le téléphone refuse */
  setRing(on: boolean): Promise<boolean>;
  /** va chercher la nouvelle version là où l'application a été installée */
  update(): void;
}

export const POCKET_KEY = 'airport-tycoon:pocket';
/** Rien pour un simple bouton : une main qu'on secoue sans arrêt ne sent plus rien. */
const FORCE: Partial<Record<SoundId, Force>> = {
  buy: 'light', hire: 'medium', open: 'medium', milestone: 'medium', decor: 'medium', vip: 'medium', rush: 'medium', bag: 'medium', reward: 'medium', boost: 'medium',
  star: 'strong', move: 'strong', fly: 'strong',
};
/** la nuit d'un joueur, en heures locales */
const NIGHT = { from: 22, to: 9 };

/** Jamais la nuit : ce qui tombe entre 22 h et 9 h attend le matin. */
export function polite(at: number): number {
  const d = new Date(at), hour = d.getHours();
  if (hour >= NIGHT.to && hour < NIGHT.from) return at;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (hour >= NIGHT.from ? 1 : 0), NIGHT.to).getTime();
}

/** Le message d'une absence qui commence maintenant ; null si elle ne rapportera rien. */
export function message(s: GameState, lang: Settings['lang'], money: (n: number, lang: Settings['lang']) => string): { at: number; title: string; text: string } | null {
  const full = s.lastSeen + offlineCap(s) * 1000, at = polite(full);
  // le pilote dépense à mesure : il n'y aura pas de caisse à annoncer
  if (working(s)) return { at, title: t(lang, 'ring.auto'), text: t(lang, 'ring.autoText') };
  const { cash } = offline(s, full).report;
  return cash > 0 ? { at, title: t(lang, 'ring.full'), text: t(lang, 'ring.fullText', { cash: money(cash, lang) }) } : null;
}

export function createPocket(p: Platform, store: Store, hands: Hands, money: (n: number, lang: Settings['lang']) => string): Pocket {
  let habits: Habits = { buzz: true, ring: false };
  const listeners = new Set<() => void>();
  function set(next: Partial<Habits>, keep = true): void {
    habits = { ...habits, ...next };
    if (keep) void p.storage.set(POCKET_KEY, JSON.stringify(habits)).catch(() => {});
    for (const fn of [...listeners]) fn();
  }
  return {
    get: () => habits,
    subscribe(fn) { listeners.add(fn); return () => void listeners.delete(fn); },
    async start() {
      try {
        const kept = JSON.parse(await p.storage.get(POCKET_KEY) ?? '{}') as Partial<Habits> | null;
        set({ ...(typeof kept?.buzz === 'boolean' && { buzz: kept.buzz }), ...(typeof kept?.ring === 'boolean' && { ring: kept.ring }) }, false);
      } catch { /* illisible : les réglages de départ */ }
      // le droit a pu être retiré dans les réglages du téléphone : l'interrupteur dit la vérité
      if (habits.ring && !await hands.allowed().catch(() => false)) set({ ring: false });
      if (habits.ring) await hands.hush().catch(() => {});
      p.onPause(() => {
        const { state, settings } = store.get(), said = habits.ring ? message(state, settings.lang, money) : null;
        if (said) void hands.ring(said.at, said.title, said.text, t(settings.lang, 'ring.topic')).catch(() => {});
      });
      p.onResume(() => { if (habits.ring) void hands.hush().catch(() => {}); });
    },
    feel(id) { const force = FORCE[id]; if (force && habits.buzz) hands.buzz(force); },
    setBuzz(on) { set({ buzz: on }); if (on) hands.buzz('medium'); },
    async setRing(on) {
      if (!on) { set({ ring: false }); await hands.hush().catch(() => {}); return true; }
      const ok = await hands.ask().catch(() => false);
      if (ok) set({ ring: true });
      return ok;
    },
    update: () => hands.update(),
  };
}

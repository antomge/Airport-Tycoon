import type { ElementId, EventKind, Flow, GameState, OfflineReport, Qty, TeamId } from '../sim/types.ts';

export interface Settings {
  lang: 'fr' | 'en';
  reducedMotion: boolean;
  /** mode économie : 30 images par seconde */
  eco: boolean;
}
/** 'newer' : la partie a été enregistrée par une version plus récente ; il faut recharger la page */
export type SaveStatus = 'ok' | 'unavailable' | 'other-tab' | 'newer';

export interface View {
  state: GameState;
  flow: Flow;
  /** le goulot à signaler au joueur ; null quand le circuit est équilibré */
  alert: Flow['bottleneck'];
  settings: Settings;
  qty: Qty;
  offline: OfflineReport | null;
  /** petites actions réussies depuis l'ouverture du jeu : quand il augmente, le joueur vient d'en faire une */
  collected: number;
  save: SaveStatus;
}

export interface Store {
  get(): View;
  subscribe(fn: () => void): () => void;
  start(): Promise<void>;
  stop(): Promise<void>;
  buy(id: ElementId): boolean;
  /** recrute un responsable, ou le fait progresser d'un niveau */
  hire(id: TeamId): boolean;
  /** fait la petite action en cours ; null s'il n'y en a pas */
  collect(): { kind: EventKind; cash: number } | null;
  move(): boolean;
  setQty(q: Qty): void;
  closeOffline(): void;
  setSettings(p: Partial<Settings>): void;
  setTutorialStep(n: number): void;
  /** reprend la partie dans cet onglet */
  takeOver(): Promise<void>;
  reset(): Promise<void>;
}

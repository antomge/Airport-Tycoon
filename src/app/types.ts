import type { ElementId, Flow, GameState, OfflineReport, Qty } from '../sim/types.ts';

export interface Settings {
  lang: 'fr' | 'en';
  reducedMotion: boolean;
  /** mode économie : 30 images par seconde */
  eco: boolean;
}
export type SaveStatus = 'ok' | 'unavailable' | 'other-tab';

export interface View {
  state: GameState;
  flow: Flow;
  settings: Settings;
  qty: Qty;
  offline: OfflineReport | null;
  save: SaveStatus;
}

export interface Store {
  get(): View;
  subscribe(fn: () => void): () => void;
  start(): Promise<void>;
  stop(): Promise<void>;
  buy(id: ElementId): boolean;
  move(): boolean;
  setQty(q: Qty): void;
  closeOffline(): void;
  setSettings(p: Partial<Settings>): void;
  setTutorialStep(n: number): void;
  /** reprend la partie dans cet onglet */
  takeOver(): Promise<void>;
  reset(): Promise<void>;
}

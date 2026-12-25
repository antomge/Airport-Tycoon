import type { SaveFile } from './save.ts';
import type { AutoId, AwardId, BoostId, DecorId, ElementId, EventKind, Flow, GameState, OfflineReport, Qty, TeamId } from '../sim/types.ts';

export interface Settings {
  lang: 'fr' | 'en';
  reducedMotion: boolean;
  /** mode économie : 30 images par seconde */
  eco: boolean;
  /** volumes, de 0 (coupé) à 1 */
  music: number;
  sound: number;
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
  /** jour local, pour la récompense du jour */
  today: number;
  /** petites actions réussies depuis l'ouverture du jeu : quand il augmente, le joueur vient d'en faire une */
  collected: number;
  save: SaveStatus;
}

export interface Store {
  get(): View;
  subscribe(fn: () => void): () => void;
  /** la partie telle qu'elle était enregistrée à l'ouverture : les menus arrivent après, et doivent voir ce que le pilote a fait entre-temps */
  opened(): GameState | null;
  start(): Promise<void>;
  stop(): Promise<void>;
  buy(id: ElementId): boolean;
  /** recrute un responsable, ou le fait progresser d'un niveau */
  hire(id: TeamId): boolean;
  /** fait la petite action en cours ; null s'il n'y en a pas */
  collect(): { kind: EventKind; cash: number } | null;
  move(): boolean;
  /** s'envole ; rend le nombre d'Ailes gagnées, ou null si ce n'est pas possible */
  takeOff(): number | null;
  /** les trois suivantes rendent les Miles reçus, ou null s'il n'y avait rien à prendre */
  claimMission(index: number): number | null;
  claimStar(id: AwardId): number | null;
  claimDaily(): number | null;
  /** `cash` : argent reçu tout de suite */
  useBoost(id: BoostId): { cash: number } | null;
  /** une pub commence, ou se termine : ce temps n'est pas une absence */
  hold(on: boolean): void;
  /** les bonus d'une pub regardée : les revenus ×2, et l'absence affichée, dont il rend l'argent ajouté */
  adBoost(): boolean;
  adDouble(): number | null;
  /** achète et porte */
  buyDecor(id: DecorId): boolean;
  wear(id: DecorId): boolean;
  /** allume ou éteint un étage du pilote automatique ; faux s'il n'est pas débloqué */
  setAuto(id: AutoId, on: boolean): boolean;
  setQty(q: Qty): void;
  closeOffline(): void;
  setSettings(p: Partial<Settings>): void;
  setTutorialStep(n: number): void;
  /** reprend la partie dans cet onglet */
  takeOver(): Promise<void>;
  reset(): Promise<void>;
  /** enregistre la partie, et la rend */
  peek(): Promise<SaveFile>;
  /**
   * Remplace la partie de cet appareil par une autre, et crédite l'absence depuis sa dernière date. Les réglages ne bougent pas.
   * Faux, et rien ne change, si le jeu ne tourne pas ici ou si le joueur a rejoué depuis `from`.
   */
  adopt(next: GameState, from?: GameState): Promise<boolean>;
}

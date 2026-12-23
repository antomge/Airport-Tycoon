import type { AirportId, ElementId, Flow, GameState } from '../sim/types.ts';

export interface SceneInput {
  airport: AirportId;
  levels: GameState['levels'];
  flow: Flow;
  /** où poser le repère de goulot */
  alert: ElementId | null;
  reducedMotion: boolean;
  eco: boolean;
}
/** pixels CSS couverts par les menus */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface SceneHandle {
  update(input: SceneInput): void;
  focus(id: ElementId): void;
  setInsets(insets: Insets): void;
  destroy(): void;
}
export interface SceneOptions {
  /** adresse du dossier public, terminée par / */
  base: string;
  onTap(id: ElementId): void;
  /** écrit un montant pour les bulles de la carte, dans la langue du joueur */
  money(n: number): string;
  /** faux quand les images n'arrivent pas malgré plusieurs essais ; vrai quand la carte est revenue */
  onReady?(ok: boolean): void;
  /** moment de la journée au départ, de 0 (matin) à 1 ; la nuit est vers 0,8 */
  hour?: number;
}

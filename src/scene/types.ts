import type { AirportId, ElementId, Flow, GameState } from '../sim/types.ts';

export interface SceneInput {
  airport: AirportId;
  levels: GameState['levels'];
  flow: Flow;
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
}

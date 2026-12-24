import type { AirportId } from '../sim/types.ts';

/** Un son par geste ou par événement. */
export type SoundId =
  | 'tap' | 'switch' | 'no' | 'buy' | 'open' | 'milestone' | 'hire'
  | 'vip' | 'rush' | 'bag' | 'reward' | 'star' | 'boost' | 'decor' | 'move' | 'fly' | 'welcome';
export interface AudioHandle {
  /** ne fait rien avant le premier geste, page cachée ou effets coupés */
  play(id: SoundId): void;
  /** ce que la musique accompagne */
  scene(s: { airport: AirportId; rush: boolean }): void;
  /** de 0 (coupé) à 1 */
  volumes(music: number, sound: number): void;
  /** le joueur vient de toucher l'écran : les navigateurs interdisent tout son avant */
  wake(): void;
  /** page cachée : silence */
  hush(on: boolean): void;
  destroy(): void;
}

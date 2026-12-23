import { perk } from './envol.ts';
import { play } from './events.ts';
import { refill } from './goals.ts';
import type { AutoId, GameState } from './types.ts';

/** Du premier débloqué au dernier. */
export const AUTOS: readonly AutoId[] = ['build', 'grow', 'chores', 'move', 'fly'];
export const autoOpen = (s: GameState, id: AutoId): boolean => perk(s, 'auto') > AUTOS.indexOf(id);
export const autoOn = (s: GameState, id: AutoId): boolean => s.auto[id] && autoOpen(s, id);

/** Allume ou éteint un étage. Null s'il n'est pas encore débloqué. */
export const setAuto = (s: GameState, id: AutoId, on: boolean): GameState | null =>
  (autoOpen(s, id) ? { ...s, auto: { ...s.auto, [id]: on } } : null);

/** PROVISOIRE : tout ce que le pilote peut faire maintenant. */
export const autoStep = (s: GameState): GameState => s;

/** La partie jeu ouvert : le temps passe, le pilote agit, les missions se complètent. */
export const live = (s: GameState, dtSec: number): GameState => refill(autoStep(play(s, dtSec)));

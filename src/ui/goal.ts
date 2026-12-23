import { airportOf, goalProgress } from '../sim/index.ts';
import type { AirportId, GameState } from '../sim/types.ts';

export interface Goal {
  next: AirportId | null;
  /** part des revenus demandés, 0 à 1 */
  progress: number;
  earned: number;
  target: number;
  /** niveau demandé à chaque service */
  level: number;
  servicesReady: number;
  services: number;
  /** les deux conditions sont remplies */
  ready: boolean;
}

/** Le dernier objectif du dernier aéroport est atteint. */
export const isFinished = (s: GameState): boolean => { const { ready, next } = goalOf(s); return ready && !next; };

/** Où en est le joueur vers l'aéroport suivant, ou vers le tout dernier objectif. */
export function goalOf(s: GameState): Goal {
  const air = airportOf(s), services = air.elements.filter((e) => e.family === 'service');
  const servicesReady = services.filter((e) => (s.levels[e.id] ?? 0) >= air.goalServiceLevel).length;
  const progress = goalProgress(s);
  return {
    next: air.next, progress, earned: Math.min(s.earnedHere, air.goal), target: air.goal, level: air.goalServiceLevel,
    servicesReady, services: services.length, ready: progress >= 1 && servicesReady === services.length,
  };
}

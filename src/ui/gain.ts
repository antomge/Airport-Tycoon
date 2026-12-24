/** Ce qui rapporte, ce qui n'y change rien pour l'instant, et quoi améliorer d'abord. */
import type { View } from '../app/types.ts';
import { airportOf, computeFlow, costOf, gainOf, slowestOf } from '../sim/index.ts';
import type { ElementId, GameState } from '../sim/types.ts';

/** en dessous, le gain s'affiche « +0 $/s » : l'achat ne rapporte rien pour l'instant */
export const NOTHING = 0.01;
export const pays = (s: GameState, id: ElementId): boolean => gainOf(s, id, 1) >= NOTHING;

/**
 * Ce qu'il faut améliorer pour gagner plus, au meilleur rapport entre le gain et le prix :
 * un service qui rapporte seul, ou les étapes les plus lentes, toutes ensemble si elles sont à égalité.
 */
export function nextUp({ state, flow }: Pick<View, 'state' | 'flow'>): ElementId[] {
  const slowest: ElementId[] = slowestOf(state, flow);
  let best = slowest, most = 0;
  for (const steps of [slowest, ...airportOf(state).elements.filter((e) => e.family === 'service').map((e) => [e.id])]) {
    const levels = { ...state.levels };
    for (const id of steps) levels[id] = (levels[id] ?? 0) + 1;
    const gain = computeFlow({ ...state, levels }).income - flow.income, worth = gain / steps.reduce((sum, id) => sum + costOf(state, id, 1), 0);
    if (gain >= NOTHING && worth > most) { best = steps; most = worth; }
  }
  return best;
}

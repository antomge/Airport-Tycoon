/** Ce qui rapporte, ce qui n'y change rien pour l'instant, et quoi améliorer d'abord. */
import type { View } from '../app/types.ts';
import { airportOf, computeFlow, costOf, countFor, gainOf, slowestOf } from '../sim/index.ts';
import type { ElementId, Flow, GameState, Qty } from '../sim/types.ts';

/** en dessous, le gain s'affiche « +0 $/s » : l'achat ne rapporte rien pour l'instant */
export const NOTHING = 0.01;
export const pays = (s: GameState, id: ElementId): boolean => gainOf(s, id, 1) >= NOTHING;

/** Une réponse par calcul de débits : chaque fiche la redemande, et rien ne change entre deux achats. */
const known = new WeakMap<Flow, ElementId[]>();

/**
 * Ce qu'il faut améliorer pour gagner plus, au meilleur rapport entre le gain et le prix :
 * un service qui rapporte seul, ou les étapes les plus lentes, toutes ensemble si elles sont à égalité.
 */
export function nextUp({ state, flow }: Pick<View, 'state' | 'flow'>): ElementId[] {
  let steps = known.get(flow);
  if (!steps) known.set(flow, steps = search(state, flow));
  return steps;
}

function search(state: GameState, flow: Flow): ElementId[] {
  const slowest: ElementId[] = slowestOf(state, flow);
  let best = slowest, most = 0;
  for (const steps of [slowest, ...airportOf(state).elements.filter((e) => e.family === 'service').map((e) => [e.id])]) {
    const gain = gainTogether(state, steps, 1), worth = gain / steps.reduce((sum, id) => sum + costOf(state, id, 1), 0);
    if (gain >= NOTHING && worth > most) { best = steps; most = worth; }
  }
  return best;
}

/** Dollars par seconde gagnés en plus une fois toutes ces étapes améliorées. « Max » n'en prend qu'un de chaque : seule, une étape à égalité ne va pas plus loin. */
export function gainTogether(state: GameState, steps: readonly ElementId[], qty: Qty): number {
  const levels = { ...state.levels };
  for (const id of steps) levels[id] = (levels[id] ?? 0) + (qty === 'max' ? 1 : countFor(state, id, qty));
  return computeFlow({ ...state, levels }).income - computeFlow(state).income;
}

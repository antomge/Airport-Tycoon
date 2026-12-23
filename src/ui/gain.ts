/** Ce qui rapporte, ce qui n'y change rien pour l'instant, et quoi améliorer d'abord. */
import type { View } from '../app/types.ts';
import { gainOf, slowestOf } from '../sim/index.ts';
import type { ElementId, GameState } from '../sim/types.ts';

/** en dessous, le gain s'affiche « +0 $/s » : l'achat ne rapporte rien pour l'instant */
export const NOTHING = 0.01;
export const pays = (s: GameState, id: ElementId): boolean => gainOf(s, id, 1) >= NOTHING;

/** Ce qu'il faut améliorer pour gagner plus : l'étape la plus lente, ou toutes celles qui sont à égalité. */
export function nextUp({ state, flow }: Pick<View, 'state' | 'flow'>): ElementId[] {
  const next = flow.bottleneck;
  return !next ? [] : pays(state, next) ? [next] : slowestOf(state, flow);
}

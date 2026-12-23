/** Ce qui rapporte, ce qui n'y change rien pour l'instant, et quoi améliorer d'abord. */
import type { View } from '../app/types.ts';
import { blockerOf, gainOf } from '../sim/index.ts';
import type { ElementId, GameState } from '../sim/types.ts';

/** en dessous, le gain s'affiche « +0 $/s » : l'achat ne rapporte rien pour l'instant */
export const NOTHING = 0.01;
export const pays = (s: GameState, id: ElementId): boolean => gainOf(s, id, 1) >= NOTHING;

/** L'étape la plus lente décide pour toutes les autres. `twin` : une deuxième la vaut exactement, il faut améliorer les deux. */
export function nextUp({ state, flow }: Pick<View, 'state' | 'flow'>): { next: ElementId | null; twin: ElementId | null } {
  const next = flow.bottleneck;
  return { next, twin: next && !pays(state, next) ? blockerOf(state, flow, next) : null };
}

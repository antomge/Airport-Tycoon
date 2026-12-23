import { AIRPORTS } from '../content/airports.ts';
import { ADVISED, NEXT_HOURS, PERKS, SETTLED_HOURS, WING_BONUS, WING_UNIT } from '../content/envol.ts';
import { airportOf, computeFlow } from './economy.ts';
import type { GameState, PerkKind } from './types.ts';

/** Revenus multipliés par ceci, pour toujours. */
export const bonusOf = (wings: number): number => 1 + WING_BONUS * wings;
/** Ailes méritées pour tout l'argent gagné depuis le début : deux petits Envols valent un grand. */
export const wingsFor = (earned: number): number => {
  const wings = Math.sqrt(earned / WING_UNIT);
  // aux arrondis près : 100 fois l'unité donne bien 10 Ailes ; une somme illisible n'en donne aucune
  return wings < Infinity ? Math.floor(wings * (1 + 1e-12)) : 0;
};
/** Ailes que donnerait un Envol maintenant. */
export const wingsAhead = (s: GameState): number => Math.max(0, wingsFor(s.earnedTotal) - s.wings);
/** Argent gagné en tout à partir duquel le bonus serait assez multiplié pour que l'Envol soit conseillé. */
export const earnedToAdvise = (s: GameState): number => Math.ceil((ADVISED * bonusOf(s.wings) - 1) / WING_BONUS) ** 2 * WING_UNIT;
export const takeOffOpen = (s: GameState): boolean => airportOf(s).takeOff;
/**
 * Pourquoi ne pas s'envoler maintenant. `closed` : pas d'ici ; `wings` : trop peu d'Ailes à gagner ; `new` : on vient
 * d'arriver, le plus gros reste à gagner ; `next` : l'aéroport suivant est tout proche. Null : c'est le bon moment.
 */
export function takeOffHold(s: GameState): 'closed' | 'wings' | 'new' | 'next' | null {
  if (!takeOffOpen(s)) return 'closed';
  if (bonusOf(s.wings + wingsAhead(s)) < ADVISED * bonusOf(s.wings)) return 'wings';
  const { id, next, goal } = airportOf(s), hour = computeFlow(s).income * 3600;
  if (id !== Object.values(AIRPORTS).find((a) => a.takeOff)!.id && s.earnedHere - s.cash < SETTLED_HOURS * hour) return 'new';
  return next && goal - s.earnedHere <= NEXT_HOURS * hour ? 'next' : null;
}
/** Vaut-il la peine de repartir maintenant ? */
export const takeOffAdvised = (s: GameState): boolean => takeOffHold(s) === null;

const NONE: Record<PerkKind, number> = { cash: 1, offline: 8, levels: 0, team: 0, auto: 0 };
/** Le meilleur avantage de ce genre déjà débloqué. */
export const perk = (s: GameState, kind: PerkKind): number =>
  PERKS.reduce((best, p) => (p.kind === kind && p.wings <= s.wings ? Math.max(best, p.value) : best), NONE[kind]);

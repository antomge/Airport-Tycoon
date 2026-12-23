import { ADVISED, PERKS, WING_BONUS, WING_UNIT } from '../content/envol.ts';
import { airportOf } from './economy.ts';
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
export const takeOffOpen = (s: GameState): boolean => airportOf(s).takeOff;
/** Vaut-il la peine de repartir maintenant ? */
export const takeOffAdvised = (s: GameState): boolean =>
  takeOffOpen(s) && bonusOf(s.wings + wingsAhead(s)) >= ADVISED * bonusOf(s.wings);

const NONE: Record<PerkKind, number> = { cash: 1, offline: 8, levels: 0, team: 0, auto: 0 };
/** Le meilleur avantage de ce genre déjà débloqué. */
export const perk = (s: GameState, kind: PerkKind): number =>
  PERKS.reduce((best, p) => (p.kind === kind && p.wings <= s.wings ? Math.max(best, p.value) : best), NONE[kind]);

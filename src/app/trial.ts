/** Version d'essai qui commence plus loin dans le jeu, dans une partie à part : `VITE_START=international npm run build`, ou `choix` pour choisir. */
import { AIRPORTS } from '../content/airports.ts';
import { WING_UNIT } from '../content/envol.ts';
import { createState, perk, rankOf, startLevels } from '../sim/index.ts';
import type { AirportId, GameState } from '../sim/types.ts';

/** de quoi s'offrir un boost et une ou deux décorations */
const TRIAL_MILES = 150;
/** Ailes méritées à l'arrivée : à l'international, l'Envol est conseillé tout de suite. */
const TRIAL_EARNED = 20;
/** Ailes déjà gagnées. Au grand hub, le pilote automatique sait faire trois choses ; au mégahub, tout. */
const TRIAL_WINGS: Partial<Record<AirportId, number>> = { hub: 300, megahub: 1e12 };

/** Ce qu'un joueur a en main quand il arrive dans cet aéroport. */
export function arrival(airport: AirportId, now: number): GameState {
  const air = AIRPORTS[airport], before = Object.values(AIRPORTS).slice(0, rankOf(airport) - 1), s = createState(now);
  const wings = TRIAL_WINGS[airport] ?? 0, earned = Math.max(before.reduce((sum, a) => sum + a.goal, 0), air.takeOff ? Math.max(TRIAL_EARNED, wings) ** 2 * WING_UNIT : 0);
  // cinq niveaux d'équipe par grand aéroport traversé, à peu près ce qu'on a en jouant
  const hired = Math.max(5 * before.filter((a) => a.team).length, perk({ ...s, wings }, 'team'));
  return {
    ...s, airport, wings, cash: air.startCash * perk({ ...s, wings }, 'cash'), earnedTotal: earned, earnedRun: earned,
    // la prise en main est faite ; il reste à découvrir les Objectifs et l'Envol
    tutorialStep: 5,
    levels: startLevels(airport, perk({ ...s, wings }, 'levels')),
    team: { services: hired, shops: hired, runway: hired }, miles: air.takeOff ? TRIAL_MILES : 0,
    stats: { ...s.stats, takeoffs: wings ? before.length - 1 : 0, airports: rankOf(airport), service: Math.max(0, ...before.map((a) => a.goalServiceLevel)), team: 3 * hired },
  };
}

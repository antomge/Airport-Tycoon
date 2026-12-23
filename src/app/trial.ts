/** Version d'essai qui commence plus loin dans le jeu, dans une partie à part : `VITE_START=international npm run build`. */
import { AIRPORTS } from '../content/airports.ts';
import { WING_UNIT } from '../content/envol.ts';
import { createState, rankOf } from '../sim/index.ts';
import type { AirportId, GameState } from '../sim/types.ts';

/** de quoi s'offrir un boost et une ou deux décorations */
const TRIAL_MILES = 150;
/** assez pour que l'Envol soit conseillé tout de suite */
const TRIAL_WINGS = 20;

/** Ce qu'un joueur a en main quand il arrive dans cet aéroport. */
export function arrival(airport: AirportId, now: number): GameState {
  const air = AIRPORTS[airport], before = Object.values(AIRPORTS).slice(0, rankOf(airport) - 1), s = createState(now);
  const earned = Math.max(before.reduce((sum, a) => sum + a.goal, 0), air.takeOff ? TRIAL_WINGS ** 2 * WING_UNIT : 0);
  // cinq niveaux d'équipe par grand aéroport traversé, à peu près ce qu'on a en jouant
  const hired = 5 * before.filter((a) => a.team).length;
  return {
    ...s, airport, cash: air.startCash, earnedTotal: earned, earnedRun: earned,
    // la prise en main est faite ; il reste à découvrir les Objectifs et l'Envol
    tutorialStep: 5,
    levels: Object.fromEntries(air.elements.map((e) => [e.id, e.startLevel])),
    team: { services: hired, shops: hired, runway: hired }, miles: air.takeOff ? TRIAL_MILES : 0,
    stats: { ...s.stats, airports: rankOf(airport), service: Math.max(0, ...before.map((a) => a.goalServiceLevel)), team: 3 * hired },
  };
}

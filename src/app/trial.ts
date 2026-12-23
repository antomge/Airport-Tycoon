/** Version d'essai qui commence plus loin dans le jeu, dans une partie à part : `VITE_START=national npm run build`. */
import { AIRPORTS } from '../content/airports.ts';
import { TEAM } from '../content/team.ts';
import { createState } from '../sim/index.ts';
import type { AirportId, GameState } from '../sim/types.ts';

/** Ce qu'un joueur a en main quand il arrive dans cet aéroport. */
export function arrival(airport: AirportId, now: number): GameState {
  const air = AIRPORTS[airport], hired = Object.values(AIRPORTS).some((a) => a.team && a.next === airport) ? 5 : 0;
  return {
    ...createState(now), airport, cash: air.startCash, tutorialStep: 99,
    levels: Object.fromEntries(air.elements.map((e) => [e.id, e.startLevel])),
    team: Object.fromEntries(Object.keys(TEAM).map((id) => [id, hired])) as GameState['team'],
  };
}

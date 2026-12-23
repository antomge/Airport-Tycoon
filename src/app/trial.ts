/** Version d'essai qui commence plus loin dans le jeu, dans une partie à part : `VITE_START=national npm run build`. */
import { AIRPORTS } from '../content/airports.ts';
import { TEAM } from '../content/team.ts';
import { createState } from '../sim/index.ts';
import type { Platform } from '../platform/types.ts';
import type { AirportId, GameState } from '../sim/types.ts';
import { MAIN_KEY, VERSION, write } from './save.ts';

/** Ce qu'un joueur a en main quand il arrive dans cet aéroport. */
export function arrival(airport: AirportId, now: number): GameState {
  const air = AIRPORTS[airport], hired = Object.values(AIRPORTS).some((a) => a.team && a.next === airport) ? 5 : 0;
  return {
    ...createState(now), airport, cash: air.startCash, tutorialStep: 99,
    levels: Object.fromEntries(air.elements.map((e) => [e.id, e.startLevel])),
    team: Object.fromEntries(Object.keys(TEAM).map((id) => [id, hired])) as GameState['team'],
  };
}

/** Prépare la partie d'essai, seulement si elle n'existe pas encore. */
export async function prepare(p: Platform, airport: AirportId): Promise<void> {
  if (await p.storage.get(MAIN_KEY)) return;
  const now = p.now();
  await write(p.storage, { v: VERSION, savedAt: now, state: arrival(airport, now), settings: { lang: p.language(), reducedMotion: p.prefersReducedMotion(), eco: false } });
}

import { AIRPORTS } from '../content/airports.ts';
import { FIRST_EVENT, RUSH_BOOST } from '../content/events.ts';
import { airportOf, computeFlow } from './economy.ts';
import type { AirportId, GameState, OfflineReport } from './types.ts';

export const OFFLINE_CAP_SEC = 28_800;

const startLevels = (id: AirportId): GameState['levels'] =>
  Object.fromEntries(AIRPORTS[id].elements.map((e) => [e.id, e.startLevel]));

export function createState(now: number): GameState {
  return {
    airport: 'aerodrome', cash: AIRPORTS.aerodrome.startCash, levels: startLevels('aerodrome'),
    earnedHere: 0, earnedTotal: 0, pax: 0, flights: 0, playedSec: 0, lastSeen: now, tutorialStep: 0,
    team: { services: 0, shops: 0, runway: 0 }, event: null, nextEvent: FIRST_EVENT, rush: 0, seed: 1 + Math.abs(Math.floor(now)) % 2_147_483_646,
  };
}

/** Avance le revenu, rush compris. Il est constant entre deux achats, donc un grand pas vaut plusieurs petits. */
export function tick(s: GameState, dtSec: number): GameState {
  if (!(dtSec > 0 && dtSec < Infinity)) return s;
  const f = computeFlow(s), rushed = Math.min(dtSec, s.rush), cash = f.income * (dtSec + (RUSH_BOOST - 1) * rushed), min = dtSec / 60;
  return {
    ...s, cash: s.cash + cash, earnedHere: s.earnedHere + cash, earnedTotal: s.earnedTotal + cash,
    pax: s.pax + (f.departures + f.arrivals) * min, flights: s.flights + f.flights * min,
    rush: s.rush - rushed, playedSec: s.playedSec + dtSec, lastSeen: s.lastSeen + dtSec * 1000,
  };
}

/** Crédite l'absence, jusqu'au plafond. Les petites actions n'existent que jeu ouvert : celle en cours ne survit qu'à une courte pause. Une horloge reculée ne rapporte ni ne retire rien. */
export function offline(s: GameState, now: number, capSec = OFFLINE_CAP_SEC): { state: GameState; report: OfflineReport } {
  if (!Number.isFinite(now)) now = s.lastSeen;
  const awaySec = Math.max(0, (now - s.lastSeen) / 1000) || 0, countedSec = Math.min(awaySec, capSec);
  const after = tick(s, countedSec);
  return {
    state: {
      ...after, playedSec: s.playedSec, lastSeen: now,
      event: s.event && awaySec < s.event.left ? { ...s.event, left: s.event.left - awaySec } : null,
    },
    report: { awaySec, countedSec, cash: after.cash - s.cash, pax: after.pax - s.pax, flights: after.flights - s.flights, capped: awaySec > capSec },
  };
}

export const goalProgress = (s: GameState): number => Math.min(1, s.earnedHere / airportOf(s).goal);

export function canMove(s: GameState): boolean {
  const air = airportOf(s);
  return air.next !== null && s.earnedHere >= air.goal
    && air.elements.every((e) => e.family !== 'service' || (s.levels[e.id] ?? 0) >= air.goalServiceLevel);
}

/** Vend l'aéroport et ouvre le suivant, ou null si l'objectif n'est pas atteint. */
export function move(s: GameState): GameState | null {
  const air = airportOf(s);
  if (!air.next || !canMove(s)) return null;
  const next = AIRPORTS[air.next];
  return { ...s, airport: next.id, cash: next.startCash + air.saleShare * s.cash, levels: startLevels(next.id), earnedHere: 0, event: null };
}

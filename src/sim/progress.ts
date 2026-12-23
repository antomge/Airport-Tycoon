import { AIRPORTS } from '../content/airports.ts';
import { airportOf, computeFlow } from './economy.ts';
import type { AirportId, GameState, OfflineReport } from './types.ts';

export const OFFLINE_CAP_SEC = 28_800;

const startLevels = (id: AirportId): GameState['levels'] =>
  Object.fromEntries(AIRPORTS[id].elements.map((e) => [e.id, e.startLevel]));

export function createState(now: number): GameState {
  return {
    airport: 'aerodrome', cash: AIRPORTS.aerodrome.startCash, levels: startLevels('aerodrome'),
    earnedHere: 0, earnedTotal: 0, pax: 0, flights: 0, playedSec: 0, lastSeen: now, tutorialStep: 0,
  };
}

/** Avance le jeu. Le revenu est constant entre deux achats, donc un grand pas vaut plusieurs petits. */
export function tick(s: GameState, dtSec: number): GameState {
  if (!(dtSec > 0 && dtSec < Infinity)) return s;
  const f = computeFlow(s), cash = f.income * dtSec, min = dtSec / 60;
  return {
    ...s, cash: s.cash + cash, earnedHere: s.earnedHere + cash, earnedTotal: s.earnedTotal + cash,
    pax: s.pax + (f.departures + f.arrivals) * min, flights: s.flights + f.flights * min,
    playedSec: s.playedSec + dtSec, lastSeen: s.lastSeen + dtSec * 1000,
  };
}

/** Crédite l'absence, jusqu'au plafond. Une horloge reculée ne rapporte ni ne retire rien. */
export function offline(s: GameState, now: number, capSec = OFFLINE_CAP_SEC): { state: GameState; report: OfflineReport } {
  if (!Number.isFinite(now)) now = s.lastSeen;
  const awaySec = Math.max(0, (now - s.lastSeen) / 1000) || 0, countedSec = Math.min(awaySec, capSec);
  const after = tick(s, countedSec);
  return {
    state: { ...after, playedSec: s.playedSec, lastSeen: now },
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
  return { ...s, airport: next.id, cash: next.startCash + air.saleShare * s.cash, levels: startLevels(next.id), earnedHere: 0 };
}

import { AIRPORTS } from '../content/airports.ts';
import { FIRST_EVENT, RUSH_BOOST } from '../content/events.ts';
import { AD_AWAY_SEC, BOOST_FACTOR } from '../content/market.ts';
import { pilot, working } from './auto.ts';
import { airportOf, computeFlow } from './economy.ts';
import { perk, takeOffOpen, wingsAhead } from './envol.ts';
import { missionOf } from './goals.ts';
import type { AirportId, GameState, OfflineReport } from './types.ts';

/** Absence payée au maximum, en secondes. */
export const offlineCap = (s: GameState): number => perk(s, 'offline') * 3600;

/**
 * `least` : niveau de départ offert aux services et aux avions déjà là. Aux services seuls, chaque arrivée
 * commencerait par une alerte : trop peu d'avions pour eux.
 */
export const startLevels = (id: AirportId, least = 0): GameState['levels'] =>
  Object.fromEntries(AIRPORTS[id].elements.map((e) => [e.id, e.family !== 'shop' && e.startLevel > 0 ? Math.max(e.startLevel, least) : e.startLevel]));
/** place d'un aéroport dans l'ordre du jeu, à partir de 1 */
export const rankOf = (id: AirportId): number => Object.keys(AIRPORTS).indexOf(id) + 1;

export function createState(now: number): GameState {
  return {
    born: Math.max(0, now), acts: 0, lastAct: 0, airport: 'aerodrome', cash: AIRPORTS.aerodrome.startCash, levels: startLevels('aerodrome'),
    earnedHere: 0, earnedTotal: 0, pax: 0, flights: 0, playedSec: 0, lastSeen: now, tutorialStep: 0,
    team: { services: 0, shops: 0, runway: 0 }, event: null, nextEvent: FIRST_EVENT, rush: 0, seed: 1 + Math.abs(Math.floor(now)) % 2_147_483_646,
    wings: 0, miles: 0, boost: 0, earnedRun: 0, missions: [], daily: { day: 0, count: 0 }, ads: { day: 0, count: 0 }, decor: { owned: [], livery: 'house', style: 'original' },
    auto: { build: false, grow: false, chores: false, move: false, fly: false },
    stats: { bought: 0, milestones: 0, vip: 0, rush: 0, bag: 0, takeoffs: 0, airports: 1, service: 0, shops: 0, team: 0 },
    stars: { pax: 0, flights: 0, earned: 0, airports: 0, vip: 0, bag: 0, rush: 0, service: 0, shops: 0, team: 0, takeoffs: 0 },
  };
}

/** Revenus multipliés par ceci en ce moment : rush et boost se cumulent. */
export const timedBoost = (s: GameState): number => (s.rush > 0 ? RUSH_BOOST : 1) * (s.boost > 0 ? BOOST_FACTOR : 1);

/** Secondes avant d'avoir gagné `cash` : le rush et le boost peuvent finir en route. */
export function secondsToEarn(s: GameState, cash: number): number {
  if (!(cash > 0)) return 0;
  const { income } = computeFlow(s);
  let at = 0;
  for (const until of [Math.min(s.rush, s.boost), Math.max(s.rush, s.boost)]) {
    const rate = income * (s.rush > at ? RUSH_BOOST : 1) * (s.boost > at ? BOOST_FACTOR : 1), most = rate * (until - at);
    if (!(until > at)) continue;
    if (cash <= most) return at + cash / rate;
    cash -= most;
    at = until;
  }
  return at + cash / income;
}

/** Avance le revenu, rush et boost compris. Il est constant entre deux achats, donc un grand pas vaut plusieurs petits. */
export function tick(s: GameState, dtSec: number): GameState {
  if (!(dtSec > 0 && dtSec < Infinity)) return s;
  const f = computeFlow(s), rushed = Math.min(dtSec, s.rush), boosted = Math.min(dtSec, s.boost), min = dtSec / 60;
  // secondes comptées une fois, plus celles du rush, plus celles du boost, plus celles où les deux se multiplient
  const cash = f.income * (dtSec + (RUSH_BOOST - 1) * rushed + (BOOST_FACTOR - 1) * boosted + (RUSH_BOOST - 1) * (BOOST_FACTOR - 1) * Math.min(rushed, boosted));
  return {
    ...s, cash: s.cash + cash, earnedHere: s.earnedHere + cash, earnedTotal: s.earnedTotal + cash, earnedRun: s.earnedRun + cash,
    pax: s.pax + (f.departures + f.arrivals) * min, flights: s.flights + f.flights * min,
    rush: s.rush - rushed, boost: s.boost - boosted, playedSec: s.playedSec + dtSec, lastSeen: s.lastSeen + dtSec * 1000,
  };
}

const alone = (s: GameState, sec: number) => { const state = tick(s, sec); return { state, cash: state.cash - s.cash, moves: 0 }; };

/** Crédite l'absence, jusqu'au plafond. Les petites actions n'existent que jeu ouvert : celle en cours ne survit qu'à une courte pause, sauf le VIP, qui s'achète en Miles et attend donc le joueur. Une horloge reculée ne rapporte ni ne retire rien. Le pilote automatique, lui, continue tant que l'absence est payée. */
export function offline(s: GameState, now: number, capSec = offlineCap(s)): { state: GameState; report: OfflineReport } {
  if (!Number.isFinite(now)) now = s.lastSeen;
  const awaySec = Math.max(0, (now - s.lastSeen) / 1000) || 0, countedSec = Math.min(awaySec, capSec);
  const { state: after, cash, moves } = working(s) ? pilot(s, countedSec, false) : alone(s, countedSec);
  return {
    state: {
      ...after, playedSec: s.playedSec, lastSeen: now,
      event: s.event?.kind === 'vip' ? s.event : s.event && awaySec < s.event.left ? { ...s.event, left: s.event.left - awaySec } : null,
    },
    report: { awaySec, countedSec, cash, pax: after.pax - s.pax, flights: after.flights - s.flights, capped: awaySec > capSec,
      bought: after.stats.bought - s.stats.bought, moves, wings: after.wings - s.wings, miles: after.miles - s.miles,
      double: countedSec >= AD_AWAY_SEC ? Math.min(cash, after.earnedHere) : 0 },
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
  return {
    ...s, airport: next.id, cash: next.startCash * perk(s, 'cash') + air.saleShare * s.cash, levels: startLevels(next.id, perk(s, 'levels')),
    earnedHere: 0, event: null, stats: { ...s.stats, airports: Math.max(s.stats.airports, rankOf(next.id)) },
  };
}

/** L'Envol : tout repart de l'aérodrome, avec les Ailes méritées. Null s'il n'est pas ouvert ou s'il ne rapporterait aucune Aile. */
export function takeOff(s: GameState): GameState | null {
  const gain = wingsAhead(s);
  if (!takeOffOpen(s) || gain < 1) return null;
  const { cash, airport, earnedHere, event, nextEvent, rush, earnedRun } = createState(s.lastSeen), up = { ...s, wings: s.wings + gain }, helper = perk(up, 'team');
  // Argent et passagers se comptaient à l'échelle de l'international : ces missions seraient sans fin ici.
  // D'autres les remplacent, et elles sont payées, finies ou non : le joueur n'y est pour rien.
  const stuck = s.missions.filter((m) => m.kind === 'earn' || (m.kind === 'pax' && !missionOf(s, m).ready));
  const owed = stuck.reduce((sum, m) => sum + m.miles, 0);
  return {
    ...up, airport, earnedHere, event, nextEvent, rush, earnedRun, cash: cash * perk(up, 'cash'),
    levels: startLevels(airport, perk(up, 'levels')), team: { services: helper, shops: helper, runway: helper },
    miles: s.miles + owed, missions: s.missions.filter((m) => !stuck.includes(m)), stats: { ...s.stats, takeoffs: s.stats.takeoffs + 1 },
  };
}

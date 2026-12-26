import { AUTO_SEC } from '../content/envol.ts';
import { EVENTS } from '../content/events.ts';
import { AWARDS, MISSIONS } from '../content/goals.ts';
import { TEAM } from '../content/team.ts';
import { bestDeal, RICH } from './deals.ts';
import type { Deal } from './deals.ts';
import { airportOf, buyAll, computeFlow, costOf, elementOf, payable } from './economy.ts';
import { earnedToAdvise, perk, takeOffHold } from './envol.ts';
import { collect, play } from './events.ts';
import { claimMission, claimStar, countOf, missionOf, refill } from './goals.ts';
import { canMove, move, takeOff, tick, timedBoost } from './progress.ts';
import { hire } from './team.ts';
import type { AutoId, CountId, ElementId, GameState, TeamId } from './types.ts';

/** Du premier débloqué au dernier. */
export const AUTOS: readonly AutoId[] = ['build', 'grow', 'chores', 'move', 'fly'];
export const autoOpen = (s: GameState, id: AutoId): boolean => perk(s, 'auto') > AUTOS.indexOf(id);
export const autoOn = (s: GameState, id: AutoId): boolean => s.auto[id] && autoOpen(s, id);

/** Les étages qui travaillent. Retenu tant que ni les Ailes ni les interrupteurs ne changent. */
let last: { auto: GameState['auto']; wings: number; on: Record<AutoId, boolean> } | null = null;
function stages(s: GameState): Record<AutoId, boolean> {
  if (last?.auto !== s.auto || last.wings !== s.wings) {
    last = { auto: s.auto, wings: s.wings, on: Object.fromEntries(AUTOS.map((id) => [id, autoOn(s, id)])) as Record<AutoId, boolean> };
  }
  return last.on;
}

/** Allume ou éteint un étage. Null s'il n'est pas encore débloqué. */
export const setAuto = (s: GameState, id: AutoId, on: boolean): GameState | null =>
  (autoOpen(s, id) ? { ...s, auto: { ...s.auto, [id]: on } } : null);

const isTeam = (id: ElementId | TeamId): id is TeamId => Object.hasOwn(TEAM, id);

/**
 * L'achat à attendre ne dépend que de ce qui est construit : on le garde tant que rien ne change.
 * Un simple raccourci de calcul : la même partie donne toujours le même achat, avec ou sans lui.
 */
let kept: { levels: GameState['levels']; team: GameState['team']; air: object; build: boolean; grow: boolean; deal: Deal | null } | null = null;
function wanted(s: GameState, build: boolean, grow: boolean): Deal | null {
  const { levels, team } = s, air = airportOf(s);
  if (kept?.levels !== levels || kept.team !== team || kept.air !== air || kept.build !== build || kept.grow !== grow) {
    kept = { levels, team, air, build, grow, deal: bestDeal(s, build, grow) };
  }
  return kept.deal;
}

/** Les niveaux de service qui manquent pour déménager, une fois l'objectif de revenus atteint ou presque : le moins cher d'abord. */
function owed(s: GameState): Deal | null {
  const air = airportOf(s), short = air.goal - s.earnedHere;
  if (!air.next || short > air.goal / 2) return null;
  let first: ElementId | null = null, least = Infinity, total = 0;
  for (const e of air.elements) {
    const lacks = e.family === 'service' ? air.goalServiceLevel - (s.levels[e.id] ?? 0) : 0;
    if (lacks <= 0) continue;
    const cost = costOf(s, e.id, 1);
    if (cost < least) { least = cost; first = e.id; }
    total += costOf(s, e.id, lacks);
  }
  if (!first || total < short) return null;
  const level = s.levels[first] ?? 0, count = least <= s.cash ? Math.min(air.goalServiceLevel - level, payable(s, elementOf(s, first), level)) : 1;
  return { buys: [[first, count]], cost: costOf(s, first, count) };
}

/** Ce que le pilote veut acheter, qu'il puisse déjà le payer ou non. */
function target(s: GameState): Deal | null {
  const { build, grow } = stages(s);
  return build || grow ? (build ? owed(s) : null) ?? wanted(s, build, grow) : null;
}

/** Ce que le pilote attend de pouvoir payer : le joueur qui le voit immobile doit savoir pourquoi. Null s'il n'attend rien. */
export function savingFor(s: GameState): Deal | null {
  const deal = target(s);
  return deal && deal.cost > s.cash ? deal : null;
}

function purchase(s: GameState): GameState {
  let deal = target(s);
  if (!deal || !(deal.cost <= s.cash)) return s;
  // la caisse déborde : autant acheter gros
  if (deal === kept?.deal && deal.cost < s.cash * RICH) deal = bestDeal(s, stages(s).build, stages(s).grow, s.cash) ?? deal;
  const [id] = deal.buys[0]!;
  return (isTeam(id) ? hire(s, id) : buyAll(s, deal.buys as [ElementId, number][])) ?? s;
}

/** Une mission finie ou une étoile méritée attend-elle ? */
const due = (s: GameState): boolean =>
  s.missions.some((m) => missionOf(s, m).ready) || Object.values(AWARDS).some(({ id, count, steps }) => countOf(s, count) >= (steps[s.stars[id]] ?? Infinity));
function claimAll(s: GameState): GameState {
  for (const i of s.missions.keys()) s = claimMission(s, i)?.state ?? s;
  for (const { id } of Object.values(AWARDS)) for (let done; (done = claimStar(s, id));) s = done.state;
  return s;
}

/**
 * S'envolerait-il maintenant, une fois l'étage « Envol » allumé ? Un déménagement tout proche passe avant,
 * si le pilote sait le mener au bout : « Déménagement » et « Services et avions » allumés.
 */
export function readyToFly(s: GameState): boolean {
  const { move, build } = stages(s), hold = takeOffHold(s);
  return hold === null || (hold === 'next' && !(move && build));
}
const flies = (s: GameState): boolean => stages(s).fly && readyToFly(s);

/** Un seul achat, et tout ce qui n'en est pas un. Rend la même partie s'il n'y a rien à faire. */
function act(s: GameState): GameState {
  if (stages(s).chores && due(s)) s = claimAll(s);
  s = (stages(s).move ? move(s) : null) ?? (flies(s) ? takeOff(s) : null) ?? purchase(s);
  return refill(s);
}

/** Tout ce que le pilote peut faire maintenant, petite action comprise. */
export function autoStep(s: GameState): GameState {
  if (stages(s).chores) s = collect(s)?.state ?? s;
  for (let before; before !== s;) { before = s; s = act(s); }
  return s;
}

/** Secondes avant le prochain battement : un multiple d'AUTO_SEC à l'horloge du joueur. Aux arrondis près : pile dessus, c'est le suivant. */
const nextBeat = (s: GameState): number => { const at = s.lastSeen / 1000; return (Math.floor(at / AUTO_SEC + 1e-6) + 1) * AUTO_SEC - at; };

/** Le pilote laisse d'abord au joueur la moitié du temps pour faire la petite action lui-même. */
const patience = (s: GameState): number => (s.event ? EVENTS[s.event.kind].stays / 2 : 0);

/**
 * Secondes avant qu'une mission ou une étoile soit méritée sans que le pilote y touche : seuls l'argent, les passagers et les vols
 * montent tout seuls, en ligne droite. Les autres compteurs ne bougent qu'avec un geste, et chaque geste est suivi d'un regard.
 */
function ripe(s: GameState, income: number): number {
  const flow = computeFlow(s), rates: Partial<Record<CountId, number>> = { earnedRun: income, earnedTotal: income, pax: (flow.departures + flow.arrivals) / 60, flights: flow.flights / 60 };
  let sec = Infinity;
  const wait = (count: CountId, goal: number) => { const rate = rates[count]; if (rate) sec = Math.min(sec, (goal - countOf(s, count)) / rate); };
  for (const m of s.missions) wait(MISSIONS[m.kind].count, m.from + m.target);
  for (const { id, count, steps } of Object.values(AWARDS)) wait(count, steps[s.stars[id]] ?? Infinity);
  return sec;
}

/** Secondes pendant lesquelles le pilote n'aura rien à faire. Nul s'il a déjà un geste à faire : un étage qu'on vient d'allumer agit aussitôt. */
function quiet(s: GameState, open: boolean): number {
  const { chores, move, fly } = stages(s), waits = open && chores && s.event ? s.event.left - patience(s) : Infinity;
  if (waits <= 0 || (chores && due(s)) || (move && canMove(s)) || flies(s)) return 0;
  const income = computeFlow(s).income * timedBoost(s), deal = target(s), goal = airportOf(s).goal - s.earnedHere, ahead = earnedToAdvise(s) - s.earnedTotal;
  let sec = waits;
  if (deal) sec = Math.min(sec, (deal.cost - s.cash) / income);
  if (move && goal > 0) sec = Math.min(sec, goal / income);
  if (fly && ahead > 0) sec = Math.min(sec, ahead / income);
  if (chores) sec = Math.min(sec, ripe(s, income));
  if (open) sec = Math.min(sec, s.event ? s.event.left : s.nextEvent);
  // un revenu nul ou illisible : on regarde à chaque battement
  return Number.isNaN(sec) ? 0 : sec;
}

/**
 * Le temps passe et le pilote travaille. Il agit à heures fixes, toutes les AUTO_SEC secondes : dix petits pas ou un grand,
 * ses gestes tombent aux mêmes moments. `open` : jeu ouvert, avec les petites actions. `cash` : tout l'argent gagné.
 */
export function pilot(s: GameState, sec: number, open: boolean): { state: GameState; cash: number; moves: number } {
  let cash = 0, moves = 0;
  const pass = (dt: number) => { const before = s.cash; s = open ? play(s, dt) : tick(s, dt); cash += s.cash - before; };
  for (let rest = sec; ;) {
    // la plupart des appels s'arrêtent ici : aucun geste ne tombe pendant ce pas
    const first = nextBeat(s);
    if (!(first <= rest + 1e-6 && rest < Infinity)) { pass(rest); break; }
    const wait = first + AUTO_SEC * Math.max(0, Math.ceil((quiet(s, open) - first) / AUTO_SEC - 1e-9));
    if (wait > rest + 1e-6) { pass(rest); break; }
    pass(Math.min(wait, rest));
    rest -= wait;
    const { airport, stats, event } = s;
    if (open && event && event.left <= patience(s) && stages(s).chores) s = collect(s)?.state ?? s;
    s = act(s);
    if (s.airport !== airport && s.stats.takeoffs === stats.takeoffs) moves++;
  }
  return { state: s, cash, moves };
}
export const working = (s: GameState): boolean => Object.values(stages(s)).includes(true);

/** La partie jeu ouvert : le temps passe, le pilote agit, les missions se complètent. */
export const live = (s: GameState, dtSec: number): GameState => refill(working(s) ? pilot(s, dtSec, true).state : play(s, dtSec));

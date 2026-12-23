import { TEAM } from '../content/team.ts';
import { AUTOS, autoOn, live, setAuto } from './auto.ts';
import { novelty } from './deals.ts';
import { airportOf, buy, computeFlow, costOf, countFor, incomeOf, nextMilestone } from './economy.ts';
import { takeOffAdvised } from './envol.ts';
import { collect, play } from './events.ts';
import { createState, move, offline, takeOff } from './progress.ts';
import { hire, teamCost, teamGain, teamOpen } from './team.ts';
import type { AirportId, ElementId, GameState, TeamId } from './types.ts';

export type BuyId = ElementId | TeamId;
export interface BotOptions {
  /** objectif à remplir pour atteindre cet aéroport, ou nombre de jours à jouer quoi qu'il arrive */
  until: Exclude<AirportId, 'aerodrome'> | number;
  /** secondes entre deux décisions : le robot n'agit jamais plus vite */
  decisionSec: number;
  /** partie à reprendre ; sinon, une nouvelle */
  from?: GameState;
  /** joueur distrait : achète toujours la chose la moins chère */
  careless?: boolean;
  /** achète par ×10 quand il a de l'avance, au lieu de monter un par un ; toujours vrai pour un joueur par visites */
  bulk?: boolean;
  /** achète toujours en « Max » */
  max?: boolean;
  /** fait toutes les petites actions ; sinon il les laisse passer */
  events?: boolean;
  /** joueur par visites : ouvre le jeu à ces heures de chaque jour, pendant `lastSec`. Sans cela, il ne le quitte jamais. */
  visits?: { hours: number[]; lastSec: number };
  /** s'envole dès que c'est conseillé */
  envol?: boolean;
  /** allume chaque étage du pilote automatique dès qu'il s'ouvre ; ne fait plus à la main que ce que le pilote ne sait pas encore faire */
  auto?: boolean;
  /** ce que le joueur fait d'autre avant chaque décision : missions, Miles */
  habits?: (s: GameState) => GameState;
  /** appelé après chaque achat, déménagement ou Envol (id nul), pour observer la partie */
  onStep?: (after: GameState, id: BuyId | null, count: number) => void;
}
export interface BotResult {
  firstBuySec: number;
  /** temps de calendrier, absences comprises ; Infinity si l'objectif n'est jamais atteint */
  reachedSec: number;
  purchases: number;
  /** plus long moment de jeu entre deux achats du robot, donc au moins aussi long que sans achat possible */
  longestWaitSec: number;
}

interface Target { id: BuyId; count: number }

/** Au-delà, l'équilibrage est cassé : le robot abandonne au lieu de tourner sans fin. */
const GIVE_UP_SEC = 40 * 86_400;
/** Nombre de niveaux qu'un joueur enchaîne pour débloquer le goulot. */
const PLAN_STEPS = 12;
/** Avec un pilote qui achète tout, secondes entre deux coups d'œil. */
const GLANCE_SEC = 60;
/** Avec `bulk`, un geste vaut au moins cette part de la caisse. */
const RICH = 0.02;
const LAST: Record<string, AirportId> = { regional: 'aerodrome', national: 'regional', international: 'national', hub: 'international', megahub: 'hub' };

export const isTeam = (id: BuyId): id is TeamId => Object.hasOwn(TEAM, id);
const priceOf = (s: GameState, { id, count }: Target) => (isTeam(id) ? teamCost(s, id) : costOf(s, id, count));
const levelOf = (s: GameState, id: ElementId) => s.levels[id] ?? 0;
const withLevels = (s: GameState, id: ElementId, count: number): GameState =>
  ({ ...s, levels: { ...s.levels, [id]: levelOf(s, id) + count } });

const missing = (s: GameState): Target[] => {
  const air = airportOf(s);
  return air.elements.filter((e) => e.family === 'service' && levelOf(s, e.id) < air.goalServiceLevel)
    .map((e) => ({ id: e.id, count: air.goalServiceLevel - levelOf(s, e.id) }));
};
const goalReached = (s: GameState) => s.earnedHere >= airportOf(s).goal && missing(s).length === 0;

const one = (id: BuyId): Target => ({ id, count: 1 });
const allOf = (s: GameState): Target[] =>
  [...airportOf(s).elements.map((e) => one(e.id)), ...(teamOpen(s) ? Object.values(TEAM).map((t) => one(t.id)) : [])];
const cheapest = (s: GameState, among: Target[]): Target =>
  among.reduce((a, b) => (priceOf(s, one(b.id)) < priceOf(s, one(a.id)) ? b : a));

/**
 * L'achat remboursé le plus tôt : attente avant de pouvoir payer, puis prix ÷ gain. Avec `bulk`, un achat coûte aussi
 * un geste : quand la caisse déborde, au retour d'une absence, un joueur vise les gros achats.
 */
function bestTarget(s: GameState, income: number, decisionSec: number, bulk: boolean): Target {
  const fresh = novelty(s, true, true, income);
  if (fresh) return one(fresh.id);
  const all = allOf(s), click = bulk ? Math.max(income * decisionSec, s.cash * RICH) : 0;
  let best = cheapest(s, all), bestSec = Infinity;
  const consider = (target: Target, cost: number, gain: number, clicks = 1) => {
    if (gain <= 0) return;
    const sec = Math.max(0, cost - s.cash) / income + (cost + clicks * click) / gain;
    if (sec < bestSec) { best = target; bestSec = sec; }
  };
  for (const target of all) {
    const { id } = target;
    if (isTeam(id)) { consider(target, teamCost(s, id), teamGain(s, id)); continue; }
    const level = levelOf(s, id), gain = (count: number) => incomeOf(s, withLevels(s, id, count).levels) - income;
    if (level > 0) for (const count of new Set([1, bulk ? 10 : 1, nextMilestone(level) - level])) consider({ id, count }, costOf(s, id, count), gain(count));
    // une nouveauté s'achète pour ce qu'elle va devenir, pas pour son premier niveau
    else for (const [count, clicks] of [[1, 1], [10, 2]] as const) consider(target, costOf(s, id, count), gain(count), clicks);
  }
  // Achat groupé : améliorer le goulot, puis celui qui le remplace, et ainsi de suite.
  for (const step of bulk ? [1, 10] : [1]) {
    const levels = new Map<ElementId, number>();
    let plan = s, flow = computeFlow(s), cost = 0;
    for (let i = 0; i < PLAN_STEPS; i++) {
      const id = flow.bottleneck;
      if (!id) break;
      cost += costOf(plan, id, step);
      plan = withLevels(plan, id, step);
      flow = computeFlow(plan);
      levels.set(id, (levels.get(id) ?? 0) + step);
      const [first] = levels;
      consider({ id: first![0], count: first![1] }, cost, flow.income - income, levels.size);
    }
  }
  return best;
}

/** Combien de niveaux d'un coup : ce qui était prévu, si l'argent suffit. */
function quantity(s: GameState, id: ElementId, count: number): number {
  while (count > 1 && costOf(s, id, count) > s.cash) count--;
  return count;
}

/**
 * Joue une partie complète comme un humain raisonnable. Entre deux achats le revenu ne change qu'avec les
 * petites actions : le robot saute directement au prochain moment utile au lieu de simuler chaque seconde.
 */
export function playBot(o: BotOptions): BotResult {
  let s = o.from ?? createState(0), firstBuySec = Infinity, purchases = 0, lastBuySec = s.playedSec, longestWaitSec = 0, visit = 0, seen = s;
  const now = () => s.lastSeen / 1000;
  const openAt = (n: number) => {
    const { hours } = o.visits!, day = Math.floor(n / hours.length);
    return (day * 24 + hours[n % hours.length]! - hours[0]!) * 3600;
  };
  while (o.visits && openAt(visit) + o.visits.lastSec <= now()) visit++;
  /** Attend au plus `sec`, et s'arrête plus tôt s'il se passe quelque chose. */
  const wait = (sec: number) => {
    const change = s.event ? s.event.left : s.nextEvent, closing = o.visits ? openAt(visit) + o.visits.lastSec - now() : Infinity;
    const dt = Math.max(1, Math.ceil(Math.min(sec, change) / o.decisionSec - 1e-9)) * o.decisionSec;
    s = o.auto ? live(s, Math.min(dt, closing)) : play(s, Math.min(dt, closing));
    if (o.events) s = collect(s)?.state ?? s;
    if (dt >= closing) s = offline(s, openAt(++visit) * 1000).state;
  };
  const noteWait = () => { longestWaitSec = Math.max(longestWaitSec, s.playedSec - lastBuySec); lastBuySec = s.playedSec; };

  const endSec = typeof o.until === 'number' ? o.until * 86_400 : GIVE_UP_SEC;
  while (now() < endSec) {
    if (o.auto) {
      for (const id of AUTOS) if (!s.auto[id]) s = setAuto(s, id, true) ?? s;
      // le pilote a déménagé ou s'est envolé tout seul depuis le dernier coup d'œil
      if (s.airport !== seen.airport || s.stats.takeoffs !== seen.stats.takeoffs) o.onStep?.(s, null, 0);
      seen = s;
    }
    s = o.habits?.(s) ?? s;
    if (s.airport === LAST[o.until] && goalReached(s)) {
      noteWait();
      return { firstBuySec, reachedSec: now(), purchases, longestWaitSec };
    }
    const next = o.envol && takeOffAdvised(s) ? takeOff(s) : move(s);
    if (next) {
      noteWait();
      s = seen = next;
      o.onStep?.(s, null, 0);
    }
    const income = computeFlow(s).income;
    if (!(income > 0)) break;
    if (o.auto && autoOn(s, 'build') && autoOn(s, 'grow')) { wait(GLANCE_SEC); continue; }
    const toGoal = airportOf(s).goal - s.earnedHere, needed = missing(s);
    const target = toGoal <= 0 && needed.length ? cheapest(s, needed) : o.careless ? cheapest(s, allOf(s)) : bestTarget(s, income, o.decisionSec, o.bulk ?? !!o.visits);
    const waitSec = Math.max(0, priceOf(s, one(target.id)) - s.cash) / income;
    if (toGoal > 0 && !needed.length && toGoal / income < waitSec) { wait(toGoal / income); continue; }
    wait(waitSec);
    const { id } = target, count = isTeam(id) ? 1 : o.max ? countFor(s, id, 'max') : quantity(s, id, target.count);
    const after = isTeam(id) ? hire(s, id) : buy(s, id, count);
    if (!after) continue;
    s = after;
    purchases++;
    firstBuySec = Math.min(firstBuySec, s.playedSec);
    noteWait();
    o.onStep?.(s, id, count);
  }
  return { firstBuySec, reachedSec: Infinity, purchases, longestWaitSec: Infinity };
}

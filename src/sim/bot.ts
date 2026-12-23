import { airportOf, buy, computeFlow, costOf, gainOf, nextMilestone } from './economy.ts';
import { canMove, createState, move, tick } from './progress.ts';
import type { ElementId, GameState } from './types.ts';

export interface BotOptions {
  until: 'regional' | 'national';
  /** secondes entre deux décisions : le robot n'agit jamais plus vite */
  decisionSec: number;
  /** joueur distrait : achète toujours la chose la moins chère */
  careless?: boolean;
  /** appelé après chaque achat ou déménagement (id nul), pour observer la partie */
  onStep?: (after: GameState, id: ElementId | null, count: number) => void;
}
export interface BotResult {
  firstBuySec: number;
  /** temps de jeu cumulé ; Infinity si l'objectif n'est jamais atteint */
  reachedSec: number;
  purchases: number;
  /** plus long moment entre deux achats du robot, donc au moins aussi long que sans achat possible */
  longestWaitSec: number;
}

interface Target { id: ElementId; count: number }

/** Au-delà, l'équilibrage est cassé : le robot abandonne au lieu de tourner sans fin. */
const GIVE_UP_SEC = 48 * 3600;
/** Nombre de niveaux qu'un joueur enchaîne pour débloquer le goulot. */
const PLAN_STEPS = 12;

const levelOf = (s: GameState, id: ElementId) => s.levels[id] ?? 0;
const withLevels = (s: GameState, id: ElementId, count: number): GameState =>
  ({ ...s, levels: { ...s.levels, [id]: levelOf(s, id) + count } });

const missing = (s: GameState): Target[] => {
  const air = airportOf(s);
  return air.elements.filter((e) => e.family === 'service' && levelOf(s, e.id) < air.goalServiceLevel)
    .map((e) => ({ id: e.id, count: air.goalServiceLevel - levelOf(s, e.id) }));
};
const goalReached = (s: GameState) => s.earnedHere >= airportOf(s).goal && missing(s).length === 0;

const cheapest = (s: GameState, among: Target[]): Target =>
  among.reduce((a, b) => (costOf(s, b.id, 1) < costOf(s, a.id, 1) ? b : a));

/** L'achat remboursé le plus tôt : attente avant de pouvoir payer, puis prix ÷ gain. */
function bestTarget(s: GameState, income: number): Target {
  const all = airportOf(s).elements.map((e) => ({ id: e.id, count: 1 }));
  let best = cheapest(s, all), bestSec = Infinity;
  const consider = (target: Target, cost: number, gain: number) => {
    if (gain <= 0) return;
    const sec = Math.max(0, cost - s.cash) / income + cost / gain;
    if (sec < bestSec) { best = target; bestSec = sec; }
  };
  for (const { id } of all) {
    const level = levelOf(s, id);
    for (const count of level > 0 ? [1, nextMilestone(level) - level] : [1]) consider({ id, count }, costOf(s, id, count), gainOf(s, id, count));
  }
  // Achat groupé : améliorer le goulot, puis celui qui le remplace, et ainsi de suite.
  let plan = s, cost = 0, first: Target | null = null;
  for (let i = 0; i < PLAN_STEPS; i++) {
    const id = computeFlow(plan).bottleneck;
    if (!id) break;
    cost += costOf(plan, id, 1);
    plan = withLevels(plan, id, 1);
    if (!first) first = { id, count: 1 };
    else if (first.id === id) first = { id, count: levelOf(plan, id) - levelOf(s, id) };
    consider(first, cost, computeFlow(plan).income - income);
  }
  return best;
}

/**
 * Joue une partie complète comme un humain raisonnable. Entre deux achats le revenu est constant :
 * le robot saute directement au prochain moment utile au lieu de simuler chaque seconde.
 */
export function playBot(o: BotOptions): BotResult {
  let s = createState(0), firstBuySec = Infinity, purchases = 0, lastBuySec = 0, longestWaitSec = 0;
  const wait = (sec: number) => {
    s = tick(s, Math.max(1, Math.ceil(sec / o.decisionSec - 1e-9)) * o.decisionSec);
  };
  const noteWait = () => { longestWaitSec = Math.max(longestWaitSec, s.playedSec - lastBuySec); lastBuySec = s.playedSec; };

  while (s.playedSec < GIVE_UP_SEC) {
    if (goalReached(s)) {
      noteWait();
      const next = o.until === 'national' && canMove(s) ? move(s) : null;
      if (!next) return { firstBuySec, reachedSec: s.playedSec, purchases, longestWaitSec };
      s = next;
      o.onStep?.(s, null, 0);
    }
    const income = computeFlow(s).income;
    if (!(income > 0)) break;
    const toGoal = airportOf(s).goal - s.earnedHere, needed = missing(s);
    const target = toGoal <= 0 && needed.length ? cheapest(s, needed)
      : o.careless ? cheapest(s, airportOf(s).elements.map((e) => ({ id: e.id, count: 1 })))
      : bestTarget(s, income);
    const waitSec = Math.max(0, costOf(s, target.id, 1) - s.cash) / income;
    if (toGoal > 0 && !needed.length && toGoal / income < waitSec) { wait(toGoal / income); continue; }
    wait(waitSec);
    let count = target.count;
    while (count > 1 && costOf(s, target.id, count) > s.cash) count--;
    const after = buy(s, target.id, count);
    if (!after) continue;
    s = after;
    purchases++;
    firstBuySec = Math.min(firstBuySec, s.playedSec);
    noteWait();
    o.onStep?.(s, target.id, count);
  }
  return { firstBuySec, reachedSec: Infinity, purchases, longestWaitSec: Infinity };
}

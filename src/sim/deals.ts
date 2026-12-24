/** Ce que le pilote automatique achèterait : la meilleure affaire du moment, en un seul geste. */
import { TEAM } from '../content/team.ts';
import { airportOf, earn, nextMilestone, output, shapeOf, sheetOf } from './economy.ts';
import { bonusOf } from './envol.ts';
import type { ElementDef, ElementId, GameState, TeamId } from './types.ts';

/** Un geste : des niveaux à acheter ensemble, parce qu'à plusieurs ils rapportent. */
export interface Deal { buys: [id: ElementId | TeamId, count: number][]; cost: number }

/** Hausses de débit essayées. La première, minuscule, demande juste le niveau suivant à toutes les étapes les plus lentes. */
const RISES = [1 + 1e-9, 1.06, 1.2, 1.5, 2, 4];
/** Un geste compte comme ces secondes de revenu en plus du prix : un gros achat plutôt que dix miettes. */
const WORTH_SEC = 10;
/** Quand la caisse déborde, il compte même comme cette part de la caisse. */
export const RICH = 0.02;

/** Une nouveauté à ce prix, en secondes de revenu, s'ouvre sans calculer : après un Envol elle ne rapporte presque plus rien, mais on veut la voir. */
const NOVELTY_SEC = 0.1;
export function novelty(s: GameState, build: boolean, grow: boolean, income: number): ElementDef | null {
  let first: ElementDef | null = null;
  for (const e of airportOf(s).elements) {
    if (!(e.family === 'shop' ? grow : build) || (s.levels[e.id] ?? 0) > 0 || e.baseCost > (first?.baseCost ?? income * NOVELTY_SEC)) continue;
    first = e;
  }
  return first;
}

/** Tout ce que coûte un élément jusqu'à chaque niveau, retenu : une absence compare des dizaines de milliers de prix. */
const totals = new WeakMap<ElementDef, number[]>();
function totalsOf(e: ElementDef): number[] {
  let all = totals.get(e);
  if (!all) totals.set(e, all = []);
  return all;
}
const total = (e: ElementDef, all: number[], level: number): number => (all[level] ??= (e.baseCost * e.growth ** level) / (e.growth - 1));
/** Le même prix que `priceOf`, aux arrondis près. */
const price = (e: ElementDef, all: number[], level: number, count: number): number => total(e, all, level + count) - total(e, all, level);

/** Le premier niveau, à partir de `level`, dont le rendement atteint `need`. */
function levelFor(need: number, level: number): number {
  while (output(level) < need) {
    const stop = nextMilestone(level), wanted = Math.ceil((need * level) / output(level) - 1e-9);
    if (wanted < stop) return Math.max(level + 1, wanted);
    level = stop;
  }
  return level;
}

/**
 * La meilleure affaire parmi ce que le pilote a le droit d'acheter : `build`, services et avions ; `grow`, boutiques et équipe.
 * Sans `cash`, celle qu'il vaut la peine d'attendre : le temps de la payer, puis celui de la rembourser. Elle ne dépend
 * pas de la caisse, donc elle ne change pas pendant l'attente. Avec `cash`, la meilleure de celles qu'on peut payer,
 * en gros lots. Null si rien ne rapporte.
 */
export function bestDeal(s: GameState, build: boolean, grow: boolean, cash?: number): Deal | null {
  const air = airportOf(s), { services, shops, planes, perMin, departs, arrives } = shapeOf(air);
  const level = (id: ElementId) => s.levels[id] ?? 0;
  const staff = 1 + TEAM.services.perLevel * s.team.services, sellers = 1 + TEAM.shops.perLevel * s.team.shops, runway = 1 + TEAM.runway.perLevel * s.team.runway;

  const { leave, land, seats, fees, sales } = sheetOf(s), levels = services.map((e) => level(e.id)), fleet = planes.map((p) => level(p.id));
  const caps = services.map((e, i) => e.capacity * output(levels[i]!) * staff);
  // sans les Ailes, qui multiplient tout pareil et ne changent donc pas le choix
  const now = earn(air, leave, land, seats, fees, sales);
  if (!(now > 0 && now < Infinity)) return null;
  const income = (now / 60) * bonusOf(s.wings), fresh = novelty(s, build, grow, income);
  if (fresh && !(fresh.baseCost > (cash ?? Infinity))) return { buys: [[fresh.id, 1]], cost: fresh.baseCost * (1 + 1e-9) };

  let best: Deal | null = null, bestSec = Infinity;
  const click = Math.max(income * WORTH_SEC, cash === undefined ? 0 : cash * RICH);
  /** `cost` à payer maintenant ; `whole` : tout ce qu'il faut dépenser pour obtenir `after`. */
  const consider = (buys: () => Deal['buys'], cost: number, after: number, whole = cost): number => {
    const gain = after - now;
    if (!(gain > now * 1e-12) || (cash !== undefined && cost > cash)) return Infinity;
    const sec = (whole + click) / gain + (cash === undefined ? whole / now : 0);
    // une miette de plus que le prix : payer ne doit jamais échouer à un arrondi près
    if (sec < bestSec) { best = { buys: buys(), cost: cost * (1 + 1e-9) }; bestSec = sec; }
    return sec;
  };
  /** Un élément seul : le niveau suivant, le palier suivant, et dix niveaux quand la caisse déborde. */
  const alone = (e: ElementDef, after: (more: number) => number) => {
    const all = totalsOf(e), from = level(e.id), had = output(from), steps = from === 0 ? [1, 10] : cash === undefined ? [1, nextMilestone(from) - from] : [1, 10, nextMilestone(from) - from];
    for (const n of steps) {
      // une nouveauté s'ouvre au niveau 1, mais on la juge à ce qu'elle va devenir
      const count = from === 0 ? 1 : n;
      consider(() => [[e.id, count]], price(e, all, from, count), after(output(from + n) - had), price(e, all, from, n));
    }
  };

  if (grow) {
    for (const e of shops) alone(e, (more) => earn(air, leave, land, seats, fees, sales + e.buyRate * e.basket * more * sellers));
    if (air.team) {
      const hire = (id: TeamId, after: number) => consider(() => [[id, 1]], TEAM[id].baseCost * TEAM[id].growth ** s.team[id], after);
      const up = (id: TeamId, now: number) => 1 + TEAM[id].perLevel / now;
      const a = up('services', staff), b = up('shops', sellers), c = up('runway', runway);
      hire('services', earn(air, leave * a, land * a, seats, fees, sales));
      hire('shops', earn(air, leave, land, seats, fees, sales * b));
      hire('runway', earn(air, leave, land, seats * c, fees * c, sales));
    }
  }
  if (build) {
    planes.forEach((p, i) => {
      const often = perMin[i]! * runway;
      alone(p, (more) => earn(air, leave, land, seats + often * p.seats * more, fees + often * p.landingFee * more, sales));
    });
    const ladder = services.map(totalsOf), wing = planes.map(totalsOf);
    // Faire passer plus de monde : toutes les étapes trop lentes pour ce débit montent ensemble.
    for (const chain of [departs, arrives]) for (let step = 0, least = Infinity; step < RISES.length; step++) {
      const rise = RISES[step]!, goal = Math.min(chain === departs ? leave : land, seats) * rise, buys: Deal['buys'] = [];
      let cost = 0, more = 0, fee = 0, leaving = Infinity, landing = Infinity;
      for (let i = 0; i < services.length; i++) {
        let cap = caps[i]!;
        if (chain[i] && cap < goal) {
          const e = services[i]!, unit = e.capacity * staff, from = levels[i]!, to = levelFor(goal / unit, from);
          // à un arrondi près, il suffit déjà : un achat de zéro niveau ferait refuser tout le lot
          if (to > from) {
            buys.push([e.id, to - from]);
            cost += price(e, ladder[i]!, from, to - from);
            cap = unit * output(to);
          }
        }
        if (departs[i]) leaving = Math.min(leaving, cap);
        if (arrives[i]) landing = Math.min(landing, cap);
      }
      if (seats < goal) {
        // le type d'avion qui apporte ces places au meilleur prix
        let cheap = Infinity, best = -1, count = 0;
        for (let i = 0; i < planes.length; i++) {
          const p = planes[i]!, from = fleet[i]!;
          if (from === 0) continue;
          const n = levelFor(output(from) + (goal - seats) / (perMin[i]! * p.seats * runway), from) - from, paid = price(p, wing[i]!, from, n);
          if (paid < cheap) { cheap = paid; best = i; count = n; }
        }
        const p = planes[best];
        if (!p) continue;
        if (count > 0) buys.push([p.id, count]);
        const often = perMin[best]! * runway * (output(fleet[best]! + count) - output(fleet[best]!));
        cost += cheap; more = often * p.seats; fee = often * p.landingFee;
      }
      if (!buys.length) continue;
      const sec = consider(() => buys, cost, earn(air, leaving, landing, seats + more, fees + fee, sales));
      // monter plus haut coûte déjà bien trop cher : inutile d'essayer la suite
      if (sec > 2 * least) break;
      least = Math.min(least, sec);
    }
  }
  return best;
}

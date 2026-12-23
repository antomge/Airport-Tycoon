import { AIRPORTS } from '../content/airports.ts';
import { WING_BONUS } from '../content/envol.ts';
import { TEAM } from '../content/team.ts';
import type { AirportDef, ElementDef, ElementId, Flow, GameState, PlaneDef, PlaneId, Qty, ServiceDef, ServiceId, ShopDef } from './types.ts';

export const airportOf = (s: GameState): AirportDef => AIRPORTS[s.airport];

/** Les éléments d'un aéroport triés par famille, une fois pour toutes. `perMin` : vols par minute de chaque avion. */
export interface Shape { services: ServiceDef[]; shops: ShopDef[]; planes: PlaneDef[]; perMin: number[]; departs: boolean[]; arrives: boolean[] }
const shapes = new WeakMap<AirportDef, Shape>();
export function shapeOf(air: AirportDef): Shape {
  let shape = shapes.get(air);
  if (!shape) {
    const services = air.elements.filter((e) => e.family === 'service'), planes = air.elements.filter((e) => e.family === 'plane');
    shape = {
      services, planes, shops: air.elements.filter((e) => e.family === 'shop'), perMin: planes.map((p) => (p.stands * 60) / p.turnaroundSec),
      departs: services.map((e) => air.departures.includes(e.id)), arrives: services.map((e) => air.arrivals.includes(e.id)),
    };
    shapes.set(air, shape);
  }
  return shape;
}

export function elementOf(s: GameState, id: ElementId): ElementDef {
  const def = airportOf(s).elements.find((e) => e.id === id);
  if (!def) throw new Error(`${id} n'existe pas dans ${s.airport}`);
  return def;
}

const FIXED = [10, 25, 50];
/** paliers atteints : 10, 25, 50, 100, puis tous les 100 */
export function milestone(level: number): number {
  return level >= 100 ? 3 + Math.floor(level / 100) : FIXED.filter((m) => level >= m).length;
}
export function nextMilestone(level: number): number {
  return FIXED.find((m) => level < m) ?? (Math.floor(level / 100) + 1) * 100;
}
/** apparence : 0 absent, puis 1 à 5 */
export function visualStage(level: number): 0 | 1 | 2 | 3 | 4 | 5 {
  return level <= 0 ? 0 : (Math.min(4, milestone(level)) + 1) as 1 | 2 | 3 | 4 | 5;
}

/** Rendement par niveau, retenu une fois calculé : le pilote automatique s'en sert des milliers de fois de suite. */
const OUTPUT: number[] = [];
export function output(level: number): number {
  return OUTPUT[level] ?? (Number.isInteger(level) && level >= 0 && level < 5000 ? (OUTPUT[level] = level * 2 ** milestone(level)) : level * 2 ** milestone(level));
}

/** Les avions forment une seule étape : le type à améliorer est le moins cher. */
function planeToImprove(s: GameState): PlaneId | null {
  const planes = airportOf(s).elements.filter((e): e is PlaneDef => e.family === 'plane' && (s.levels[e.id] ?? 0) > 0);
  const cost = (p: PlaneDef) => nextCost(p, s.levels[p.id] ?? 0);
  return planes.length ? planes.reduce((a, b) => (cost(b) < cost(a) ? b : a)).id : null;
}
const seatsOf = (air: AirportDef, capacity: Flow['capacity']) =>
  air.elements.reduce((sum, e) => sum + (e.family === 'plane' ? capacity[e.id] ?? 0 : 0), 0);

/** Rendement d'une famille grâce à son responsable : 1 = normal. */
export function boostOf(s: GameState, family: ElementDef['family']): number {
  const id = family === 'service' ? 'services' : family === 'shop' ? 'shops' : 'runway';
  return 1 + TEAM[id].perLevel * s.team[id];
}

/** L'aéroport en quelques nombres par minute, sans les Ailes : ce qui peut partir, ce qui peut arriver, les places, les taxes, les achats par passager. */
export interface Sheet { leave: number; land: number; seats: number; fees: number; sales: number }
export function sheetOf(s: GameState, levels = s.levels, team = s.team): Sheet {
  const { services, shops, planes, perMin, departs, arrives } = shapeOf(airportOf(s));
  const staff = 1 + TEAM.services.perLevel * team.services, sellers = 1 + TEAM.shops.perLevel * team.shops, runway = 1 + TEAM.runway.perLevel * team.runway;
  let leave = Infinity, land = Infinity, seats = 0, fees = 0, sales = 0;
  for (let i = 0; i < services.length; i++) {
    const e = services[i]!, cap = e.capacity * output(levels[e.id] ?? 0) * staff;
    if (departs[i] && cap < leave) leave = cap;
    if (arrives[i] && cap < land) land = cap;
  }
  for (let i = 0; i < planes.length; i++) {
    const p = planes[i]!, often = perMin[i]! * output(levels[p.id] ?? 0) * runway;
    seats += often * p.seats;
    fees += often * p.landingFee;
  }
  for (const e of shops) sales += e.buyRate * e.basket * output(levels[e.id] ?? 0) * sellers;
  return { leave, land, seats, fees, sales };
}
/** Dollars par minute, sans les Ailes. */
export function earn({ ticket, arrivalTax }: AirportDef, leave: number, land: number, seats: number, fees: number, sales: number): number {
  const departures = Math.min(leave, seats), arrivals = Math.min(land, seats);
  return departures * ticket + arrivals * arrivalTax + fees + (departures + arrivals) * sales;
}
/** Le revenu seul, le même que celui de `computeFlow` : pour comparer des milliers d'achats, celui-ci est bien plus rapide. */
export function incomeOf(s: GameState, levels = s.levels, team = s.team): number {
  const { leave, land, seats, fees, sales } = sheetOf(s, levels, team);
  return (earn(airportOf(s), leave, land, seats, fees, sales) * (1 + WING_BONUS * s.wings)) / 60;
}

/** Le dernier calcul fait pour ces niveaux : rien ne change entre deux achats, et la boucle, les menus et le pilote le redemandent sans cesse. */
const flows = new WeakMap<GameState['levels'], { team: GameState['team']; wings: number; air: AirportDef; flow: Flow }>();

/** Débits et revenus pour un état donné. Le service le plus lent limite tout son circuit. */
export function computeFlow(s: GameState): Flow {
  const { levels, team, wings } = s, air = airportOf(s), kept = flows.get(levels);
  if (kept?.team === team && kept.wings === wings && kept.air === air) return kept.flow;
  const flow = flowOf(s, air);
  flows.set(levels, { team, wings, air, flow });
  return flow;
}

function flowOf(s: GameState, air: AirportDef): Flow {
  const level = (id: ElementId) => s.levels[id] ?? 0;
  const { services, shops, planes: all } = shapeOf(air), planes = all.filter((p) => level(p.id) > 0);

  const capacity: Flow['capacity'] = {}, runway = boostOf(s, 'plane'), staff = boostOf(s, 'service'), sellers = boostOf(s, 'shop');
  for (const e of services) capacity[e.id] = e.capacity * output(level(e.id)) * staff;
  let seats = 0, flights = 0;
  for (const p of planes) {
    const perMin = (p.stands * 60) / p.turnaroundSec;
    capacity[p.id] = perMin * p.seats * output(level(p.id)) * runway;
    seats += capacity[p.id]!;
    flights += perMin;
  }

  const through = (chain: ServiceId[]) => Math.min(seats, ...chain.map((id) => capacity[id] ?? 0));
  const departures = through(air.departures), arrivals = through(air.arrivals);

  const load: Flow['load'] = {};
  const ratio = (flow: number, cap: number) => (cap > 0 ? Math.min(1, flow / cap) : 1);
  for (const id of air.departures) load[id] = ratio(departures, capacity[id] ?? 0);
  for (const id of air.arrivals) load[id] = Math.max(load[id] ?? 0, ratio(arrivals, capacity[id] ?? 0));
  for (const p of planes) load[p.id] = ratio(Math.max(departures, arrivals), seats);

  const bottleneck = air.departures.find((id) => (capacity[id] ?? 0) <= departures) ?? planeToImprove(s);

  // Les Ailes multiplient tout ce qui rentre.
  const byElement: Flow['byElement'] = {}, wings = 1 + WING_BONUS * s.wings;
  let perMin = departures * air.ticket + arrivals * air.arrivalTax;
  for (const p of planes) {
    const fee = ((p.stands * 60) / p.turnaroundSec) * p.landingFee * output(level(p.id)) * runway;
    byElement[p.id] = (fee * wings) / 60;
    perMin += fee;
  }
  for (const e of shops) {
    const sales = (departures + arrivals) * e.buyRate * e.basket * output(level(e.id)) * sellers;
    byElement[e.id] = (sales * wings) / 60;
    perMin += sales;
  }
  return { departures, arrivals, flights, capacity, load, bottleneck, income: (perMin * wings) / 60, byElement };
}

/** L'alerte s'allume sous la moitié du débit des autres étapes, et s'éteint une fois l'écart presque rattrapé. */
const ALERT_ON = 0.5, ALERT_OFF = 0.9;

/**
 * Le goulot à signaler, ou null. Il y a toujours une étape plus lente que les autres (`bottleneck`) :
 * ne la signaler que si elle freine nettement, à elle seule, tout le circuit. `before` est l'alerte en cours.
 */
export function alertOf(s: GameState, { capacity, bottleneck }: Flow, before: ElementId | null): Flow['bottleneck'] {
  if (!bottleneck) return null;
  const air = airportOf(s), planes: ElementId[] = air.elements.filter((e) => e.family === 'plane').map((e) => e.id);
  const [slowest, second] = [...air.departures.map((id) => capacity[id] ?? 0), seatsOf(air, capacity)].sort((a, b) => a - b) as [number, number];
  // Les avions forment une seule étape, quel que soit le type à améliorer.
  const same = before !== null && (before === bottleneck || (planes.includes(before) && planes.includes(bottleneck)));
  return slowest < second * (same ? ALERT_OFF : ALERT_ON) ? bottleneck : null;
}

/** Aux arrondis du calcul près. */
const within = (capacity: number, limit: number) => capacity <= limit * (1 + 1e-9);

/** Les étapes qui limitent un circuit. À plusieurs, il faut toutes les améliorer pour gagner plus. Les avions n'en font qu'une. */
function limiting(s: GameState, capacity: Flow['capacity'], chain: ServiceId[], limit: number): (ServiceId | PlaneId)[] {
  const services = chain.filter((id) => within(capacity[id] ?? 0, limit));
  const plane = within(seatsOf(airportOf(s), capacity), limit) ? planeToImprove(s) : null;
  return plane ? [...services, plane] : services;
}

/** Les étapes les plus lentes du circuit des départs, celui qui fixe l'essentiel des revenus. */
export const slowestOf = (s: GameState, { capacity, departures }: Flow) => limiting(s, capacity, airportOf(s).departures, departures);

/**
 * Pour un service dont l'amélioration ne rapporte rien : les autres étapes qui limitent son circuit.
 * `tied` : il le limite lui aussi, il faut donc l'améliorer avec elles ; sinon, il doit les attendre.
 */
export function blockersOf(s: GameState, { capacity, departures, arrivals }: Flow, id: ElementId): { steps: (ServiceId | PlaneId)[]; tied: boolean } | null {
  const air = airportOf(s), circuits: [ServiceId[], number][] = [[air.departures, departures], [air.arrivals, arrivals]];
  for (const [chain, limit] of circuits) {
    if (!chain.some((step) => step === id)) continue;
    const all = limiting(s, capacity, chain, limit), steps = all.filter((step) => step !== id);
    if (steps.length) return { steps, tied: steps.length < all.length };
  }
  return null;
}

const nextCost = (e: ElementDef, level: number) => e.baseCost * e.growth ** level;
/** Prix de `count` niveaux au-delà de `level`. */
const priceOf = (e: ElementDef, level: number, count: number): number => (nextCost(e, level) * (e.growth ** count - 1)) / (e.growth - 1);

export const costOf = (s: GameState, id: ElementId, count: number): number => priceOf(elementOf(s, id), s.levels[id] ?? 0, count);

/** Le plus de niveaux que la caisse peut payer, un au moins. */
export function payable(s: GameState, e: ElementDef, level: number): number {
  let n = Math.max(1, Math.floor(Math.log((s.cash * (e.growth - 1)) / nextCost(e, level) + 1) / Math.log(e.growth)));
  // le logarithme se trompe parfois d'un niveau dans un sens ou dans l'autre
  while (n > 1 && costOf(s, e.id, n) > s.cash) n--;
  while (costOf(s, e.id, n + 1) <= s.cash) n++;
  return n;
}

/** Niveaux achetés d'un coup. « Max » s'arrête, pour un service, au niveau où une autre étape limite le circuit : au-delà, l'argent serait perdu. */
export function countFor(s: GameState, id: ElementId, qty: Qty): number {
  const level = s.levels[id] ?? 0;
  if (level === 0) return 1;
  if (qty !== 'max') return qty;
  if (!(s.cash > 0 && s.cash < Infinity)) return 1;
  const e = elementOf(s, id), most = payable(s, e, level);
  if (e.family !== 'service') return most;
  const air = airportOf(s), best = computeFlow({ ...s, levels: { ...s.levels, [id]: level + most } });
  const useful = Math.max(air.departures.includes(e.id) ? best.departures : 0, air.arrivals.includes(e.id) ? best.arrivals : 0);
  // même calcul que computeFlow, pour tomber sur la même valeur au dernier chiffre près
  const staff = boostOf(s, 'service'), enough = (n: number) => e.capacity * output(level + n) * staff >= useful;
  let low = 1, high = most;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (enough(mid)) high = mid; else low = mid + 1;
  }
  return low;
}

/** Renvoie le nouvel état, ou null si l'argent manque ou si l'élément n'existe pas ici. */
export const buy = (s: GameState, id: ElementId, count: number): GameState | null => buyAll(s, [[id, count]]);

/** Plusieurs achats d'un coup : tous, ou aucun. */
export function buyAll(s: GameState, buys: readonly (readonly [id: ElementId, count: number])[]): GameState | null {
  const { elements } = airportOf(s), levels = { ...s.levels };
  let { cash, stats: { bought, milestones, service } } = s;
  for (const [id, count] of buys) {
    const e = elements.find((e) => e.id === id);
    if (!e || !Number.isInteger(count) || count < 1) return null;
    const before = levels[id] ?? 0, after = before + count, cost = priceOf(e, before, count);
    if (!(cost <= cash)) return null;
    cash -= cost;
    levels[id] = after;
    bought += count;
    milestones += milestone(after) - milestone(before);
    if (e.family === 'service') service = Math.max(service, after);
  }
  const open = elements.filter((e) => e.family === 'shop' && (levels[e.id] ?? 0) > 0).length;
  return { ...s, cash, levels, stats: { ...s.stats, bought, milestones, service, shops: Math.max(s.stats.shops, open) } };
}

/** Dollars par seconde gagnés en plus après l'achat. */
export function gainOf(s: GameState, id: ElementId, count: number): number {
  const after = { ...s, levels: { ...s.levels, [id]: (s.levels[id] ?? 0) + count } };
  return computeFlow(after).income - computeFlow(s).income;
}

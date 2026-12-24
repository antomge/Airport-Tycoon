import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { alertOf, blockersOf, buy, buyAll, computeFlow, costOf, countFor, createState, elementOf, gainOf, incomeOf, milestone, nextMilestone, slowestOf, visualStage } from './index.ts';
import type { ElementId, GameState } from './index.ts';
import { testState as state, useRoundNumbers } from './fixture.ts';

useRoundNumbers();
const perMin = (s: GameState) => computeFlow(s).income * 60;

test('paliers : 10, 25, 50, 100, puis tous les 100', () => {
  const at = (f: (n: number) => number) => [0, 1, 9, 10, 24, 25, 49, 50, 99, 100, 199, 200, 1000].map(f);
  expect(at(milestone)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 13]);
  expect(at(nextMilestone)).toEqual([10, 10, 10, 25, 25, 50, 50, 100, 100, 200, 200, 300, 1100]);
  expect(at(visualStage)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5]);
});

test('débits et revenu de départ, calculés à la main', () => {
  const f = computeFlow(state());
  expect(f.capacity).toEqual({ checkin: 6, baggage: 8, gate: 12, tourism: 10 });
  expect([f.departures, f.arrivals, f.flights]).toEqual([6, 8, 2]);
  // 6 × 10 $ + 8 × 2 $ + 2 vols × 15 $
  expect(f.income * 60).toBeCloseTo(106, 9);
  expect(f.load).toEqual({ checkin: 1, baggage: 1, gate: 0.5, tourism: 0.8 });
  expect(f.bottleneck).toBe('checkin');
});

test('boutique fermée : elle ne rapporte rien ; ouverte : part des passagers × panier', () => {
  expect(computeFlow(state()).byElement.vending).toBe(0);
  // (6 + 8) passagers × 0,5 × 4 $
  expect(perMin(state({ vending: 1 })) - perMin(state())).toBeCloseTo(28, 9);
  expect(computeFlow(state({ vending: 3 })).byElement.vending! * 60).toBeCloseTo(84, 9);
});

test('avion pas encore acheté : ni places, ni vols, ni taxe', () => {
  const f = computeFlow(state());
  expect(f.capacity.turboprop).toBeUndefined();
  expect(f.byElement.turboprop).toBeUndefined();
  const both = computeFlow(state({ turboprop: 1 }));
  expect(both.flights).toBe(4);
  expect(both.capacity.turboprop).toBe(40);
  expect(both.byElement.turboprop! * 60).toBeCloseTo(80, 9);
  expect(both.load.tourism).toBe(both.load.turboprop);
});

test('améliorer le goulot augmente le débit, améliorer un autre service non', () => {
  const s = state(), before = computeFlow(s).departures;
  expect(computeFlow(state({ checkin: 2 })).departures).toBeGreaterThan(before);
  expect(computeFlow(state({ gate: 2 })).departures).toBe(before);
  expect(gainOf(s, 'gate', 1)).toBe(0);
  expect(gainOf(s, 'checkin', 1)).toBeGreaterThan(0);
});

test('palier 10 : le rendement double', () => {
  const cap = (n: number) => computeFlow(state({ gate: n })).capacity.gate!;
  expect(cap(9)).toBe(9 * 12);
  expect(cap(10)).toBe(10 * 12 * 2);
  expect(cap(25)).toBe(25 * 12 * 4);
  expect(cap(100)).toBe(100 * 12 * 16);
  const fee = (n: number) => computeFlow(state({ tourism: n })).byElement.tourism! * 60;
  expect(fee(10)).toBeCloseTo(10 * 2 * 30, 9);
});

test('goulot à égalité : le premier du circuit, les avions en dernier', () => {
  // enregistrement 24, bagages 24, porte 24
  expect(computeFlow(state({ checkin: 4, baggage: 3, gate: 2, turboprop: 1 })).bottleneck).toBe('checkin');
  expect(computeFlow(state({ checkin: 5, baggage: 3, gate: 2, turboprop: 1 })).bottleneck).toBe('baggage');
  // avions 30, enregistrement 30
  expect(computeFlow(state({ checkin: 5, baggage: 9, gate: 9, tourism: 3 })).bottleneck).toBe('checkin');
  expect(computeFlow(state({ checkin: 6, baggage: 9, gate: 9, tourism: 3 })).bottleneck).toBe('tourism');
});

test('avions trop petits : le goulot est le type le moins cher à améliorer', () => {
  const services = { checkin: 25, baggage: 25, gate: 25 };
  expect(computeFlow(state({ ...services, tourism: 1, turboprop: 1 })).bottleneck).toBe('tourism');
  expect(computeFlow(state({ ...services, tourism: 9, turboprop: 1 })).bottleneck).toBe('turboprop');
});

test('costOf(10) = somme de 10 achats', () => {
  let s = state({}, 1e9), sum = 0;
  const total = costOf(s, 'baggage', 10);
  for (let i = 0; i < 10; i++) { sum += costOf(s, 'baggage', 1); s = buy(s, 'baggage', 1)!; }
  expect(total).toBeCloseTo(sum, 6);
  expect(s.levels.baggage).toBe(11);
  expect(costOf(state(), 'checkin', 1)).toBeCloseTo(8.8, 9);
});

test('countFor : 1 ou 10 tel quel, toujours 1 pour ouvrir', () => {
  expect(countFor(state(), 'checkin', 1)).toBe(1);
  expect(countFor(state({}, 0), 'checkin', 10)).toBe(10);
  for (const qty of [1, 10, 'max'] as const) expect(countFor(state({}, 1e9), 'vending', qty)).toBe(1);
  expect(countFor(state({}, 0), 'checkin', 'max')).toBe(1);
});

test("'max' sur un avion ou une boutique : tout ce qui est payable, au centime près, et jamais plus", () => {
  for (const id of ['tourism', 'vending'] as ElementId[]) for (const level of [1, 7, 40, 180]) {
    for (let n = 2; n <= 120; n++) {
      const exact = costOf(state({ [id]: level }), id, n);
      expect(countFor(state({ [id]: level }, exact), id, 'max')).toBe(n);
      expect(countFor(state({ [id]: level }, exact * (1 - 1e-9)), id, 'max')).toBe(n - 1);
    }
  }
  for (const cash of [0.01, 17, 1234.56, 1e15, 1e300]) {
    const s = state({}, cash), n = countFor(s, 'tourism', 'max');
    if (n > 1) expect(costOf(s, 'tourism', n)).toBeLessThanOrEqual(cash);
    expect(costOf(s, 'tourism', n + 1)).toBeGreaterThan(cash);
  }
});

test("'max' sur un service s'arrête quand une autre étape limite le circuit", () => {
  const max = (levels: GameState['levels'], id: ElementId, cash = 1e9) => countFor(state(levels, cash), id, 'max');
  // enregistrement 6 par niveau, bagages 40, porte 108, avions 30 : le niveau 5 suffit
  expect(max({ checkin: 1, baggage: 5, gate: 9, tourism: 3 }, 'checkin')).toBe(4);
  // palier au milieu : 24 × 6 × 2 = 288 ne suffit pas pour 320 bagages, 25 × 6 × 4 = 600 si
  expect(max({ checkin: 5, baggage: 20, gate: 20, tourism: 25 }, 'checkin')).toBe(20);
  // les bagages servent aussi aux arrivées, que les départs ne limitent pas : 9 × 8 = 72, 10 × 8 × 2 = 160 pour 90 places
  expect(max({ baggage: 1, tourism: 9 }, 'baggage')).toBe(9);
  // déjà en avance, ou à égalité avec un autre : aucun niveau ne rapporte
  expect(max({}, 'gate')).toBe(1);
  for (const id of ['checkin', 'gate'] as const) expect(max({ checkin: 4, baggage: 9, gate: 2, tourism: 9 }, id)).toBe(1);
  // l'argent manque avant : tout ce qui est payable, comme ailleurs
  const ahead = { baggage: 50, gate: 50, tourism: 50 };
  for (const n of [2, 3, 9]) expect(max(ahead, 'checkin', costOf(state(ahead), 'checkin', n) + 0.001)).toBe(n);
  for (const cash of [0, -1, NaN, Infinity]) expect(max(ahead, 'checkin', cash)).toBe(1);
});

test("'max' : le plus petit nombre de niveaux qui donne tout le gain possible, équipe comprise", () => {
  let seed = 7;
  const pick = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n;
  for (const airport of ['regional', 'national', 'international', 'hub', 'megahub'] as const) for (let i = 0; i < 60; i++) {
    const { elements } = AIRPORTS[airport], about = 1 + pick(120);
    const s = state({}, elements[0]!.baseCost * 10 ** (1 + pick(9)), {
      airport, team: { services: pick(9), shops: pick(9), runway: pick(9) },
      levels: Object.fromEntries(elements.map((e) => [e.id, about + pick(12)])),
    });
    for (const e of elements) if (e.family === 'service') {
      const n = countFor(s, e.id, 'max');
      let most = 1;
      while (costOf(s, e.id, most + 1) <= s.cash) most++;
      expect(n).toBeLessThanOrEqual(most);
      expect(gainOf(s, e.id, n)).toBe(gainOf(s, e.id, most));
      if (n > 1) expect(gainOf(s, e.id, n - 1)).toBeLessThan(gainOf(s, e.id, most));
    }
  }
});

test('buy refuse sans argent et ne modifie pas l’état reçu', () => {
  const s = state({}, 8.8), copy = structuredClone(s);
  expect(buy(s, 'baggage', 1)).toBeNull();
  const after = buy(s, 'checkin', 1)!;
  expect(after.levels.checkin).toBe(2);
  expect(after.cash).toBeGreaterThanOrEqual(0);
  expect(after.cash).toBeCloseTo(0, 9);
  expect(s).toEqual(copy);
});

test('buy refuse une quantité absurde, une caisse illisible et un élément absent de l’aéroport', () => {
  for (const n of [0, -1, 1.5, NaN, Infinity]) expect(buy(state({}, 1e9), 'checkin', n)).toBeNull();
  expect(buy(state({}, NaN), 'checkin', 1)).toBeNull();
  expect(buy(state({}, 1e9), 'coffee', 1)).toBeNull();
  expect(gainOf(state(), 'coffee', 1)).toBe(0);
  expect(() => elementOf(state(), 'coffee')).toThrow();
});

test('acheter plusieurs éléments d’un coup : tous, au même prix que l’un après l’autre, ou aucun', () => {
  const s = state({}, 1e6), one = buy(buy(s, 'checkin', 9)!, 'gate', 2)!, both = buyAll(s, [['checkin', 9], ['gate', 2]])!;
  expect(both.cash).toBeCloseTo(one.cash, 6);
  expect({ ...both, cash: 0 }).toEqual({ ...one, cash: 0 });
  // de quoi payer le premier seulement : rien n'est acheté, rien n'est dépensé
  const poor = state({}, costOf(s, 'checkin', 9)), copy = structuredClone(poor);
  expect(buyAll(poor, [['checkin', 9], ['gate', 2]])).toBeNull();
  expect(poor).toEqual(copy);
});

test('le calcul rapide du revenu dit exactement comme le calcul complet, partout', () => {
  let seed = 3;
  const pick = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n;
  for (const { id: airport, elements } of Object.values(AIRPORTS)) for (let i = 0; i < 200; i++) {
    const s = state({}, 0, { airport, wings: pick(1000), team: { services: pick(50), shops: pick(50), runway: pick(50) }, levels: Object.fromEntries(elements.map((e) => [e.id, pick(4) ? pick(300) : 0])) });
    const full = computeFlow(s).income;
    expect(Math.abs(incomeOf(s) - full), airport).toBeLessThanOrEqual(full * 1e-12);
  }
});

test('gainOf annonce exactement le revenu gagné après l’achat', () => {
  const s = state({}, 1e6);
  for (const [id, n] of [['checkin', 1], ['vending', 1], ['tourism', 9], ['turboprop', 1]] as [ElementId, number][]) {
    expect(computeFlow(buy(s, id, n)!).income).toBeCloseTo(computeFlow(s).income + gainOf(s, id, n), 9);
  }
});

test('alerte : seulement quand un service va deux fois moins vite que tous les autres', () => {
  const alert = (levels: GameState['levels'], before: ElementId | null = null) => {
    const s = state({ turboprop: 9, ...levels });
    return alertOf(s, computeFlow(s), before);
  };
  // enregistrement 6 par niveau, bagages 8, porte 12
  expect(alert({ checkin: 9, baggage: 5, gate: 4 })).toBeNull();
  expect(alert({ checkin: 4, baggage: 6, gate: 4 })).toBeNull();
  expect(alert({ checkin: 3, baggage: 6, gate: 4 })).toBe('checkin');
  // deux services lents ensemble : en améliorer un seul ne débloque rien, donc pas d'alerte
  expect(alert({ checkin: 3, baggage: 2, gate: 9 })).toBeNull();
  // une fois allumée, elle reste jusqu'à ce que l'écart soit presque rattrapé
  expect(alert({ checkin: 7, baggage: 6, gate: 4 }, 'checkin')).toBe('checkin');
  expect(alert({ checkin: 7, baggage: 6, gate: 4 }, 'gate')).toBeNull();
  expect(alert({ checkin: 8, baggage: 6, gate: 4 }, 'checkin')).toBeNull();
});

test('ce qui retient un service : l’autre étape qui limite son circuit', () => {
  const blocker = (levels: GameState['levels'], id: ElementId) => {
    const s = state(levels);
    expect(gainOf(s, id, 1)).toBe(0);
    const { steps, tied } = blockersOf(s, computeFlow(s), id)!;
    return [...steps, tied];
  };
  // enregistrement 6, bagages 8, porte 12, avions 10
  expect(blocker({}, 'gate')).toEqual(['checkin', false]);
  // enregistrement 24, porte 24 : aucun des deux ne débloque seul
  expect(blocker({ checkin: 4, baggage: 9, gate: 2, tourism: 9 }, 'gate')).toEqual(['checkin', true]);
  expect(blocker({ checkin: 4, baggage: 9, gate: 2, tourism: 9 }, 'checkin')).toEqual(['gate', true]);
  // les avions limitent tout, dans les deux sens
  for (const id of ['checkin', 'baggage', 'gate'] as const) expect(blocker({ checkin: 9, baggage: 9, gate: 9 }, id)).toEqual(['tourism', false]);
  // bagages 40, avions 40, enregistrement 18 : les bagages limitent les arrivées, mais ce sont les départs qui comptent d'abord
  expect(blocker({ checkin: 3, baggage: 5, gate: 4, tourism: 4 }, 'baggage')).toEqual(['checkin', false]);
});

test('le conseil dit toujours vrai : améliorer tout ce qu’il nomme rapporte, dans chaque aéroport', () => {
  let seed = 7, ties = 0;
  const dice = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const income = (s: GameState, up: ElementId[] = []) => computeFlow({ ...s, levels: { ...s.levels, ...Object.fromEntries(up.map((id) => [id, s.levels[id]! + 1])) } }).income;
  // débit de chaque service à chaque niveau, sans équipe
  const airs = Object.values(AIRPORTS).map((air) => ({
    air, services: air.elements.filter((e) => e.family === 'service').map((e) => ({
      id: e.id, at: Array.from({ length: 160 }, (_, n) => computeFlow({ ...createState(0), airport: air.id, levels: { [e.id]: n + 1 } }).capacity[e.id]!),
    })),
  }));
  for (let i = 0; i < 6000; i++) {
    const { air, services } = airs[i % airs.length]!, team = { services: dice(4), shops: 0, runway: dice(4) };
    // tous autour d'un même débit, pour tomber souvent sur des égalités
    const goal = services[dice(services.length)]!.at[dice(120)]!;
    const levels: GameState['levels'] = Object.fromEntries(air.elements.map((e) => [e.id, e.family === 'plane' ? 1 + dice(120) : 0]));
    for (const { id, at } of services) levels[id] = Math.max(1, at.findIndex((c) => c >= goal) + 1) + (dice(5) === 0 ? 1 : 0);
    const s: GameState = { ...createState(0), airport: air.id, levels, team }, flow = computeFlow(s), now = income(s), slowest = slowestOf(s, flow);
    if (slowest.length > 2) ties++;
    expect(income(s, slowest), JSON.stringify(levels)).toBeGreaterThan(now);
    for (const e of air.elements) {
      if (e.family !== 'service' || income(s, [e.id]) - now > 0.001) continue;
      const { steps, tied } = blockersOf(s, flow, e.id)!;
      expect(income(s, tied ? [...steps, e.id] : steps), `${e.id} ${JSON.stringify(levels)}`).toBeGreaterThan(now);
    }
  }
  // le cas délicat, trois étapes ou plus à égalité, est bien passé par là
  expect(ties).toBeGreaterThan(50);
});

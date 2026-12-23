import { expect, test } from 'vitest';
import { boostOf, computeFlow, hire, move, teamCost, teamGain, teamOpen } from './index.ts';
import type { GameState, TeamId } from './index.ts';
import { testState, useRoundNumbers } from './fixture.ts';

useRoundNumbers();
const at = (team: Partial<GameState['team']> = {}, levels: GameState['levels'] = {}, cash = 1000): GameState =>
  testState(levels, cash, { airport: 'regional', team: { services: 0, shops: 0, runway: 0, ...team } });
const perMin = (s: GameState) => computeFlow(s).income * 60;

test('chaque responsable augmente sa famille, et elle seule', () => {
  expect(perMin(at({}, { vending: 1 }))).toBeCloseTo(106 + 28, 9);
  // services +50 % : 9 départs × 10 $ + 10 arrivées (les avions limitent) × 2 $ + taxes 30 $ + 19 × 2 $ en boutique
  const services = computeFlow(at({ services: 1 }, { vending: 1 }));
  expect(services.capacity).toEqual({ checkin: 9, baggage: 12, gate: 18, tourism: 10 });
  expect(services.income * 60).toBeCloseTo(90 + 20 + 30 + 38, 9);
  // boutiques +50 % : les 28 $ de ventes deviennent 42 $
  const shops = computeFlow(at({ shops: 1 }, { vending: 1 }));
  expect(shops.capacity).toEqual({ checkin: 6, baggage: 8, gate: 12, tourism: 10 });
  expect(shops.income * 60).toBeCloseTo(106 + 42, 9);
  // piste +50 % : places et taxes, mais le débit reste celui des services
  const runway = computeFlow(at({ runway: 1 }, { vending: 1 }));
  expect(runway.capacity).toEqual({ checkin: 6, baggage: 8, gate: 12, tourism: 15 });
  expect(runway.income * 60).toBeCloseTo(60 + 16 + 45 + 28, 9);
});

test('l’effet s’ajoute niveau après niveau', () => {
  expect([0, 1, 2, 7].map((n) => boostOf(at({ shops: n }), 'shop'))).toEqual([1, 1.5, 2, 4.5]);
  expect(boostOf(at({ shops: 7 }), 'service')).toBe(1);
});

test('recruter : le prix double à chaque fois, et seul ce responsable progresse', () => {
  let s = at({}, {}, 700);
  const copy = structuredClone(s);
  for (const [cost, cash] of [[100, 600], [200, 400], [400, 0]] as const) {
    expect(teamCost(s, 'shops')).toBe(cost);
    s = hire(s, 'shops')!;
    expect(s.cash).toBe(cash);
  }
  expect(s).toEqual({ ...copy, cash: 0, team: { services: 0, shops: 3, runway: 0 }, stats: { ...copy.stats, bought: 3, team: 3 } });
});

test('recruter est refusé à l’aérodrome, sans argent, et avec une caisse illisible', () => {
  const small = testState({}, 1e9);
  expect(teamOpen(small)).toBe(false);
  expect(hire(small, 'services')).toBeNull();
  expect(teamOpen(at())).toBe(true);
  for (const cash of [0, 99.99, NaN]) expect(hire(at({}, {}, cash), 'services')).toBeNull();
  expect(hire(at({}, {}, 100), 'services')).not.toBeNull();
});

test('le gain annoncé est exactement le revenu gagné, même nul', () => {
  const s = at({ services: 1 }, { vending: 3 });
  for (const id of ['services', 'shops', 'runway'] as TeamId[]) {
    expect(computeFlow(hire(s, id)!).income).toBeCloseTo(computeFlow(s).income + teamGain(s, id), 9);
  }
  expect(teamGain(at(), 'services') * 60).toBeCloseTo(30 + 4, 9);
  // aucune boutique ouverte, ou des avions déjà pleins
  expect(teamGain(at(), 'shops')).toBe(0);
  expect(teamGain(at({}, { checkin: 9, baggage: 9, gate: 9 }), 'services')).toBe(0);
});

test('l’équipe suit le joueur dans l’aéroport suivant', () => {
  const s: GameState = { ...at({ services: 2, runway: 4 }, { checkin: 2, baggage: 2, gate: 2 }), earnedHere: 1000 };
  const after = move(s)!;
  expect(after.airport).toBe('national');
  expect(after.team).toEqual({ services: 2, shops: 0, runway: 4 });
  expect(boostOf(after, 'plane')).toBe(3);
});

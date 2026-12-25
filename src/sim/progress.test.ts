import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { buy, canMove, computeFlow, createState, goalProgress, move, offline, offlineCap, tick } from './index.ts';
import type { GameState } from './index.ts';

const NOW = 1_800_000_000_000;
const playedState = (): GameState => ({
  ...createState(NOW), cash: 1234.5, earnedHere: 5000, earnedTotal: 5000, pax: 321, flights: 45, playedSec: 600, tutorialStep: 3,
  levels: { checkin: 12, baggage: 11, gate: 10, vending: 4, tourism: 9 },
});
const s = playedState();
const { goal, goalServiceLevel } = AIRPORTS.aerodrome;
const ready = (): GameState => ({
  ...s, cash: 5000, earnedHere: goal, earnedTotal: goal,
  levels: { ...s.levels, checkin: goalServiceLevel, baggage: goalServiceLevel, gate: goalServiceLevel },
});

test('nouvelle partie : niveaux et argent de départ, compteurs à zéro', () => {
  const n = createState(NOW);
  expect(n.airport).toBe('aerodrome');
  expect(n.cash).toBe(AIRPORTS.aerodrome.startCash);
  expect(n.lastSeen).toBe(NOW);
  for (const e of AIRPORTS.aerodrome.elements) expect(n.levels[e.id]).toBe(e.startLevel);
  expect([n.earnedHere, n.earnedTotal, n.pax, n.flights, n.playedSec, n.tutorialStep]).toEqual([0, 0, 0, 0, 0, 0]);
});

test('un grand pas vaut plusieurs petits', () => {
  const big = tick(s, 60), f = computeFlow(s);
  let small = s; for (let i = 0; i < 600; i++) small = tick(small, 0.1);
  for (const k of ['cash', 'earnedHere', 'earnedTotal', 'pax', 'flights', 'playedSec', 'lastSeen'] as const) expect(small[k] / big[k]).toBeCloseTo(1, 9);
  expect(big.pax - s.pax).toBeCloseTo(f.departures + f.arrivals, 9);
  expect(big.flights - s.flights).toBeCloseTo(f.flights, 9);
});

test('durée nulle, négative ou illisible : rien ne change', () => {
  for (const dt of [0, -5, NaN, Infinity, -Infinity]) expect(tick(s, dt)).toEqual(s);
  expect(Number.isFinite(tick(s, 1e12).cash)).toBe(true);
});

test('8 h d’absence = 8 h de jeu sans rien toucher', () => {
  const away = offline(s, s.lastSeen + 28_800_000);
  let live = s; for (let i = 0; i < 288_000; i++) live = tick(live, 0.1);
  expect(away.state.cash / live.cash).toBeCloseTo(1, 6);
  expect(away.report.pax / (live.pax - s.pax)).toBeCloseTo(1, 6);
  expect(away.report.capped).toBe(false);
});

test('au-delà de 8 h, le gain est plafonné', () => {
  const { state, report } = offline(s, s.lastSeen + 3 * 86_400_000);
  expect(report.awaySec).toBe(3 * 86_400);
  expect(report.countedSec).toBe(offlineCap(createState(0)));
  expect(report.capped).toBe(true);
  expect(state.cash).toBeCloseTo(s.cash + computeFlow(s).income * 28_800, 4);
  expect(state.lastSeen).toBe(s.lastSeen + 3 * 86_400_000);
  // l'absence n'est pas du temps de jeu
  expect(state.playedSec).toBe(s.playedSec);
});

test('horloge reculée : rien gagné, rien perdu', () => {
  const r = offline(s, s.lastSeen - 1e9);
  expect(r.state).toEqual({ ...s, lastSeen: s.lastSeen - 1e9 });
  expect(r.report).toEqual({ awaySec: 0, countedSec: 0, cash: 0, pax: 0, flights: 0, capped: false, bought: 0, moves: 0, wings: 0, miles: 0, double: 0 });
});

test('horloge ou date illisible : la partie reste intacte', () => {
  for (const now of [NaN, Infinity]) expect(offline(s, now).state).toEqual(s);
  const lost = offline({ ...s, lastSeen: NaN }, NOW);
  expect(lost.state).toEqual({ ...s, lastSeen: NOW });
  expect(lost.report.countedSec).toBe(0);
});

test('objectif : avancement borné à 1, déménagement seulement avec tous les services au niveau', () => {
  expect(goalProgress({ ...s, earnedHere: goal / 4 })).toBeCloseTo(0.25, 9);
  expect(goalProgress({ ...s, earnedHere: goal * 5 })).toBe(1);
  expect(canMove(ready())).toBe(true);
  expect(canMove({ ...ready(), earnedHere: goal - 1 })).toBe(false);
  expect(canMove({ ...ready(), levels: { ...ready().levels, gate: goalServiceLevel - 1 } })).toBe(false);
  expect(move({ ...ready(), earnedHere: goal - 1 })).toBeNull();
});

test('déménager : niveaux du nouvel aéroport, argent de vente, total conservé', () => {
  const before = ready(), copy = structuredClone(before), after = move(before)!;
  expect(after.airport).toBe('regional');
  expect(after.cash).toBeCloseTo(AIRPORTS.regional.startCash + AIRPORTS.aerodrome.saleShare * 5000, 9);
  expect(after.levels).toEqual(Object.fromEntries(AIRPORTS.regional.elements.map((e) => [e.id, e.startLevel])));
  expect(after.earnedHere).toBe(0);
  for (const k of ['earnedTotal', 'pax', 'flights', 'playedSec', 'lastSeen', 'tutorialStep'] as const) expect(after[k]).toBe(before[k]);
  expect(before).toEqual(copy);
});

test('déménager garde le boost payé en Miles, et les records ne redescendent jamais', () => {
  const s = { ...ready(), boost: 5000, miles: 7 }, after = move({ ...s, stats: { ...s.stats, airports: 4, shops: 5 } })!;
  expect(after).toMatchObject({ boost: 5000, miles: 7, stats: { airports: 4, shops: 5 } });
  expect(buy({ ...after, cash: 1e12 }, 'vending', 1)!.stats).toMatchObject({ airports: 4, shops: 5 });
});

test('d’un aéroport au suivant jusqu’au mégahub, le dernier', () => {
  const full = (r: GameState): GameState => {
    const { goal, goalServiceLevel, elements } = AIRPORTS[r.airport];
    return { ...r, earnedHere: goal, levels: Object.fromEntries(elements.map((e) => [e.id, goalServiceLevel])) };
  };
  let at = createState(NOW);
  for (const [i, id] of (['regional', 'national', 'international', 'hub', 'megahub'] as const).entries()) {
    at = move(full(at))!;
    expect(at.airport).toBe(id);
    expect(at.levels).toEqual(Object.fromEntries(AIRPORTS[id].elements.map((e) => [e.id, e.startLevel])));
    expect(at.stats.airports).toBe(i + 2);
  }
  // dernier aéroport : l'objectif se remplit, sans suite
  const end = full(at);
  expect(goalProgress(end)).toBe(1);
  expect(canMove(end)).toBe(false);
  expect(move(end)).toBeNull();
});

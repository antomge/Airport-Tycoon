import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { alertOf, buy, canMove, computeFlow, costOf, createState, move, playBot, tick } from './index.ts';
import type { AirportId, BotOptions, ElementId, GameState } from './index.ts';

interface Step { at: number; id: ElementId | null; count: number; state: GameState; income: number }
function record(o: BotOptions) {
  const steps: Step[] = [];
  const result = playBot({ ...o, onStep: (state, id, count) => steps.push({ at: state.playedSec, id, count, state, income: computeFlow(state).income }) });
  const moveIndex = steps.findIndex((s) => s.id === null);
  return { result, steps, moveIndex, movedAt: steps[moveIndex]?.at ?? Infinity };
}
const short = record({ until: 'regional', decisionSec: 3 });
const long = record({ until: 'national', decisionSec: 5 });
const minutes = (sec: number) => sec / 60;

test('le rythme : premier achat et aéroport régional', () => {
  expect(short.result.firstBuySec).toBeLessThan(20);
  expect(minutes(short.result.reachedSec)).toBeGreaterThan(10.5);
  expect(minutes(short.result.reachedSec)).toBeLessThan(19.5);
});

test('le rythme jusqu’au national', () => {
  expect(minutes(long.result.reachedSec)).toBeGreaterThan(63);
  expect(minutes(long.result.reachedSec)).toBeLessThan(117);
});

test('jamais plus de 4 minutes sans achat possible', () => {
  expect(short.result.longestWaitSec).toBeLessThan(240);
  expect(long.result.longestWaitSec).toBeLessThan(240);
});

test('le rythme tient pour un joueur vif comme pour un joueur lent', () => {
  for (const decisionSec of [1, 10]) {
    const r = playBot({ until: 'national', decisionSec });
    expect(minutes(r.reachedSec), `une décision toutes les ${decisionSec} s`).toBeGreaterThan(63);
    expect(minutes(r.reachedSec), `une décision toutes les ${decisionSec} s`).toBeLessThan(117);
  }
});

test('un joueur distrait atteint le régional en moins de deux fois la durée visée', () => {
  const r = playBot({ until: 'regional', decisionSec: 3, careless: true });
  expect(minutes(r.reachedSec)).toBeLessThan(30);
  expect(r.longestWaitSec).toBeLessThan(240);
});

test('le robot n’agit jamais plus vite que son temps de décision', () => {
  for (const { steps } of [short, long]) {
    const buys = steps.filter((s) => s.id);
    const gaps = buys.slice(1).map((s, i) => s.at - buys[i]!.at);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(steps === short.steps ? 3 : 5);
    expect(buys.every((s) => s.state.cash >= 0)).toBe(true);
  }
});

test('les 2 premières minutes sont pleines d’achats', () => {
  const early = short.steps.filter((s) => s.at <= 120);
  expect(early.length).toBeGreaterThanOrEqual(20);
  // le tout premier achat fait passer plus de monde
  expect(computeFlow(early[0]!.state).departures).toBeGreaterThan(6);
});

test('boutiques et avions ouvrent un par un, assez tôt pour servir', () => {
  const openings = (airport: AirportId, from: number, to: number) => {
    const at: Partial<Record<ElementId, number>> = {};
    for (const s of long.steps) if (s.id && s.state.airport === airport && s.state.levels[s.id] === s.count) at[s.id] ??= (s.at - from) / (to - from);
    return AIRPORTS[airport].elements.filter((e) => e.startLevel === 0).map((e) => at[e.id] ?? Infinity).sort((a, b) => a - b);
  };
  expect(openings('aerodrome', 0, long.movedAt).every((t) => t < 0.75)).toBe(true);
  const regional = openings('regional', long.movedAt, long.result.reachedSec);
  expect(regional).toHaveLength(4);
  expect(regional.at(-1)).toBeLessThan(0.75);
  // au moins 5 % de la durée de l'aéroport entre deux ouvertures
  regional.slice(1).forEach((t, i) => expect(t - regional[i]!).toBeGreaterThan(0.05));
});

test('le goulot se déplace : chaque service du circuit compte, aucun n’accapare la partie', () => {
  for (const airport of ['aerodrome', 'regional'] as const) {
    const steps = long.steps.filter((s) => s.state.airport === airport), time: Partial<Record<ElementId, number>> = {};
    let total = 0;
    steps.slice(1).forEach((next, i) => {
      const s = steps[i]!, id = computeFlow(s.state).bottleneck!;
      time[id] = (time[id] ?? 0) + next.at - s.at;
      total += next.at - s.at;
    });
    for (const id of AIRPORTS[airport].departures) {
      expect((time[id] ?? 0) / total, `${airport} ${id}`).toBeGreaterThan(0.08);
      expect((time[id] ?? 0) / total, `${airport} ${id}`).toBeLessThan(0.5);
    }
  }
});

test('l’alerte est un événement : rare, vite réglée, et la régler n’en allume pas une autre', () => {
  // Un joueur attentif : il répare l'alerte dès qu'il peut, sinon il achète le moins cher.
  let s = createState(0), alert: ElementId | null = null, since = 0, shown = 0, chained = 0;
  const lengths: number[] = [];
  const look = () => {
    const now = alertOf(s, computeFlow(s), alert);
    if (now === alert) return;
    if (alert) { lengths.push(s.playedSec - since); if (now) chained++; }
    since = s.playedSec;
    alert = now;
  };
  while (s.playedSec < 90 * 60) {
    if (canMove(s)) { s = move(s)!; alert = null; }
    look();
    const ids = AIRPORTS[s.airport].elements.map((e) => e.id);
    const id = alert ?? ids.reduce((a, b) => (costOf(s, b, 1) < costOf(s, a, 1) ? b : a));
    s = buy(s, id, 1) ?? s;
    look();
    if (alert) shown += 3;
    s = tick(s, 3);
  }
  expect(s.airport).toBe('regional');
  expect(shown / s.playedSec).toBeLessThan(0.1);
  expect(lengths.length).toBeGreaterThanOrEqual(5);
  expect(lengths.length).toBeLessThanOrEqual(15);
  expect(chained).toBeLessThanOrEqual(1);
  expect(Math.max(...lengths)).toBeLessThan(150);
});

test('déménager n’est jamais une perte : le revenu dépasse l’ancien en moins de 2 minutes', () => {
  const { steps, moveIndex, movedAt } = long;
  const before = steps[moveIndex - 1]!.income;
  const after = steps.filter((s) => s.at <= movedAt + 120).at(-1)!.income;
  expect(after).toBeGreaterThan(before * 1.5);
});

import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { WING_UNIT } from '../content/envol.ts';
import { TEAM } from '../content/team.ts';
import { alertOf, buy, canMove, collect, computeFlow, costOf, countFor, createState, gainOf, hire, isTeam, move, play, teamCost, teamOpen, tick } from './index.ts';
import type { AirportId, BuyId, ElementId, GameState } from './index.ts';
import { openings, record, VISITS } from './fixture.ts';
import type { Step } from './fixture.ts';

// Sans lâcher le jeu : jusqu'au premier Envol conseillé, et au retour à l'international.
const long = record({ until: 0.75, decisionSec: 5, envol: true });
const byTen = record({ until: 0.67, decisionSec: 5, bulk: true, envol: true });
const BIG = ['regional', 'national', 'international'] as const;
const arrivalAt = (airport: AirportId): GameState => long.steps.find((s) => !s.id && s.state.airport === airport)!.state;

/** L'arrivée au grand hub ou au mégahub d'un joueur qui passe cinq fois par jour, mesurée sur une partie entière : ses Ailes, son équipe, sa caisse. */
function landing(airport: 'hub' | 'megahub'): GameState {
  const from = airport === 'hub' ? 'international' : 'hub', { goal, goalServiceLevel, elements } = AIRPORTS[from];
  const [wings, cash, level] = airport === 'hub' ? [73, 1.6e28, 43] : [3.7e13, 4.2e51, 91];
  const s = move({
    ...createState(0), airport: from, wings, earnedTotal: wings ** 2 * WING_UNIT, earnedHere: goal, seed: 77,
    levels: Object.fromEntries(elements.map((e) => [e.id, goalServiceLevel])), team: { services: level, shops: level, runway: Math.round(level * 0.6) },
  })!;
  return { ...s, cash };
}

/** Ce qu'a coûté un achat, d'après l'état qui le suit. */
function paid({ id, count, state: s }: Step): number {
  if (isTeam(id!)) return teamCost({ ...s, team: { ...s.team, [id]: s.team[id] - 1 } }, id);
  return costOf({ ...s, levels: { ...s.levels, [id!]: s.levels[id!]! - count } }, id!, count);
}

test('boutiques et avions ouvrent un par un, assez tôt pour servir', () => {
  const at = (airport: AirportId, game = long) => {
    const from = game.arrival(airport), opened = openings(game.inside(airport)).map((s) => (s.at - from) / (game.leaving(airport) - from));
    expect(opened, airport).toHaveLength(AIRPORTS[airport].elements.filter((e) => e.startLevel === 0).length);
    return opened;
  };
  expect(at('aerodrome').every((t) => t < 0.75)).toBe(true);
  for (const game of [long, byTen]) for (const airport of BIG) {
    const opened = at(airport, game);
    expect(opened.at(-1), airport).toBeLessThan(0.75);
    // au moins 5 % de la durée de l'aéroport entre deux ouvertures
    opened.slice(1).forEach((t, i) => expect(t - opened[i]!, airport).toBeGreaterThan(0.05));
  }
});

test('le goulot se déplace : chaque service du circuit compte, aucun n’accapare la partie', () => {
  for (const airport of ['aerodrome', ...BIG] as const) {
    const steps = long.inside(airport), time: Partial<Record<ElementId, number>> = {};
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

test.each(['hub', 'megahub'] as const)('premier séjour, %s : tout s’ouvre un par un, chaque service compte à son tour, chaque visite est occupée', (airport) => {
  const { elements, departures } = AIRPORTS[airport], from = landing(airport), fresh = elements.filter((e) => e.startLevel === 0).length;
  const time: Partial<Record<ElementId, number>> = {};
  const games = [{}, { bulk: true, events: true }, { visits: VISITS }].map((o) => record({ until: 6, decisionSec: 5, envol: true, from, ...o }, (s) => s.stats.takeoffs > 0));
  for (const game of games) {
    // le premier séjour finit par un Envol ; les achats, avec ce qui est ouvert et quand
    const steps = game.inside(airport), ends = game.leaving(airport), opened = openings(steps).map((s) => s.at / ends);
    expect(ends).toBeLessThan(5 * 1440);
    expect(ends).toBeGreaterThan(1440 * 0.75);
    expect(opened).toHaveLength(fresh);
    expect(opened.at(-1)).toBeLessThan(0.92);
    let total = 0;
    const share: typeof time = {};
    steps.slice(1).forEach((next, i) => {
      const s = steps[i]!, id = computeFlow(s.state).bottleneck!;
      share[id] = (share[id] ?? 0) + next.at - s.at;
      total += next.at - s.at;
    });
    for (const id of departures) time[id] = (time[id] ?? 0) + (share[id] ?? 0) / total / games.length;
  }
  // en moyenne sur trois façons de jouer : à ces hauteurs, un achat de plus ou de moins change l'ordre des goulots
  for (const id of departures) {
    expect(time[id], id).toBeGreaterThan(0.02);
    expect(time[id], id).toBeLessThan(0.4);
  }
  const visits: Step[][] = [], calm = games[2]!;
  for (const s of calm.inside(airport)) { const visit = visits.at(-1); if (visit && s.at - visit[0]!.at < 10) visit.push(s); else visits.push([s]); }
  expect(visits.length).toBeGreaterThanOrEqual(10);
  for (const [i, visit] of visits.entries()) {
    expect(openings(visit).length).toBeLessThanOrEqual(2);
    // une visite creuse, le temps qu'un gros achat mûrisse, mais jamais deux de suite
    if (i > 0 && visits[i - 1]![0]!.at < calm.leaving(airport)) expect(visit.length + visits[i - 1]!.length).toBeGreaterThanOrEqual(12);
  }
});

test.each(['aerodrome', 'national', 'international', 'hub', 'megahub'] as const)('l’alerte est un événement : rare, vite réglée, et la régler n’en allume pas une autre (départ : %s)', (from) => {
  // Un joueur attentif : il répare l'alerte dès qu'il peut, sinon il achète le moins cher.
  const far = from === 'hub' || from === 'megahub';
  let s = from === 'aerodrome' ? createState(0) : far ? landing(from) : arrivalAt(from), alert: ElementId | null = null, since = 0, shown = 0, chained = 0;
  const lengths: number[] = [], start = s.playedSec;
  const look = () => {
    const now = alertOf(s, computeFlow(s), alert);
    if (now === alert) return;
    if (alert) { lengths.push(s.playedSec - since); if (now) chained++; }
    since = s.playedSec;
    alert = now;
  };
  const price = (id: BuyId) => (isTeam(id) ? teamCost(s, id) : costOf(s, id, 1));
  while (s.playedSec - start < 90 * 60) {
    if (canMove(s)) { s = move(s)!; alert = null; }
    look();
    const ids: BuyId[] = [...AIRPORTS[s.airport].elements.map((e) => e.id), ...(teamOpen(s) ? Object.values(TEAM).map((t) => t.id) : [])];
    const id: BuyId = alert ?? ids.reduce((a, b) => (price(b) < price(a) ? b : a));
    s = (isTeam(id) ? hire(s, id) : buy(s, id, 1)) ?? s;
    look();
    if (alert) shown += 3;
    s = tick(s, 3);
  }
  if (alert) lengths.push(s.playedSec - since);
  expect(s.airport).toBe(from === 'aerodrome' ? 'regional' : from);
  expect(shown / (s.playedSec - start)).toBeLessThan(0.1);
  // les services des deux derniers aéroports avancent presque ensemble : l'alerte peut ne jamais s'allumer
  if (!far) expect(lengths.length).toBeGreaterThanOrEqual(5);
  expect(lengths.length).toBeLessThanOrEqual(15);
  expect(chained).toBeLessThanOrEqual(1);
  expect(Math.max(0, ...lengths)).toBeLessThan(150);
});

test('l’international démarre fort, puis dure : un Envol conseillé après une longue étape, et un retour deux fois plus court', () => {
  const steps = long.inside('international'), from = long.arrival('international'), within = (min: number) => steps.filter((s) => s.at <= from + min);
  const before = long.steps.filter((s) => s.at <= from && s.state.airport === 'national').at(-1)!;
  expect(within(2).length).toBeGreaterThanOrEqual(15);
  expect(within(2).at(-1)!.income / before.income).toBeGreaterThan(1.5);
  // jamais plus de 4 minutes sans achat pendant la première heure
  const early = within(60);
  expect(Math.max(early[0]!.at - from, ...early.slice(1).map((s, i) => s.at - early[i]!.at))).toBeLessThan(4);
  // aussi long que tout ce qui précède, à peu de chose près
  expect(long.leaving('international') - from).toBeGreaterThan(0.8 * from);
  expect(long.leaving('international') - from).toBeLessThan(2 * from);
  expect(long.arrival('international', 1) - long.leaving('international')).toBeLessThan(from / 2);
});

test('l’équipe est un vrai choix : tôt au régional, puis régulière, sans jamais prendre toute la place', () => {
  for (const airport of BIG) {
    const steps = long.inside(airport), from = long.arrival(airport), lasts = long.leaving(airport) - from, hires = steps.filter((s) => isTeam(s.id!));
    expect((hires[0]!.at - from) / lasts, airport).toBeLessThan(0.5);
    // part de l'argent dépensé : ni oubliée, ni toujours le meilleur choix
    const spent = (some: Step[]) => some.reduce((sum, s) => sum + paid(s), 0), share = spent(hires) / spent(steps);
    expect(share, airport).toBeGreaterThan(0.05);
    expect(share, airport).toBeLessThan(0.3);
    // après le premier, jamais plus du quart de l'étape sans recruter
    hires.slice(1).forEach((s, i) => expect((s.at - hires[i]!.at) / lasts, airport).toBeLessThan(0.25));
    // les trois responsables servent
    for (const { id } of Object.values(TEAM)) expect(hires.filter((s) => s.id === id).length / hires.length, `${airport} ${id}`).toBeGreaterThan(0.15);
  }
});

test('les petites actions rapportent entre +25 % et +50 % à qui les fait toutes, avec ou sans équipe', () => {
  for (const level of [0, 1]) for (const seed of [1, 77, 900_000_000]) {
    const start: GameState = { ...arrivalAt('regional'), seed, team: { services: level, shops: level, runway: level } };
    let done = start;
    // le joueur met 3 secondes à toucher l'action
    while (done.playedSec < start.playedSec + 36_000) done = done.event ? collect(play(done, 3))!.state : play(done, done.nextEvent);
    const none = play(start, done.playedSec - start.playedSec), ratio = (done.cash - start.cash) / (none.cash - start.cash);
    expect(ratio, `équipe ${level}, graine ${seed}`).toBeGreaterThan(1.25);
    expect(ratio, `équipe ${level}, graine ${seed}`).toBeLessThan(1.5);
  }
});

test('à l’arrivée au régional, « Max » sur la Sûreté dépense tout, et son gain annoncé reste le vrai', () => {
  // L'Enregistrement limite juste après : 16 niveaux pour le gain d'un seul. Le joueur l'a voulu ainsi (26/12/2026) : « juste le max possible avec l'argent que j'ai ».
  const s = arrivalAt('regional'), most = countFor(s, 'security', 'max');
  expect(computeFlow(s).bottleneck).toBe('security');
  expect(most).toBeGreaterThan(10);
  expect(costOf(s, 'security', most)).toBeLessThanOrEqual(s.cash);
  expect(costOf(s, 'security', most + 1)).toBeGreaterThan(s.cash);
  expect(gainOf(s, 'security', most)).toBe(gainOf(s, 'security', 1));
});

test('les montants restent très loin des limites des nombres, même des mois après l’objectif', () => {
  for (const airport of [...BIG, 'hub', 'megahub'] as const) {
    const far = airport === 'hub' || airport === 'megahub', { elements } = AIRPORTS[airport];
    // bien plus d'Ailes qu'on n'en gagne en un mois
    const s: GameState = { ...(far ? landing(airport) : arrivalAt(airport)), wings: far ? 1e30 : 1e6, levels: Object.fromEntries(elements.map((e) => [e.id, 1000])), team: { services: 100, shops: 100, runway: 100 } };
    for (const e of elements) expect(costOf(s, e.id, 100), e.id).toBeLessThan(1e150);
    for (const { id } of Object.values(TEAM)) expect(teamCost(s, id), id).toBeLessThan(1e150);
    expect(tick(s, 365 * 86_400).cash).toBeLessThan(1e150);
  }
});

import { expect, test } from 'vitest';
import { computeFlow, playBot } from './index.ts';
import type { AirportId } from './index.ts';
import { openings, record, VISITS } from './fixture.ts';
import type { Step } from './fixture.ts';

const short = record({ until: 'regional', decisionSec: 3 });
const long = record({ until: 'international', decisionSec: 5 });
const active = record({ until: 'international', decisionSec: 5, events: true });
const visits = record({ until: 'international', decisionSec: 5, visits: VISITS });
const activeVisits = record({ until: 'international', decisionSec: 5, visits: VISITS, events: true });
const minutes = (sec: number) => sec / 60, hours = (sec: number) => sec / 3600;
/** plus long moment de jeu sans achat, en minutes */
const longestWait = (steps: Step[]) => Math.max(...steps.slice(1).map((s, i) => s.played - steps[i]!.played));

test('le rythme : premier achat et aéroport régional', () => {
  expect(short.result.firstBuySec).toBeLessThan(20);
  expect(minutes(short.result.reachedSec)).toBeGreaterThan(10.5);
  expect(minutes(short.result.reachedSec)).toBeLessThan(19.5);
});

test('le rythme jusqu’au national, avec ou sans les petites actions', () => {
  for (const { arrival } of [long, active]) {
    expect(arrival('national')).toBeGreaterThan(63);
    expect(arrival('national')).toBeLessThan(117);
  }
});

test('jamais plus de 4 minutes sans achat possible, y compris pendant la première heure du national', () => {
  expect(short.result.longestWaitSec).toBeLessThan(240);
  for (const { steps, arrival } of [long, active]) expect(longestWait(steps.filter((s) => s.at < arrival('national') + 60))).toBeLessThan(4);
});

test('le rythme tient pour un joueur vif comme pour un joueur lent', () => {
  for (const bulk of [false, true]) for (const decisionSec of [1, 10]) {
    const r = playBot({ until: 'national', decisionSec, bulk }), who = `une décision toutes les ${decisionSec} s${bulk ? ', par ×10' : ''}`;
    expect(minutes(r.reachedSec), who).toBeGreaterThan(63);
    expect(minutes(r.reachedSec), who).toBeLessThan(117);
  }
});

test('un joueur distrait met moins de deux fois la durée visée', () => {
  const { result, arrival } = record({ until: 'national', decisionSec: 3, careless: true });
  expect(arrival('regional')).toBeLessThan(30);
  expect(minutes(result.reachedSec)).toBeLessThan(180);
  expect(result.longestWaitSec).toBeLessThan(240);
});

test('un joueur qui achète toujours en « Max » met moins de deux fois la durée visée, sur les trois aéroports', () => {
  const { result, arrival } = record({ until: 'national', decisionSec: 5, max: true });
  expect(arrival('regional')).toBeLessThan(30);
  expect(minutes(result.reachedSec)).toBeLessThan(180);
  expect(hours(playBot({ until: 'international', decisionSec: 5, max: true, visits: VISITS }).reachedSec)).toBeLessThan(96);
});

test('l’objectif du national est atteint au jour 1 à 2 par un joueur qui passe 5 fois par jour', () => {
  for (const { result } of [visits, activeVisits]) {
    expect(hours(result.reachedSec)).toBeGreaterThan(24 * 0.7);
    expect(hours(result.reachedSec)).toBeLessThan(48 * 1.3);
  }
  // une étape longue, même pour qui ne lâche pas le jeu
  expect(long.result.reachedSec / 60 - long.arrival('national')).toBeGreaterThan(2 * (long.arrival('national') - long.arrival('regional')));
});

test('chaque visite au national a de quoi occuper, et ouvre une ou deux nouveautés, jamais tout d’un coup', () => {
  for (const { inside, result } of [visits, activeVisits]) {
    const byVisit: Step[][] = [];
    for (const s of inside('national')) {
      const visit = byVisit.at(-1);
      if (visit && s.at - visit[0]!.at < 10) visit.push(s); else byVisit.push([s]);
    }
    // la dernière visite trouve l'objectif déjà rempli
    const all = byVisit.filter((visit) => visit[0]!.at < minutes(result.reachedSec));
    expect(all.length).toBeGreaterThanOrEqual(5);
    for (const visit of all) {
      // en moyenne un achat toutes les 30 secondes
      expect(visit.length).toBeGreaterThanOrEqual(16);
      expect(openings(visit).length).toBeLessThanOrEqual(2);
    }
    expect(openings(inside('national'))).toHaveLength(6);
  }
});

test('le robot n’agit jamais plus vite que son temps de décision', () => {
  for (const { steps } of [short, long]) {
    const buys = steps.filter((s) => s.id);
    const gaps = buys.slice(1).map((s, i) => s.state.playedSec - buys[i]!.state.playedSec);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(steps === short.steps ? 3 : 5);
    expect(buys.every((s) => s.state.cash >= 0)).toBe(true);
  }
});

test('les premières minutes de chaque aéroport sont pleines d’achats', () => {
  const early = short.steps.filter((s) => s.at <= 2);
  expect(early.length).toBeGreaterThanOrEqual(20);
  // le tout premier achat fait passer plus de monde
  expect(computeFlow(early[0]!.state).departures).toBeGreaterThan(6);
  const during = (airport: AirportId, min: number) => long.inside(airport).filter((s) => s.at <= long.arrival(airport) + min).length;
  for (const airport of ['regional', 'national'] as const) expect(during(airport, 2), airport).toBeGreaterThanOrEqual(15);
  for (const min of [2, 10, 20]) expect(during('national', min) / during('regional', min), `${min} min`).toBeGreaterThan(0.8);
});

test('déménager n’est jamais une perte : le revenu dépasse l’ancien en moins de 2 minutes', () => {
  for (const { steps, inside } of [long, active, visits, activeVisits]) for (const airport of ['regional', 'national'] as const) {
    const i = steps.findIndex((s) => !s.id && s.state.airport === airport), moved = steps[i]!, before = steps[i - 1]!;
    const after = inside(airport).filter((s) => s.played <= moved.played + 2).at(-1)!;
    expect(after.income / before.income, airport).toBeGreaterThan(1.5);
  }
});

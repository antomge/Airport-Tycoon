import { describe, expect, test } from 'vitest';
import { RUSH_BOOST } from '../content/events.ts';
import { AWARDS } from '../content/goals.ts';
import { BOOST_FACTOR, BOOST_MAX_SEC, BOOSTS, DECORS } from '../content/market.ts';
import { buyDecor, canBoost, claimDaily, claimMission, claimStar, collect, offline, owns, play, refill, takeOff, tick, timedBoost, useBoost, wear } from './index.ts';
import type { AwardId, BoostId, DecorId, GameState } from './index.ts';
import { testState, useRoundNumbers } from './fixture.ts';

useRoundNumbers();
/** 106 $ par minute */
const state = (patch: Partial<GameState> = {}): GameState => testState({}, 100, { miles: 1000, ...patch });
const income = 106 / 60, NUMBERS = ['cash', 'earnedHere', 'earnedTotal', 'earnedRun', 'pax', 'flights', 'playedSec', 'lastSeen'] as const;

describe('revenus multipliés pour un temps', () => {
  test('rush et boost se multiplient tant qu’ils durent ensemble', () => {
    expect([RUSH_BOOST, BOOST_FACTOR]).toEqual([2, 2]);
    expect([{}, { rush: 1 }, { boost: 1 }, { rush: 1, boost: 1 }].map((s) => timedBoost(state(s)))).toEqual([1, 2, 2, 4]);
    // sur une minute : 20 s à ×4, 20 s à ×2, 20 s normales = 140 secondes de revenu, quel que soit celui qui finit d'abord
    for (const [rush, boost] of [[20, 40], [40, 20]] as const) {
      const after = tick(state({ rush, boost }), 60);
      expect(after.cash - 100).toBeCloseTo(income * 140, 9);
      expect([after.rush, after.boost]).toEqual([0, 0]);
      // plus d'argent, pas plus de monde
      expect(after.pax).toBeCloseTo(14, 9);
    }
    // ils finissent ensemble, ou après le pas
    expect(tick(state({ rush: 30, boost: 30 }), 60).cash - 100).toBeCloseTo(income * (4 * 30 + 30), 9);
    expect(tick(state({ rush: 90, boost: 200 }), 60)).toMatchObject({ rush: 30, boost: 140 });
  });

  test('un grand pas vaut plusieurs petits, quand le rush et le boost finissent à des moments différents', () => {
    const crew = { airport: 'regional', team: { services: 1, shops: 1, runway: 1 } } as const;
    for (const s of [state({ rush: 47.3, boost: 911.7 }), state({ rush: 800, boost: 33.3 }), state({ ...crew, rush: 12, boost: 650, seed: 99 }), state({ ...crew, boost: 1799.9, seed: 5, event: { kind: 'rush', left: 4 } })]) {
      const big = play(s, 1800);
      for (const step of [0.1, 7.5, 450]) {
        let small = s;
        for (let i = 0; i < Math.round(1800 / step); i++) small = play(small, step);
        for (const k of NUMBERS) expect(small[k] / big[k], k).toBeCloseTo(1, 6);
        for (const k of ['rush', 'boost', 'nextEvent'] as const) expect(small[k], k).toBeCloseTo(big[k], 6);
      }
    }
  });

  test('2 h de boost pendant une absence, plafonnée ou non : exactement 2 h de plus', () => {
    const s = state({ boost: 7200 }), hours = (away: number, from = s) => offline(from, from.lastSeen + away * 3_600_000);
    // 8 heures payées au plus, dont 2 doublées
    for (const [away, paid] of [[8, 10], [30, 10], [3, 5], [1, 2]] as const) expect(hours(away).report.cash / (income * 3600), `${away} h`).toBeCloseTo(paid, 9);
    expect(hours(30).state.boost).toBe(0);
    expect(hours(1).state.boost).toBeCloseTo(3600, 6);
    // avec 20 secondes de rush par-dessus : 20 × 2 × 2, donc 40 secondes de plus que le boost seul
    expect(hours(8, state({ boost: 7200, rush: 20 })).report.cash / income).toBeCloseTo(10 * 3600 + 40, 6);
    // au maximum acheté d'avance, rien ne se perd au plafond
    expect(hours(30, state({ boost: BOOST_MAX_SEC })).report.cash / (income * 3600)).toBeCloseTo(16, 9);
    // et l'absence vaut toujours le même temps passé jeu ouvert
    let live = state({ boost: 7200, nextEvent: 1e9 });
    for (let i = 0; i < 480; i++) live = tick(live, 60);
    expect(live.cash / hours(8).state.cash).toBeCloseTo(1, 9);
  });
});

describe('boosts', () => {
  test('revenus doublés : le temps s’ajoute, jusqu’au maximum, sans jamais en gaspiller', () => {
    const { miles, sec } = BOOSTS.double;
    let s = state({ boost: 100 });
    s = useBoost(s, 'double')!.state;
    expect(s).toMatchObject({ boost: 100 + sec, miles: 1000 - miles });
    // un boost qui dépasserait le maximum serait payé pour rien
    expect(useBoost(state({ boost: BOOST_MAX_SEC - sec + 1 }), 'double')).toBeNull();
    expect(useBoost(state({ boost: BOOST_MAX_SEC - sec }), 'double')!.state.boost).toBe(BOOST_MAX_SEC);
  });

  test('revenus tout de suite : la somme annoncée, comptée une fois partout, sans rush ni boost', () => {
    const { miles, sec } = BOOSTS.warp;
    for (const patch of [{}, { rush: 30, boost: 500 }]) {
      const s = state({ ...patch, earnedHere: 5, earnedRun: 6, earnedTotal: 7 }), { state: after, cash } = useBoost(s, 'warp')!;
      expect(cash).toBeCloseTo(income * sec, 9);
      expect(after).toEqual({ ...s, miles: 1000 - miles, cash: 100 + cash, earnedHere: 5 + cash, earnedRun: 6 + cash, earnedTotal: 7 + cash });
    }
  });

  test('VIP : il arrive tout de suite, sauf si une action attend déjà', () => {
    const s = state({ nextEvent: 33 }), { state: after, cash } = useBoost(s, 'vip')!;
    expect(cash).toBe(0);
    expect(after).toEqual({ ...s, miles: 1000 - BOOSTS.vip.miles, event: { kind: 'vip', left: 20 } });
    expect(collect(after)!.cash).toBeCloseTo(income * 120, 9);
    // la prochaine action n'est ni avancée ni perdue
    expect(play(after, 20).nextEvent).toBe(33);
    expect(useBoost(after, 'vip')).toBeNull();
    expect(useBoost(state({ event: { kind: 'bag', left: 3 } }), 'vip')).toBeNull();
  });

  test('jamais à crédit', () => {
    for (const id of Object.keys(BOOSTS) as BoostId[]) {
      const { miles } = BOOSTS[id];
      expect(useBoost(state({ miles }), id)!.state.miles).toBe(0);
      for (const short of [miles - 1, 0, NaN]) expect([canBoost(state({ miles: short }), id), useBoost(state({ miles: short }), id)]).toEqual([false, null]);
    }
  });
});

describe('décorations', () => {
  test('acheter porte aussitôt, une seule fois ; changer ensuite est gratuit', () => {
    let s = buyDecor(state({ miles: DECORS.sunset.miles + DECORS.coral.miles }), 'sunset')!;
    expect(s.decor).toEqual({ owned: ['sunset'], livery: 'sunset', style: 'original' });
    expect(buyDecor(s, 'sunset')).toBeNull();
    s = buyDecor(s, 'coral')!;
    expect(s).toMatchObject({ miles: 0, decor: { owned: ['sunset', 'coral'], livery: 'sunset', style: 'coral' } });
    s = wear(wear(s, 'house')!, 'original')!;
    expect(s.decor).toEqual({ owned: ['sunset', 'coral'], livery: 'house', style: 'original' });
    expect(wear(s, 'sunset')).toMatchObject({ miles: 0, decor: { livery: 'sunset', style: 'original' } });
  });

  test('ni sans les Miles, ni ce qui est offert, ni porter ce qu’on n’a pas', () => {
    for (const { id, miles } of Object.values(DECORS)) {
      expect(owns(state(), id), id).toBe(miles === 0);
      expect(buyDecor(state({ miles: miles - 1 }), id), id).toBeNull();
      expect(buyDecor(state({ miles: NaN }), id), id).toBeNull();
      expect(wear(state(), id) === null, id).toBe(miles > 0);
    }
  });
});

test('au hasard de mille gestes : les Miles ne sont jamais négatifs, et chacun est payé une seule fois', () => {
  let seed = 3;
  const dice = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n, pick = <T>(all: T[]) => all[dice(all.length)]!;
  const boosts = Object.keys(BOOSTS) as BoostId[], decors = Object.keys(DECORS) as DecorId[], awards = Object.keys(AWARDS) as AwardId[];
  let s = refill(state({ airport: 'regional', miles: 0, earnedTotal: 1e27, earnedRun: 1e27, pax: 1e12, flights: 1e6 })), account = 0, spent = 0;
  for (let i = 0; i < 1000; i++) {
    const before = s, act = dice(7);
    if (act === 0) { const done = claimMission(s, dice(4)); if (done) { s = done.state; account += done.miles; } }
    if (act === 1) { const done = claimStar(s, pick(awards)); if (done) { s = done.state; account += done.miles; } }
    if (act === 2) { const done = claimDaily(s, 20_000 + Math.floor(i / 60)); if (done) { s = done.state; account += done.miles; } }
    if (act === 3) { const id = pick(boosts), done = useBoost(s, id); if (done) { s = done.state; account -= BOOSTS[id].miles; spent++; } }
    if (act === 4) { const id = pick(decors), done = buyDecor(s, id); if (done) { s = done; account -= DECORS[id].miles; spent++; } }
    if (act === 5) s = refill(play(s, 1 + dice(2000)));
    // l'Envol paie une mission d'argent finie : c'est le seul autre moment où les Miles bougent
    if (act === 6 && i % 50 === 0) { s = takeOff({ ...s, earnedTotal: s.earnedTotal * 4 }) ?? s; account += s.miles - before.miles; s = refill({ ...s, airport: 'regional' }); }
    expect(s.miles).toBe(account);
    expect(s.miles).toBeGreaterThanOrEqual(0);
  }
  expect(spent).toBeGreaterThan(10);
  expect(new Set(s.decor.owned).size).toBe(s.decor.owned.length);
});

import { describe, expect, test } from 'vitest';
import { AD_AWAY_SEC, AD_BOOSTS_A_DAY, BOOST_MAX_SEC, BOOSTS } from '../content/market.ts';
import { adBoost, adDouble, adGift, adsLeft, createState, move, offline, takeOff } from './index.ts';
import type { GameState } from './types.ts';

const DAY = 20_000, HOUR = 3_600_000;
const game = (more: Partial<GameState> = {}): GameState => { const s = createState(0); return { ...s, levels: { ...s.levels, checkin: 9, baggage: 9, gate: 9 }, ...more }; };

describe('revenus ×2 contre une pub', () => {
  test('comme la Boutique, sans Miles, et pas plus de fois que prévu dans la journée', () => {
    let s = game({ miles: 7 });
    for (let n = AD_BOOSTS_A_DAY; n > 0; n--) {
      expect(adsLeft(s, DAY)).toBe(n);
      const next = adBoost(s, DAY)!;
      expect(next).toMatchObject({ miles: 7, boost: BOOSTS.double.sec });
      s = { ...next, boost: 0 };
    }
    expect(adsLeft(s, DAY)).toBe(0);
    expect(adBoost(s, DAY)).toBeNull();
    // un autre jour, le compte repart
    expect(adsLeft(s, DAY + 1)).toBe(AD_BOOSTS_A_DAY);
    expect(adBoost(s, DAY + 1)!.ads).toEqual({ day: DAY + 1, count: 1 });
  });

  test('réserve pleine ou date illisible : la pub n’est pas comptée', () => {
    const s = game({ boost: BOOST_MAX_SEC - BOOSTS.double.sec + 1 });
    expect(adBoost(s, DAY)).toBeNull();
    expect(adBoost(game(), NaN)).toBeNull();
    expect(adBoost({ ...s, boost: BOOST_MAX_SEC - BOOSTS.double.sec }, DAY)!.boost).toBe(BOOST_MAX_SEC);
  });

  test('le compte du jour survit à un déménagement et à un Envol', () => {
    const ads = { day: DAY, count: 3 }, rich = game({ ads, earnedHere: 1e30, earnedTotal: 1e30, earnedRun: 1e30, levels: { checkin: 99, baggage: 99, gate: 99 } });
    expect(move(rich)!.ads).toEqual(ads);
    const far = takeOff({ ...rich, airport: 'international', levels: Object.fromEntries(Object.keys(rich.levels).map((id) => [id, 99])) });
    expect(far?.ads).toEqual(ads);
  });
});

describe('absence doublée contre une pub', () => {
  test('ajoute exactement ce que l’absence a rapporté, une seule fois', () => {
    const { state, report } = offline(game(), 3 * HOUR);
    expect(report.double).toBe(report.cash);
    const done = adDouble(state, report)!;
    expect(done.cash).toBe(report.cash);
    for (const key of ['cash', 'earnedHere', 'earnedTotal', 'earnedRun'] as const) expect(done.state[key], key).toBeCloseTo(state[key] + report.cash);
    expect(adDouble(done.state, { ...report, double: 0 })).toBeNull();
  });

  test('pas pour une absence courte, ni pour un aéroport qui ne gagne rien', () => {
    expect(offline(game(), (AD_AWAY_SEC - 1) * 1000).report.double).toBe(0);
    expect(offline(game(), AD_AWAY_SEC * 1000).report.double).toBeGreaterThan(0);
    const { state, report } = offline(game({ levels: {} }), 3 * HOUR);
    expect(adDouble(state, report)).toBeNull();
  });

  test('le pilote a changé d’aéroport : jamais plus que ce qui a été gagné dans le nouveau', () => {
    const { state, report } = offline(game(), 3 * HOUR), moved = { ...state, earnedHere: 12 };
    expect(adGift(moved, report)).toBe(12);
    expect(adDouble(moved, report)!.cash).toBe(12);
  });
});

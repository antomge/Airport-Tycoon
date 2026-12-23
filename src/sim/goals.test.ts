import { describe, expect, test } from 'vitest';
import { AWARDS, DAILY, GOALS_FROM, MISSIONS, MISSIONS_AT_ONCE } from '../content/goals.ts';
import { awardOf, buy, claimDaily, claimMission, claimStar, collect, completion, computeFlow, countOf, createState, dailyMiles, dailyReady, goalsOpen, hire, missionOf, move, offline, play, refill, rewardWaits, tick } from './index.ts';
import type { AwardId, CountId, GameState, Mission, MissionKind } from './index.ts';
import { testState, useRoundNumbers } from './fixture.ts';

useRoundNumbers();
/** 106 $, 14 passagers et 2 vols par minute ; assez gagné pour que les objectifs soient ouverts. */
const state = (patch: Partial<GameState> = {}): GameState => testState({}, 100, { earnedTotal: GOALS_FROM, earnedRun: GOALS_FROM, ...patch });
const mission = (kind: MissionKind, from: number, target: number, miles = 3): Mission => ({ kind, from, target, miles });
const SEEDS = [1, 7, 99, 4242, 91_491_940, 2_147_483_646];

describe('compteurs', () => {
  test('acheter, recruter, ouvrir, passer un palier : chaque geste compte une fois, les records ne baissent jamais', () => {
    let s = state({ cash: 1e9 });
    // du niveau 1 au niveau 26 : paliers 10 et 25
    s = buy(s, 'checkin', 25)!;
    expect(s.stats).toMatchObject({ bought: 25, milestones: 2, service: 26, shops: 0 });
    s = buy(buy(s, 'vending', 1)!, 'tourism', 9)!;
    // le record de niveau ne regarde que les services
    expect(s.stats).toMatchObject({ bought: 35, milestones: 3, service: 26, shops: 1 });
    s = buy(s, 'gate', 1)!;
    expect(s.stats.service).toBe(26);
    s = move({ ...s, earnedHere: 1000, levels: { ...s.levels, baggage: 2 } })!;
    expect(s.stats).toMatchObject({ airports: 2, service: 26, shops: 1 });
    s = hire(hire({ ...s, cash: 1e9 }, 'shops')!, 'runway')!;
    expect(s.stats).toMatchObject({ bought: 38, team: 2 });
    // une équipe offerte plus petite que le record ne l'efface pas
    expect(hire({ ...s, team: { services: 0, shops: 0, runway: 0 } }, 'shops')!.stats.team).toBe(2);
  });

  test('ce que missions et succès comptent', () => {
    const s = state({ pax: 5, flights: 6, earnedRun: 7, earnedTotal: 8, stats: { bought: 1, milestones: 2, vip: 10, rush: 20, bag: 30, takeoffs: 3, airports: 4, service: 11, shops: 12, team: 13 } });
    const all: Record<CountId, number> = { pax: 5, flights: 6, earnedRun: 7, earnedTotal: 8, events: 60, bought: 1, milestones: 2, vip: 10, rush: 20, bag: 30, takeoffs: 3, airports: 4, service: 11, shops: 12, team: 13 };
    for (const [id, value] of Object.entries(all)) expect(countOf(s, id as CountId), id).toBe(value);
    const after = collect({ ...s, event: { kind: 'bag', left: 3 } })!.state;
    expect([after.stats.bag, countOf(after, 'events')]).toEqual([31, 61]);
  });
});

describe('missions', () => {
  test('fermées tant qu’on n’a presque rien gagné ; ensuite trois sortes différentes, et plus rien ne bouge', () => {
    const early = testState({}, 100, { earnedTotal: GOALS_FROM - 1 });
    expect([goalsOpen(early), refill(early)]).toEqual([false, early]);
    for (const seed of SEEDS) {
      const s = refill(state({ seed }));
      expect(s.missions).toHaveLength(MISSIONS_AT_ONCE);
      expect(new Set(s.missions.map((m) => m.kind)).size).toBe(MISSIONS_AT_ONCE);
      expect(refill(s)).toBe(s);
      // une partie identique tire les mêmes missions
      expect(refill(state({ seed }))).toEqual(s);
    }
  });

  test('n’importe quelle graine et n’importe quel débit : une cible ronde, finie, jamais nulle', () => {
    const readable = (n: number) => (n <= 10 ? Number.isInteger(n) : n < 50 ? n % 5 === 0 : [1, 1.5, 2, 3, 5, 7.5, 10].some((k) => Math.abs(n / 10 ** Math.floor(Math.log10(n) + 1e-9) - k) < 1e-9));
    const flows: Partial<GameState>[] = [{}, { levels: {} }, { levels: { checkin: 1, tourism: 1 } }, { wings: NaN }, { wings: Infinity }, { wings: 1e200 }, { airport: 'international', levels: { ...createState(0).levels, parking: 300, checkin: 300, security: 300, customs: 300, baggage: 300, gate: 300, carousel: 300, widebody: 300, restaurant: 300 } }];
    for (const seed of [...SEEDS, 0, 0.5, -3, 1e300, NaN, Infinity]) for (const patch of flows) {
      const s = refill(state({ seed, ...patch }));
      expect(s.missions).toHaveLength(MISSIONS_AT_ONCE);
      for (const m of s.missions) {
        expect(m.target > 0 && Number.isFinite(m.target) && readable(m.target), `${m.kind} ${m.target}`).toBe(true);
        expect(Number.isFinite(m.from)).toBe(true);
      }
      expect(Number.isFinite(s.seed)).toBe(true);
    }
  });

  test('l’avancement part du moment où la mission arrive', () => {
    const m = mission('pax', 100, 50), at = (pax: number) => missionOf(state({ pax }), m);
    expect(at(100)).toEqual({ done: 0, part: 0, ready: false });
    expect(at(110)).toEqual({ done: 10, part: 0.2, ready: false });
    expect(at(150)).toEqual({ done: 50, part: 1, ready: true });
    // au-delà, la barre reste pleine ; en deçà, elle reste vide
    expect(at(9999)).toEqual({ done: 50, part: 1, ready: true });
    expect(at(0)).toEqual({ done: 0, part: 0, ready: false });
    // 212 $ : deux minutes de revenus
    const s = state({ missions: [mission('earn', GOALS_FROM, 212)] });
    expect(missionOf(tick(s, 60), s.missions[0]!).part).toBeCloseTo(0.5, 9);
    // une absence compte aussi
    expect(missionOf(offline(s, 3_600_000).state, s.missions[0]!).ready).toBe(true);
    // une cible abîmée ne bloque pas la place
    expect(missionOf(s, mission('buy', 0, 0))).toEqual({ done: 0, part: 1, ready: true });
  });

  test('une récompense, une seule ; une autre sorte prend la même place, les deux autres ne bougent pas', () => {
    for (const seed of SEEDS) {
      const s = state({ seed, pax: 500, flights: 10, miles: 7, missions: [mission('buy', 0, 5), mission('pax', 400, 100, 4), mission('flights', 0, 50)] });
      expect([claimMission(s, 0), claimMission(s, 2), claimMission(s, 3), claimMission(s, -1), claimMission(s, 0.5)]).toEqual([null, null, null, null, null]);
      const { state: after, miles } = claimMission(s, 1)!;
      expect([miles, after.miles]).toEqual([4, 11]);
      expect([after.missions[0], after.missions[2]]).toEqual([s.missions[0], s.missions[2]]);
      expect(['buy', 'pax', 'flights']).not.toContain(after.missions[1]!.kind);
      expect(claimMission(after, 1)).toBeNull();
      expect({ ...after, miles: s.miles, missions: s.missions, seed: s.seed }).toEqual(s);
    }
  });

  test('un déménagement ne rend jamais une mission impossible : elle se finit, et vite', () => {
    // 200 000 passagers par minute avant, 14 après : la mission visait 15 minutes d'avant
    const before = state({ airport: 'regional', earnedHere: 1000, pax: 1e6, levels: { checkin: 100, baggage: 100, gate: 100, tourism: 100, turboprop: 100 } });
    const s = refill(before), after = move({ ...s, airport: 'aerodrome' })!;
    expect(after.missions).toEqual(s.missions);
    // le nouvel aéroport grandit : au même niveau, tout se finit au rythme prévu
    const grown = offline({ ...after, levels: before.levels }, 86_400_000).state;
    for (const m of grown.missions) if (MISSIONS[m.kind].per) expect(missionOf(grown, m).ready, m.kind).toBe(true);
  });

  test('une mission sur trois au moins avance toute seule : jamais trois places bloquées, même sans rien toucher', () => {
    for (const seed of SEEDS) {
      let s = refill(state({ seed })), claimed = 0;
      for (let day = 0; day < 30; day++) {
        expect(s.missions.some((m) => MISSIONS[m.kind].per), `graine ${seed}`).toBe(true);
        s = offline(s, s.lastSeen + 86_400_000).state;
        for (const index of [0, 1, 2]) { const done = claimMission(s, index); if (done) { claimed++; s = done.state; } }
      }
      // une par jour au moins : huit heures payées suffisent à finir la plus longue
      expect(claimed, `graine ${seed}`).toBeGreaterThanOrEqual(30);
    }
  });

  test('qui ne fait jamais les petites actions garde deux places qui tournent', () => {
    let s = refill(state({ missions: [mission('events', 0, 3, 4)] })), claimed = 0;
    for (let i = 0; i < 40; i++) {
      s = buy(play({ ...s, cash: 1e15 }, 3600), 'gate', 10)!;
      for (const index of [0, 1, 2]) { const done = claimMission(s, index); if (done) { claimed++; s = done.state; } }
      expect(s.missions[0]).toEqual(mission('events', 0, 3, 4));
    }
    expect(claimed).toBeGreaterThan(10);
  });
});

describe('succès', () => {
  const [one, two, three] = AWARDS.vip.steps, gold = AWARDS.vip.miles;
  const vip = (n: number, stars = 0) => { const s = state(); return { ...s, stats: { ...s.stats, vip: n }, stars: { ...s.stars, vip: stars } }; };

  test('où on en est : valeur, étoiles méritées, palier suivant', () => {
    expect(awardOf(vip(0), 'vip')).toEqual({ value: 0, stars: 0, reached: 0, next: one, part: 0 });
    expect(awardOf(vip(one), 'vip')).toEqual({ value: one, stars: 0, reached: 1, next: two, part: one / two });
    expect(awardOf(vip(two - 1, 1), 'vip')).toMatchObject({ stars: 1, reached: 1, next: two });
    expect(awardOf(vip(three + 5, 2), 'vip')).toEqual({ value: three + 5, stars: 2, reached: 3, next: null, part: 1 });
  });

  test('les étoiles se prennent une par une, dans l’ordre, chacune une seule fois', () => {
    expect(claimStar(vip(one - 1), 'vip')).toBeNull();
    let s: GameState = vip(three), total = 0;
    for (const miles of gold) {
      const done = claimStar(s, 'vip')!;
      total += miles;
      expect([done.miles, done.state.miles]).toEqual([miles, total]);
      s = done.state;
    }
    expect(s.stars).toEqual({ ...state().stars, vip: 3 });
    expect(claimStar(s, 'vip')).toBeNull();
    // compteurs illisibles : jamais une étoile gratuite
    expect(claimStar(vip(NaN), 'vip')).toBeNull();
    expect(claimStar(vip(three, 7), 'vip')).toBeNull();
  });

  test('un palier relevé par une mise à jour ne reprend rien : l’étoile déjà prise reste, et la suivante s’attend normalement', () => {
    const [, second, third] = AWARDS.bag.steps, had = (bag: number, stars: number) => state({ stats: { ...createState(0).stats, bag }, stars: { ...createState(0).stars, bag: stars } });
    // deux étoiles prises quand il en fallait moins
    const s = had(second - 1, 2);
    expect(awardOf(s, 'bag')).toEqual({ value: second - 1, stars: 2, reached: 2, next: third, part: (second - 1) / third });
    expect(claimStar(s, 'bag')).toBeNull();
    expect(claimStar(had(third, 2), 'bag')!.state.stars.bag).toBe(3);
    // tout était pris : plus rien à attendre, et le succès reste plein
    const all = had(1, 3);
    expect(awardOf(all, 'bag')).toMatchObject({ stars: 3, reached: 3, next: null, part: 1 });
    expect(claimStar(all, 'bag')).toBeNull();
    // le repère ne s'allume pas pour rien, et le jeu ne recule pas
    for (const one of [s, all]) expect(rewardWaits({ ...one, missions: [], daily: { day: 5, count: 1 } }, 5)).toBe(false);
    expect(completion(all).done).toBe(completion(had(third, 3)).done);
    expect(completion(had(third, 9)).done).toBe(completion(all).done);
  });

  test('ni un déménagement ni un achat n’en retirent', () => {
    const s = { ...vip(two, 1), levels: { checkin: 2, baggage: 2, gate: 2, tourism: 1 }, earnedHere: 1000 }, after = move(s)!;
    expect(after.stars).toEqual(s.stars);
    expect(awardOf(after, 'vip')).toEqual(awardOf(s, 'vip'));
    expect(awardOf(after, 'airports').value).toBe(2);
  });
});

describe('récompense du jour', () => {
  test('une par jour ; un jour manqué ne fait rien perdre ; la semaine tourne', () => {
    let s = state(), total = 0;
    for (let i = 0; i < 2 * DAILY.length; i++) {
      // quelques jours sautés de temps en temps
      const today = 20_000 + i + 3 * Math.floor(i / 4), done = claimDaily(s, today)!;
      expect(dailyMiles(s)).toBe(DAILY[i % DAILY.length]);
      expect(done.miles).toBe(DAILY[i % DAILY.length]);
      total += done.miles;
      s = done.state;
      expect([dailyReady(s, today), claimDaily(s, today)]).toEqual([false, null]);
      expect(s).toMatchObject({ miles: total, daily: { day: today, count: i + 1 } });
    }
  });

  test('horloge reculée, voyage, jour illisible : jamais bloquée, jamais d’erreur', () => {
    const s = claimDaily(state(), 20_000)!.state;
    for (const today of [19_999, 20_001, -4, 0]) expect(claimDaily(s, today), `${today}`).not.toBeNull();
    for (const today of [NaN, Infinity]) expect(claimDaily(s, today)).toBeNull();
    for (const count of [0.5, 1e15, NaN]) expect(DAILY).toContain(dailyMiles(state({ daily: { day: 1, count } })));
    // pas avant d'avoir vraiment commencé
    expect(claimDaily(testState(), 20_000)).toBeNull();
  });
});

test('le repère s’allume pour chaque récompense, et s’éteint une fois tout pris', () => {
  const s = state({ missions: [mission('buy', 0, 5)], daily: { day: 3, count: 1 } });
  expect(rewardWaits(s, 3)).toBe(false);
  expect(rewardWaits(s, 4)).toBe(true);
  expect(rewardWaits({ ...s, missions: [mission('pax', 0, 5)], pax: 5 }, 3)).toBe(true);
  const star = { ...s, stats: { ...s.stats, bag: AWARDS.bag.steps[0] } };
  expect(rewardWaits(star, 3)).toBe(true);
  expect(rewardWaits(claimStar(star, 'bag')!.state, 3)).toBe(false);
});

test('chaque succès peut se mériter : son compteur monte en jouant, jusqu’au dernier palier', () => {
  for (const id of Object.keys(AWARDS) as AwardId[]) {
    const { count, steps } = AWARDS[id], s = state(), enough = steps[2];
    const done: GameState = count in s.stats ? { ...s, stats: { ...s.stats, [count]: enough } } : { ...s, [count]: enough };
    expect(awardOf(done, id), id).toMatchObject({ reached: 3, next: null, part: 1 });
    expect(awardOf(s, id).value, id).toBeLessThan(enough);
  }
  expect(computeFlow(state()).income).toBeGreaterThan(0);
});

import { describe, expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { ADVISED, NEXT_HOURS, PERKS, SETTLED_HOURS, WING_BONUS, WING_UNIT } from '../content/envol.ts';
import { FIRST_EVENT } from '../content/events.ts';
import { bonusOf, claimMission, collect, computeFlow, createState, earnedToAdvise, eventCash, gainOf, goalProgress, goalsOpen, missionOf, move, offline, offlineCap, perk, play, refill, takeOff, takeOffAdvised, takeOffHold, takeOffOpen, teamGain, tick, wingsAhead, wingsFor } from './index.ts';
import type { GameState, Mission, PerkKind } from './index.ts';
import { testState, useRoundNumbers } from './fixture.ts';

useRoundNumbers();
/** L'aéroport d'essai d'où l'on peut s'envoler : 106 $ par minute. `n` : Ailes que vaut l'argent gagné. */
const ready = (n: number, patch: Partial<GameState> = {}): GameState =>
  testState({}, 100, { airport: 'regional', earnedTotal: n ** 2 * WING_UNIT, earnedRun: n ** 2 * WING_UNIT, ...patch });
const perMin = (s: GameState) => computeFlow(s).income * 60;
const mission = (kind: Mission['kind'], from: number, target: number): Mission => ({ kind, from, target, miles: 3 });

describe('les Ailes', () => {
  test('+10 % de revenus chacune, sur le total et sur chaque élément, sans faire passer plus de monde', () => {
    expect(WING_BONUS).toBe(0.1);
    const plain = testState({ vending: 1, turboprop: 1 }), winged = { ...plain, wings: 5 }, a = computeFlow(plain), b = computeFlow(winged);
    // 6 × 10 $ + 8 × 2 $ + 30 $ et 80 $ de taxes + 14 passagers × 0,5 × 4 $ = 214 $ par minute
    expect(perMin(plain)).toBeCloseTo(214, 9);
    expect(perMin(winged)).toBeCloseTo(321, 9);
    expect(b.byElement.tourism! * 60).toBeCloseTo(45, 9);
    expect(b.byElement.turboprop! * 60).toBeCloseTo(120, 9);
    expect(b.byElement.vending! * 60).toBeCloseTo(42, 9);
    expect([b.departures, b.arrivals, b.flights, b.capacity]).toEqual([a.departures, a.arrivals, a.flights, a.capacity]);
    expect([0, 1, 10, 25].map(bonusOf)).toEqual([1, 1.1, 2, 3.5]);
  });

  test('chaque gain annoncé et chaque récompense les comprennent aussi', () => {
    const plain = testState({}, 1000, { airport: 'regional' }), winged = { ...plain, wings: 20 };
    expect(gainOf(winged, 'checkin', 1)).toBeCloseTo(3 * gainOf(plain, 'checkin', 1), 9);
    expect(teamGain(winged, 'services')).toBeCloseTo(3 * teamGain(plain, 'services'), 9);
    expect(eventCash(winged, 'vip')).toBeCloseTo(3 * eventCash(plain, 'vip'), 9);
    expect(tick(winged, 60).cash - 1000).toBeCloseTo(318, 9);
    expect(offline(winged, 60_000).report.cash).toBeCloseTo(318, 9);
  });

  test('racine carrée de tout l’argent gagné', () => {
    expect([0, 0.99, 1, 3.99, 4, 100, 10_000].map((n) => wingsFor(n * WING_UNIT))).toEqual([0, 0, 1, 1, 2, 10, 100]);
    // les arrondis ne volent jamais une Aile, et n'en donnent pas d'avance
    for (let n = 1; n <= 2000; n++) {
      expect(wingsFor(n ** 2 * WING_UNIT)).toBe(n);
      expect(wingsFor(n ** 2 * WING_UNIT * (1 - 1e-9))).toBe(n - 1);
    }
    for (const lost of [NaN, -1, -Infinity, Infinity]) expect(wingsFor(lost)).toBe(0);
  });

  test('deux petits Envols valent un grand', () => {
    const first = takeOff(ready(3))!;
    expect(first.wings).toBe(3);
    // 9 unités déjà gagnées, puis 7 de plus : 16 en tout
    const second = takeOff({ ...first, airport: 'regional', earnedTotal: first.earnedTotal + 7 * WING_UNIT })!;
    expect([second.wings, takeOff(ready(4))!.wings]).toEqual([4, 4]);
  });
});

describe('s’envoler', () => {
  const full = (): GameState => ready(12, {
    cash: 5e20, levels: { checkin: 30, baggage: 20, gate: 10, vending: 9, tourism: 8, turboprop: 7 }, earnedHere: 3e20, wings: 2, miles: 41, boost: 5000,
    pax: 1e7, flights: 900, playedSec: 9000, lastSeen: 77_000, tutorialStep: 5, seed: 123, team: { services: 4, shops: 5, runway: 6 }, rush: 12, event: { kind: 'vip', left: 9 }, nextEvent: 40,
    stats: { bought: 200, milestones: 9, vip: 3, rush: 4, bag: 5, takeoffs: 1, airports: 4, service: 160, shops: 7, team: 50 },
    stars: { ...createState(0).stars, pax: 2, team: 1 }, daily: { day: 9, count: 6 }, decor: { owned: ['sunset'], livery: 'sunset', style: 'original' },
  });

  test('l’aéroport, l’argent, les niveaux et l’équipe repartent à zéro ; tout le reste demeure', () => {
    const s = full(), copy = structuredClone(s), after = takeOff(s)!, kept = { ...s, wings: 12 }, fresh = createState(0), helper = perk(kept, 'team');
    expect(after).toEqual({
      ...kept, airport: 'aerodrome', cash: 100 * perk(kept, 'cash'), earnedHere: 0, earnedRun: 0, event: null, rush: 0, nextEvent: FIRST_EVENT,
      levels: Object.fromEntries(Object.entries(fresh.levels).map(([id, level]) => [id, ['checkin', 'baggage', 'gate', 'tourism'].includes(id) ? Math.max(level, perk(kept, 'levels')) : level])),
      team: { services: helper, shops: helper, runway: helper }, stats: { ...s.stats, takeoffs: 2 },
    });
    expect(s).toEqual(copy);
  });

  test('refusé ailleurs que là où l’Envol est ouvert, et sans Aile à gagner ; un second toucher ne fait rien', () => {
    expect(takeOffOpen(testState())).toBe(false);
    expect(takeOff({ ...ready(12), airport: 'aerodrome' })).toBeNull();
    expect(takeOff(ready(0.9))).toBeNull();
    expect(takeOff(ready(5, { wings: 5 }))).toBeNull();
    // plus d'Ailes que ce que l'argent gagné vaut : rien à perdre
    expect(wingsAhead(ready(5, { wings: 9 }))).toBe(0);
    expect(takeOff(takeOff(ready(12))!)).toBeNull();
    expect(Object.values(AIRPORTS).filter((a) => a.takeOff && a.id !== 'regional').map((a) => a.id)).toEqual(['international', 'hub', 'megahub']);
  });

  test('conseillé seulement quand le bonus total est nettement multiplié', () => {
    // l'objectif est loin : seules les Ailes décident
    AIRPORTS.regional = { ...AIRPORTS.regional, goal: 1e40 };
    expect(ADVISED).toBeGreaterThanOrEqual(1.5);
    for (const wings of [0, 7, 40, 1000]) {
      let more = 0;
      while (bonusOf(wings + more) < ADVISED * bonusOf(wings)) more++;
      expect(takeOffAdvised(ready(wings + more, { wings })), `${wings} Ailes`).toBe(true);
      expect(takeOffHold(ready(wings + more - 1, { wings })), `${wings} Ailes`).toBe('wings');
      expect(takeOffHold(ready(wings + more, { wings, airport: 'aerodrome' }))).toBe('closed');
      // l'argent à gagner en tout pour en arriver là
      expect(wingsFor(earnedToAdvise(ready(0, { wings })))).toBe(wings + more);
    }
  });

  test('le conseil attend quand l’aéroport suivant est tout proche, et rend la main dès qu’on s’en éloigne', () => {
    // 106 $ par minute, et 26 fois plus avec 250 Ailes : douze heures de revenu
    const near = NEXT_HOURS * 60 * 106 * bonusOf(250), s = ready(1000, { wings: 250 }), left = (missing: number): GameState => ({ ...s, earnedHere: AIRPORTS.regional.goal - missing });
    AIRPORTS.regional = { ...AIRPORTS.regional, goal: 1e40 };
    expect(takeOffHold(s)).toBeNull();
    AIRPORTS.regional = { ...AIRPORTS.regional, goal: 1e9 };
    expect([left(near * 0.99), left(near * 1.01)].map(takeOffHold)).toEqual(['next', null]);
    // objectif atteint, services pas encore au niveau : toujours tout proche
    expect(takeOffHold(left(-5))).toBe('next');
    // sans aéroport suivant, rien à attendre
    AIRPORTS.regional = { ...AIRPORTS.regional, next: null };
    expect(takeOffHold(left(near * 0.99))).toBeNull();
  });

  test('plus loin que le premier aéroport d’Envol, il attend aussi que l’argent gagné sur place ait été réinvesti', () => {
    const air = { ...AIRPORTS.regional, goal: 1e40 }, hour = 60 * 106 * bonusOf(250);
    AIRPORTS.regional = air;
    // le même aéroport d'essai, mais au grand hub : on s'envole déjà d'avant lui
    AIRPORTS.hub = { ...air, id: 'hub' };
    const at = (airport: 'regional' | 'hub', earnedHere: number, cash = 0) => takeOffHold(ready(1000, { wings: 250, airport, earnedHere, cash }));
    expect([at('hub', SETTLED_HOURS * hour * 0.99), at('hub', SETTLED_HOURS * hour * 1.01)]).toEqual(['new', null]);
    // l'argent d'une absence, encore en caisse, ne compte pas
    expect(at('hub', SETTLED_HOURS * hour * 2, SETTLED_HOURS * hour * 1.5)).toBe('new');
    expect(at('regional', 0)).toBeNull();
  });

  test('en plein rush, pendant un boost et une petite action : seul le boost payé continue, à la seconde près', () => {
    const after = takeOff(ready(4, { rush: 20, boost: 90, event: { kind: 'bag', left: 6 }, nextEvent: 70 }))!, income = computeFlow(after).income;
    expect([after.rush, after.boost, after.event, after.nextEvent]).toEqual([0, 90, null, FIRST_EVENT]);
    expect(collect(after)).toBeNull();
    // 90 secondes doublées, puis 10 normales ; l'action qui arrive à la 90e ne rapporte rien toute seule
    const later = play(after, 100);
    expect(later.cash - after.cash).toBeCloseTo(income * (2 * 90 + 10), 9);
    expect(later.boost).toBe(0);
  });
});

describe('avantages permanents', () => {
  const at = (wings: number): GameState => ({ ...createState(0), wings });
  test('chacun arrive avec son nombre d’Ailes, pas avant', () => {
    expect((['cash', 'offline', 'levels', 'team'] as PerkKind[]).map((kind) => perk(at(0), kind))).toEqual([1, 8, 0, 0]);
    for (const p of PERKS) {
      expect(perk(at(p.wings), p.kind), `${p.kind} à ${p.wings}`).toBe(p.value);
      // une Aile de moins, ou une miette : à dix millions de milliards, une de moins ne se voit plus
      expect(perk(at(p.wings - Math.max(1, p.wings * 1e-9)), p.kind), `${p.kind} avant ${p.wings}`).toBeLessThan(p.value);
    }
  });

  test('à l’Envol et au déménagement : budget multiplié, services et avions déjà montés, équipe déjà là', () => {
    const last = (kind: PerkKind) => PERKS.filter((p) => p.kind === kind).at(-1)!.value, wings = PERKS.at(-1)!.wings, s = takeOff(ready(wings))!;
    expect(s.cash).toBe(100 * last('cash'));
    expect(s.team).toEqual({ services: last('team'), shops: last('team'), runway: last('team') });
    expect(s.levels).toEqual({ checkin: last('levels'), baggage: last('levels'), gate: last('levels'), vending: 0, tourism: last('levels'), turboprop: 0 });
    const next = move({ ...s, cash: 50, earnedHere: 1000 })!;
    // le dixième de la caisse, sans le multiplier
    expect(next.cash).toBeCloseTo(100 * last('cash') + 5, 9);
    expect(next.levels).toEqual(s.levels);
    // l'équipe qui suit le joueur n'est ni remplacée ni doublée
    expect(next.team).toEqual(s.team);
  });

  test('une absence plus longue est payée plus longtemps', () => {
    const hours = PERKS.filter((p) => p.kind === 'offline').at(-1)!, s = ready(0, { wings: hours.wings }), away = offline(s, 3 * 86_400_000);
    expect(offlineCap(ready(0))).toBe(28_800);
    expect(away.report.countedSec).toBe(hours.value * 3600);
    expect(away.report.cash / (computeFlow(s).income * hours.value * 3600)).toBeCloseTo(1, 9);
  });
});

describe('les premiers dollars après un Envol, quand 1e24 $ ont déjà été gagnés', () => {
  const start = (missions: Mission[] = []): GameState => ({ ...takeOff(ready(4, { missions }))!, wings: 0, earnedTotal: 1e24, missions });

  test('les missions, l’objectif et la caisse comptent chaque centime', () => {
    const s = start([mission('earn', 0, 212)]);
    // le total ne bouge plus : un pas de jeu vaut 18 centimes
    expect(tick(s, 0.1).earnedTotal).toBe(1e24);
    expect(goalsOpen(s)).toBe(true);
    let small = s;
    for (let i = 0; i < 1200; i++) small = play(small, 0.1);
    // 106 $ par minute pendant deux minutes, moins un poil d'arrondi
    expect(small.earnedRun).toBeCloseTo(212, 6);
    expect(goalProgress(small)).toBeCloseTo(0.212, 6);
    expect(missionOf(small, s.missions[0]!).part).toBeCloseTo(1, 6);
    const done = claimMission(play(small, 1), 0)!;
    expect(done.state.miles).toBe(s.miles + 3);
    expect(done.state.earnedTotal).toBe(1e24);
  });

  test('les nouvelles missions sont à la taille de l’aérodrome', () => {
    for (const seed of [1, 99, 4_000, 77_777]) {
      const s = refill({ ...start(), seed });
      expect(s.missions).toHaveLength(3);
      for (const m of s.missions) {
        expect(missionOf(s, m)).toEqual({ done: 0, part: 0, ready: false });
        if (m.kind === 'earn') expect(m.target).toBeLessThan(106 * 60 * 24);
        if (m.kind === 'pax') expect(m.target).toBeLessThan(14 * 60 * 24);
      }
    }
  });
});

test('les missions d’avant l’Envol : celles qui seraient sans fin s’en vont, payées ; les autres continuent', () => {
  const run = { earnedRun: 1e20, pax: 1e9, flights: 500 };
  const old = (earn: number, pax: number) => takeOff(ready(4, { miles: 10, ...run, missions: [mission('earn', 1e19, earn), mission('pax', 1e8, pax), mission('flights', 480, 60)] }))!;
  // rien de fini : l'argent et les passagers, comptés à l'échelle de l'international, laissent la place
  expect(old(1e21, 1e10)).toMatchObject({ miles: 16, missions: [mission('flights', 480, 60)] });
  // l'argent repart de zéro : la mission finie est payée tout de suite ; les passagers, eux, se comptent toujours
  const done = old(9e19, 9e8);
  expect(done).toMatchObject({ miles: 13, missions: [mission('pax', 1e8, 9e8), mission('flights', 480, 60)] });
  expect(claimMission(done, 0)!.state.miles).toBe(16);
});

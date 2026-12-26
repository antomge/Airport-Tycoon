import { describe, expect, test } from 'vitest';
import { EVENT_GAP, EVENTS, FIRST_EVENT, HELP_SHARE, RUSH_BOOST } from '../content/events.ts';
import { collect, computeFlow, createState, eventCash, helped, move, offline, play, tick } from './index.ts';
import type { EventKind, GameState } from './index.ts';
import { testState, useRoundNumbers } from './fixture.ts';

useRoundNumbers();
/** 106 $ par minute, soit 1 060 $ en 10 minutes. */
const state = (patch: Partial<GameState> = {}): GameState => testState({}, 100, patch);
const nobody = { services: 0, shops: 0, runway: 0 }, everyone = { services: 1, shops: 1, runway: 1 };
const helper = { bag: 'services', rush: 'shops', vip: 'runway' } as const;
const KINDS = Object.keys(helper) as EventKind[];
const during = (kind: EventKind, left: number, patch: Partial<GameState> = {}) => state({ event: { kind, left }, nextEvent: 100, ...patch });
const inSteps = (s: GameState, sec: number, step: number) => { for (let i = 0; i < Math.round(sec / step); i++) s = play(s, step); return s; };
const NUMBERS = ['cash', 'earnedHere', 'earnedTotal', 'pax', 'flights', 'playedSec', 'lastSeen'] as const;

describe('récompenses', () => {
  test('VIP et bagage : du revenu tout de suite ; rush : des secondes de revenu doublé', () => {
    const income = 106 / 60;
    for (const [kind, cash, rush] of [['vip', income * 120, 0], ['bag', income * 30, 0], ['rush', 0, 30]] as const) {
      const s = during(kind, 8), done = collect(s)!;
      expect(eventCash(s, kind)).toBeCloseTo(cash, 9);
      expect(done.kind).toBe(kind);
      expect(done.cash).toBeCloseTo(cash, 9);
      expect(done.state).toEqual({ ...s, event: null, cash: 100 + done.cash, earnedHere: done.cash, earnedTotal: done.cash, earnedRun: done.cash, rush, stats: { ...s.stats, [kind]: 1 } });
    }
  });

  test('une seule récompense : toucher deux fois, ou toucher puis laisser finir le temps', () => {
    for (const kind of KINDS) for (const left of [8, 0]) {
      const { state: after } = collect(during(kind, left, { airport: 'regional', team: everyone }))!;
      expect(collect(after)).toBeNull();
      // le responsable ne la redonne pas non plus
      const later = play(after, 20), plain = tick(after, 20);
      expect(later.cash).toBeCloseTo(plain.cash, 9);
      expect(later.rush).toBeCloseTo(plain.rush, 9);
    }
    expect(collect(state())).toBeNull();
  });

  test('deux rushs s’ajoutent au lieu de se remplacer', () => {
    expect(collect(during('rush', 5, { rush: 12 }))!.state.rush).toBe(42);
  });
});

describe('le temps qui passe', () => {
  test('action manquée sans responsable : exactement l’argent d’une partie sans action', () => {
    for (const kind of KINDS) {
      const s = during(kind, 8), after = play(s, 60);
      expect(after.event).toBeNull();
      expect(after.rush).toBe(0);
      expect(after.cash).toBeCloseTo(100 + 106, 9);
      expect(after.nextEvent).toBeCloseTo(100 - 52, 9);
    }
  });

  test('action manquée avec son responsable : il en récupère une partie ; les deux autres n’y peuvent rien', () => {
    for (const kind of KINDS) for (const who of KINDS) {
      const s = during(kind, 8, { airport: 'regional', team: { ...nobody, [helper[who]]: 1 } }), income = computeFlow(s).income;
      const after = play(s, 8), share = kind === who ? HELP_SHARE : 0;
      expect(after.event).toBeNull();
      expect(after.cash).toBeCloseTo(100 + income * (8 + EVENTS[kind].worth * share), 9);
      expect(after.rush).toBeCloseTo(EVENTS[kind].rush * share, 9);
    }
  });

  test('ce que le responsable vient de rattraper se retrouve en comparant deux instants', () => {
    for (const kind of KINDS) {
      const s = during(kind, 8, { airport: 'regional', team: { ...nobody, [helper[kind]]: 1 } }), got = { kind, cash: eventCash(s, kind) * HELP_SHARE };
      expect(helped(s, play(s, 8))).toEqual(got);
      expect(helped(s, inSteps(s, 8.5, 0.1))).toEqual(got);
      // la partie a déjà tourné longtemps : les arrondis ne cachent rien
      const old = { ...s, playedSec: 1e7 + 0.1 };
      expect(helped(old, play(old, 8))).toEqual(got);
    }
  });

  test('rien de rattrapé : personne pour le faire, action encore là, faite à temps, ou perdue dans un déménagement', () => {
    for (const kind of KINDS) {
      const s = during(kind, 8, { airport: 'regional', team: everyone }), alone = { ...s, team: { ...everyone, [helper[kind]]: 0 } };
      expect(helped(alone, play(alone, 8))).toBeNull();
      expect(helped(s, play(s, 7))).toBeNull();
      expect(helped(s, play(collect(s)!.state, 20))).toBeNull();
      expect(helped(s, { ...s, event: null })).toBeNull();
      expect(helped({ ...s, event: null }, play(s, 20))).toBeNull();
    }
  });

  test('un rush qui finit au milieu d’un pas ne compte que pour sa durée', () => {
    // 20 s doublées puis 40 s normales
    const after = play(state({ rush: 20, nextEvent: 500 }), 60);
    expect(after.cash).toBeCloseTo(100 + (106 / 60) * (20 * RUSH_BOOST + 40), 9);
    expect(after.rush).toBe(0);
    // le rush double l'argent, pas les passagers
    expect(after.pax).toBeCloseTo(14, 9);
    expect(play(state({ rush: 90, nextEvent: 500 }), 60).rush).toBe(30);
  });

  test('un grand pas vaut plusieurs petits, actions, rush et responsables compris', () => {
    const team = { airport: 'regional', team: everyone } as const;
    for (const s of [state(), state(team), state({ ...team, rush: 45, seed: 99 }), during('rush', 3, { ...team, seed: 123_456 })]) {
      const big = play(s, 1800);
      for (const step of [0.1, 7.5]) {
        const small = inSteps(s, 1800, step);
        for (const k of NUMBERS) expect(small[k] / big[k], k).toBeCloseTo(1, 6);
        for (const k of ['rush', 'nextEvent'] as const) expect(small[k], k).toBeCloseTo(big[k], 6);
        expect([small.seed, small.event?.kind]).toEqual([big.seed, big.event?.kind]);
      }
    }
  });

  test('tout argent reçu compte aussi dans les revenus cumulés, une seule fois', () => {
    let s = state({ airport: 'regional', team: everyone, earnedHere: 7, earnedTotal: 50, earnedRun: 20 });
    for (let i = 0; i < 400; i++) { s = play(s, 5); if (i % 2) s = collect(s)?.state ?? s; }
    expect(s.earnedHere - 7).toBeCloseTo(s.cash - 100, 6);
    expect(s.earnedTotal - 50).toBeCloseTo(s.cash - 100, 6);
    expect(s.earnedRun - 20).toBeCloseTo(s.cash - 100, 6);
  });

  test('durée nulle, négative ou illisible : rien ne change', () => {
    const s = during('vip', 8);
    for (const dt of [0, -5, NaN, Infinity]) expect(play(s, dt)).toEqual(s);
  });
});

describe('absences', () => {
  test('8 h d’absence avec 20 s de rush : ces 20 s comptent double, sans petite action', () => {
    const s = state({ airport: 'regional', team: everyone, rush: 20 }), { state: after, report } = offline(s, s.lastSeen + 28_800_000);
    expect(report.cash).toBeCloseTo(computeFlow(s).income * (28_800 + 20), 6);
    expect(after.rush).toBe(0);
    expect([after.nextEvent, after.seed]).toEqual([s.nextEvent, s.seed]);
  });

  test('courte pause : l’action attend encore ; plus longue : elle s’en va sans rien coûter', () => {
    const s = during('bag', 15, { airport: 'regional', team: everyone });
    expect(offline(s, s.lastSeen + 10_000).state.event).toEqual({ kind: 'bag', left: 5 });
    for (const sec of [15, 16, 90_000]) {
      const { state: after, report } = offline(s, s.lastSeen + sec * 1000);
      expect(after.event).toBeNull();
      expect(report.cash).toBeCloseTo(computeFlow(s).income * Math.min(sec, 28_800), 6);
      expect(after.nextEvent).toBe(100);
    }
    // horloge reculée : l'action ne bouge pas
    expect(offline(s, s.lastSeen - 5000).state.event).toEqual(s.event);
  });

  test('le VIP s’achète en Miles : il attend le retour du joueur, sans rien rapporter de plus', () => {
    const s = during('vip', 15, { airport: 'regional', team: everyone });
    for (const sec of [10, 30, 90_000]) {
      const { state: after, report } = offline(s, s.lastSeen + sec * 1000);
      expect(after.event).toEqual({ kind: 'vip', left: 15 });
      expect(report.cash).toBeCloseTo(computeFlow(s).income * Math.min(sec, 28_800), 6);
    }
  });

  test('déménager pendant une action et un rush : l’action s’en va, le rush reste acquis', () => {
    const s = during('bag', 10, { rush: 12, earnedHere: 1000, levels: { checkin: 2, baggage: 2, gate: 2, tourism: 1 } });
    const after = move(s)!;
    expect(after.airport).toBe('regional');
    expect(after.event).toBeNull();
    expect(after.rush).toBe(12);
    expect(collect(after)).toBeNull();
    expect(play(after, 100).event).not.toBeNull();
  });
});

describe('apparitions', () => {
  test('la première après un moment de jeu, puis toutes les 60 à 120 s, et chaque sorte se présente', () => {
    for (const seed of [1, 424_242, createState(1_800_000_000_000).seed]) {
      let s = state({ seed }), on = false, since = 0;
      const seen: Partial<Record<EventKind, number>> = {}, gaps: number[] = [];
      while (s.playedSec < 36_000) {
        s = play(s, 0.5);
        if (!!s.event === on) continue;
        on = !on;
        if (s.event) { gaps.push(s.playedSec - since); seen[s.event.kind] = (seen[s.event.kind] ?? 0) + 1; }
        since = s.playedSec;
      }
      const [first, ...others] = gaps;
      expect(first).toBe(FIRST_EVENT);
      expect(Math.min(...others)).toBeGreaterThanOrEqual(EVENT_GAP[0] - 0.5);
      expect(Math.max(...others)).toBeLessThanOrEqual(EVENT_GAP[1] + 0.5);
      for (const kind of KINDS) expect(seen[kind]! / gaps.length, `${kind}, graine ${seed}`).toBeGreaterThan(0.2);
    }
  });

  test('n’importe quelle graine et n’importe quel compteur donnent une partie qui avance', () => {
    for (const seed of [0, 1, 0.5, -7, 2_147_483_646, 2_147_483_647, 1e300, Number.MAX_VALUE, NaN]) for (const nextEvent of [0, 1e-300, 1e300, NaN]) {
      const after = play(state({ seed, nextEvent, event: { kind: 'bag', left: 0 } }), 3600);
      expect(after.playedSec).toBeCloseTo(3600, 6);
      expect(after.cash).toBeCloseTo(100 + 106 * 60, 4);
      const next = play(state({ seed, nextEvent: 0 }), 1);
      expect(next.event).not.toBeNull();
      expect(next.nextEvent).toBeGreaterThanOrEqual(EVENT_GAP[0]);
      expect(next.nextEvent).toBeLessThanOrEqual(EVENT_GAP[1]);
    }
  });
});

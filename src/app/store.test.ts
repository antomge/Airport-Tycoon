import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { WING_UNIT } from '../content/envol.ts';
import { alertOf, computeFlow, countFor, createState, startLevels, takeOff } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';
import { fakePlatform, flush, lockRoom, memory } from './fake.ts';
import { BACKUP_KEY, MAIN_KEY, VERSION, decode, encode } from './save.ts';
import { createStore } from './store.ts';

const HOUR = 3_600_000;
const T0 = 1_000_000_000;

function seed(mem: ReturnType<typeof memory>, patch: Partial<GameState> = {}) {
  mem.data.set(MAIN_KEY, encode({
    v: VERSION, savedAt: T0,
    state: { ...createState(T0), ...patch },
    settings: { lang: 'en', reducedMotion: false, eco: true, music: 0.5, sound: 0.7 },
  }));
}
const saved = (mem: ReturnType<typeof memory>, key = MAIN_KEY) => decode(mem.data.get(key) ?? null)!;

async function started(patch?: Partial<GameState>, mem = memory(), room = lockRoom()) {
  if (patch) seed(mem, patch);
  const fake = fakePlatform(mem, room, T0);
  const store = createStore(fake.platform);
  await store.start();
  await flush();
  return { ...fake, store };
}

describe('démarrage', () => {
  it('première partie : langue et animations de la machine, pas d’économie', async () => {
    const { store, mem } = await started();
    expect(store.get().settings).toEqual({ lang: 'fr', reducedMotion: true, eco: false, music: 0.5, sound: 0.7 });
    expect(store.get().save).toBe('ok');
    expect(store.get().offline).toBeNull();
    expect(saved(mem)).not.toBeNull();
  });
  it('reprend la partie et les réglages enregistrés', async () => {
    const { store } = await started({ cash: 777 });
    expect(store.get().state.cash).toBe(777);
    expect(store.get().settings.lang).toBe('en');
    expect(store.get().offline).toBeNull();
  });
  it('crédite l’absence sans compter de temps de jeu', async () => {
    const mem = memory();
    seed(mem, { cash: 0, playedSec: 42 });
    const fake = fakePlatform(mem, lockRoom(), T0 + HOUR);
    const store = createStore(fake.platform);
    await store.start();
    expect(store.get().offline?.awaySec).toBe(3600);
    expect(store.get().offline!.cash).toBeGreaterThan(0);
    expect(store.get().state.playedSec).toBe(42);
    store.closeOffline();
    expect(store.get().offline).toBeNull();
  });
  it('horloge reculée entre deux sessions : rien de perdu', async () => {
    const mem = memory();
    seed(mem, { cash: 100 });
    const store = createStore(fakePlatform(mem, lockRoom(), T0 - 10 * HOUR).platform);
    await store.start();
    expect(store.get().state.cash).toBe(100);
    expect(store.get().offline).toBeNull();
  });
  it('principale abîmée : la partie vient de la secours, qui reste intacte', async () => {
    const mem = memory();
    seed(mem, { cash: 321 });
    mem.data.set(BACKUP_KEY, mem.data.get(MAIN_KEY)!);
    mem.data.set(MAIN_KEY, '{"sum":');
    const { store, run } = await started(undefined, mem);
    expect(store.get().state.cash).toBe(321);
    expect(saved(mem, BACKUP_KEY).state.cash).toBe(321);
    await run(30_000);
    expect(saved(mem).state.cash).toBeGreaterThan(321);
  });
});

describe('boucle et actions', () => {
  it('avance, compte le temps de jeu et enregistre toutes les 10 s', async () => {
    const { store, run, mem } = await started({ cash: 0 });
    await run(9_000);
    expect(saved(mem).state.playedSec).toBe(0);
    await run(1_000);
    expect(store.get().state.playedSec).toBeCloseTo(10, 6);
    expect(saved(mem).state.playedSec).toBeCloseTo(10, 6);
  });
  it('prévient au plus 10 fois par seconde, et tout de suite après une action', async () => {
    const { store, run } = await started({ cash: 1e9 });
    let calls = 0;
    const off = store.subscribe(() => calls++);
    await run(1_000);
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThanOrEqual(10);
    calls = 0;
    store.setQty(10);
    expect(calls).toBe(1);
    expect(store.get().qty).toBe(10);
    off();
    await run(1_000);
    expect(calls).toBe(1);
  });
  it('achète la quantité choisie et refuse sans argent', async () => {
    const { store } = await started({ cash: 1e9 });
    store.setQty('max');
    const before = store.get().state;
    const n = countFor(before, 'checkin', 'max');
    expect(store.buy('checkin')).toBe(true);
    expect(store.get().state.levels.checkin).toBe(before.levels.checkin! + n);
    const poor = await started({ cash: 0 });
    expect(poor.store.buy('checkin')).toBe(false);
  });
  it('déménage quand l’objectif est atteint, et enregistre aussitôt', async () => {
    const { store, mem } = await started({ earnedHere: 1e12, cash: 10, levels: { checkin: 500, baggage: 500, gate: 500, tourism: 1 } });
    expect(store.move()).toBe(true);
    await flush();
    expect(store.get().state.airport).toBe('regional');
    expect(saved(mem).state.airport).toBe('regional');
    expect(store.move()).toBe(false);
  });
  it('l’alerte de goulot reste jusqu’au rattrapage, et ne suit pas dans une nouvelle partie', async () => {
    // enregistrement 24, bagages 8, porte 27, avions 30
    const { store } = await started({ cash: 1e9, levels: { checkin: 4, baggage: 1, gate: 3, tourism: 3 } });
    expect(store.get().alert).toBe('baggage');
    store.buy('baggage');
    expect(store.get().alert).toBe('baggage');
    store.buy('baggage');
    expect(store.get().alert).toBeNull();
    const again = await started({ cash: 1e9, levels: { checkin: 1, baggage: 9, gate: 9, tourism: 9 } });
    expect(again.store.get().alert).toBe('checkin');
    await again.store.reset();
    expect(again.store.get().flow.bottleneck).toBe('checkin');
    expect(again.store.get().alert).toBeNull();
  });
  it('l’alerte de l’ancien aéroport ne suit pas le joueur dans son Envol', async () => {
    const { goal, goalServiceLevel, elements } = AIRPORTS.international;
    const from: GameState = { ...createState(T0), airport: 'international', earnedHere: goal, earnedTotal: 9 * WING_UNIT, levels: Object.fromEntries(elements.map((e) => [e.id, 40 * goalServiceLevel])) };
    // à l'aérodrome, ce service sera un peu le plus lent : pas de quoi allumer une alerte, mais assez pour en garder une
    const there = takeOff(from)!, flow = computeFlow(there), id = flow.bottleneck!;
    expect([alertOf(there, flow, null), alertOf(there, flow, id)]).toEqual([null, id]);
    const { store } = await started({ ...from, levels: { ...from.levels, [id]: goalServiceLevel } });
    expect(store.get().alert).toBe(id);
    expect(store.takeOff()).toBeGreaterThan(0);
    expect(store.get().alert).toBeNull();
  });
  it('le jour avance avec l’horloge, pour la récompense du jour', async () => {
    const { store, clock } = await started({}), { today } = store.get();
    clock.t += 48 * HOUR;
    store.buy('checkin');
    expect(store.get().today).toBe(today + 2);
  });
  it('recrute un responsable et fait la petite action en cours', async () => {
    const { store } = await started({ airport: 'regional', cash: 1e12, levels: { checkin: 9, baggage: 9, security: 9, gate: 9, carousel: 9, tourism: 9 }, event: { kind: 'vip', left: 5 } });
    const before = store.get().state;
    const done = store.collect()!;
    expect(done.kind).toBe('vip');
    expect(done.cash).toBeGreaterThan(0);
    expect(store.get().state.cash).toBeCloseTo(before.cash + done.cash, 0);
    expect(store.collect()).toBeNull();
    const income = store.get().flow.income;
    expect(store.hire('services')).toBe(true);
    expect(store.get().state.team.services).toBe(1);
    expect(store.get().flow.income).toBeGreaterThan(income);
    const poor = await started({ airport: 'regional', cash: 0 });
    expect(poor.store.hire('shops')).toBe(false);
  });
  it('garde les réglages et l’étape de prise en main', async () => {
    const { store, mem, run } = await started();
    store.setSettings({ lang: 'en' });
    store.setTutorialStep(3);
    await run(10_000);
    expect(saved(mem).settings).toEqual({ lang: 'en', reducedMotion: true, eco: false, music: 0.5, sound: 0.7 });
    expect(saved(mem).state.tutorialStep).toBe(3);
  });
});

describe('pause, sommeil et horloge', () => {
  it('la pause enregistre sans attendre de minuterie, même reçue deux fois', async () => {
    const { store, mem, pause, clock } = await started({ cash: 1e6 });
    store.buy('checkin');
    clock.t += 2_000;
    pause();
    pause();
    await flush();
    expect(saved(mem).state.levels.checkin).toBe(2);
    expect(saved(mem).savedAt).toBe(clock.t);
  });
  it('en pause rien ne tourne ; au retour l’absence est créditée une seule fois, avec le bilan', async () => {
    const { store, pause, resume, run, clock } = await started({ cash: 0 });
    pause();
    await run(5_000);
    expect(store.get().state.cash).toBe(0);
    clock.t += HOUR;
    resume();
    const cash = store.get().state.cash;
    resume();
    expect(store.get().state.cash).toBe(cash);
    expect(cash).toBeGreaterThan(0);
    expect(store.get().offline?.awaySec).toBe(3605);
    expect(store.get().state.playedSec).toBe(0);
  });
  it('courte pause : créditée sans bilan', async () => {
    const { store, pause, resume, clock } = await started({ cash: 0 });
    pause();
    clock.t += 5_000;
    resume();
    expect(store.get().state.cash).toBeGreaterThan(0);
    expect(store.get().offline).toBeNull();
  });
  it('machine endormie onglet ouvert : bilan, plafond de 8 h, pas de temps de jeu', async () => {
    const { store, sleep } = await started({ cash: 0 });
    await sleep(12 * HOUR);
    expect(store.get().offline?.capped).toBe(true);
    expect(store.get().offline?.countedSec).toBe(28_800);
    expect(store.get().state.playedSec).toBeLessThan(1);
    const awake = store.get().offline!.cash;
    await sleep(HOUR);
    expect(store.get().offline!.cash).toBeGreaterThan(awake);
  });
  it('horloge reculée pendant le jeu : aucune perte, et le jeu continue', async () => {
    const { store, run, clock } = await started({ cash: 100 });
    await run(1_000);
    const cash = store.get().state.cash;
    clock.t -= 5 * HOUR;
    await run(100);
    expect(store.get().state.cash).toBe(cash);
    await run(1_000);
    expect(store.get().state.cash).toBeGreaterThan(cash);
    expect(store.get().offline).toBeNull();
  });
  it('stop enregistre et libère, puis start reprend', async () => {
    const { store, mem, run, room, timers } = await started({ cash: 0 });
    await run(2_000);
    await store.stop();
    expect(saved(mem).state.playedSec).toBeCloseTo(2, 6);
    expect(room.holder()).toBeNull();
    expect(timers.size).toBe(0);
    expect(store.buy('checkin')).toBe(false);
    await store.start();
    await run(1_000);
    expect(store.get().state.playedSec).toBeCloseTo(3, 6);
  });
  it('start et stop appelés coup sur coup ne laissent pas de minuterie', async () => {
    const fake = fakePlatform();
    const store = createStore(fake.platform);
    void store.start();
    void store.start();
    await store.stop();
    expect(fake.timers.size).toBe(0);
    expect(fake.room.holder()).toBeNull();
  });
});

describe('stockage en panne', () => {
  it('écriture refusée : on joue, l’état passe à unavailable puis revient à ok', async () => {
    const { store, run, mem } = await started({ cash: 0 });
    mem.fail.set = true;
    await run(10_000);
    expect(store.get().save).toBe('unavailable');
    expect(store.get().state.cash).toBeGreaterThan(0);
    mem.fail.set = false;
    await run(10_000);
    expect(store.get().save).toBe('ok');
  });
  it('lecture refusée au démarrage : la partie enregistrée n’est jamais écrasée', async () => {
    const mem = memory();
    seed(mem, { cash: 999 });
    const before = mem.data.get(MAIN_KEY);
    mem.fail.get = true;
    const { store, run, pause } = await started(undefined, mem);
    expect(store.get().save).toBe('unavailable');
    mem.fail.get = false;
    await run(30_000);
    pause();
    await flush();
    expect(store.get().save).toBe('unavailable');
    await store.stop();
    expect(mem.data.get(MAIN_KEY)).toBe(before);
  });
  it('rien ne s’écrit : stop puis start gardent la partie en mémoire', async () => {
    const mem = memory();
    mem.fail.set = true;
    const { store, run } = await started(undefined, mem);
    await run(5_000);
    await store.stop();
    await store.start();
    expect(store.get().state.playedSec).toBeCloseTo(5, 6);
  });
});

describe('deux onglets', () => {
  async function two(polite = true) {
    const mem = memory(), room = lockRoom(polite);
    const a = await started({ cash: 1000 }, mem, room);
    const b = await started(undefined, mem, room);
    return { mem, room, a, b };
  }
  it('le second n’écrit rien tant qu’il n’a pas repris', async () => {
    const { mem, a, b } = await two();
    expect(b.store.get().save).toBe('other-tab');
    expect(b.store.get().settings.lang).toBe('en');
    mem.writes.length = 0;
    expect(b.store.buy('checkin')).toBe(false);
    b.store.setSettings({ eco: false });
    await b.run(20_000);
    b.pause();
    await b.store.stop();
    expect(mem.writes).toEqual([]);
    expect(a.store.get().save).toBe('ok');
  });
  it('takeOver : le premier enregistre et s’arrête, le second lit cette sauvegarde', async () => {
    const { mem, a, b } = await two();
    a.store.buy('checkin');
    await b.store.takeOver();
    await flush();
    expect(a.store.get().save).toBe('other-tab');
    expect(b.store.get().save).toBe('ok');
    expect(b.store.get().state.levels.checkin).toBe(2);
    expect(a.timers.size).toBe(0);
    await b.run(1_000);
    mem.writes.length = 0;
    await a.run(30_000);
    a.pause();
    await a.store.stop();
    expect(mem.writes).toEqual([]);
  });
  it('on peut reprendre dans le premier à son tour', async () => {
    const { a, b } = await two();
    await b.store.takeOver();
    b.store.setTutorialStep(5);
    await a.store.takeOver();
    await flush();
    expect(a.store.get().save).toBe('ok');
    expect(a.store.get().state.tutorialStep).toBe(5);
    expect(b.store.get().save).toBe('other-tab');
  });
  it.each([['un format plus récent', (raw: string) => raw.replace(`"v":${VERSION}`, `"v":${VERSION + 1}`)], ['un aéroport inconnu', (raw: string) => { const { data } = JSON.parse(raw); return encode({ ...data, state: { ...data.state, airport: 'spatial' } }); }]])('partie enregistrée avec %s : jamais écrasée, ni au départ ni en cours de jeu', async (_name, change) => {
    const mem = memory();
    seed(mem, { cash: 42 });
    const newer = change(mem.data.get(MAIN_KEY)!);
    mem.data.set(MAIN_KEY, newer);
    const { store, run } = await started(undefined, mem);
    expect(store.get().save).toBe('newer');
    expect(store.buy('checkin')).toBe(false);
    await run(25_000);
    expect(mem.data.get(MAIN_KEY)).toBe(newer);

    const other = memory(), playing = await started({ cash: 1 }, other);
    other.data.set(MAIN_KEY, newer);
    await playing.run(25_000);
    expect(other.data.get(MAIN_KEY)).toBe(newer);
    expect(playing.store.get().save).toBe('other-tab');
  });
  it('verrou volé à un onglet gelé : à son réveil il n’écrase pas le nouveau', async () => {
    const { mem, a, b } = await two(false);
    await b.store.takeOver();
    await b.run(100);
    b.store.setTutorialStep(7);
    await b.run(10_000);
    const raw = mem.data.get(MAIN_KEY);
    await a.sleep(HOUR);
    await a.run(20_000);
    expect(mem.data.get(MAIN_KEY)).toBe(raw);
    expect(a.store.get().save).toBe('other-tab');
  });
});

describe('reset', () => {
  it('nouvelle partie, réglages gardés, secours remplacée', async () => {
    const { store, mem } = await started({ cash: 5000, earnedTotal: 9999, tutorialStep: 4 });
    await store.reset();
    expect(store.get().state.earnedTotal).toBe(0);
    expect(store.get().settings.lang).toBe('en');
    expect(store.get().offline).toBeNull();
    expect(saved(mem).state.earnedTotal).toBe(0);
    expect(saved(mem, BACKUP_KEY).state.earnedTotal).toBe(0);
  });
  it('ne fait rien depuis un onglet qui ne joue pas', async () => {
    const mem = memory(), room = lockRoom();
    await started({ cash: 5000 }, mem, room);
    const b = await started(undefined, mem, room);
    await b.store.reset();
    expect(saved(mem).state.cash).toBe(5000);
  });
});

describe('ce qui reconnaît une partie', () => {
  const RICH: Partial<GameState> = { cash: 1e9, event: null };
  it('compte les gestes du joueur, pas le temps ni les achats du pilote', async () => {
    const { store, run } = await started({ ...RICH, wings: 1e6, auto: { build: true, grow: true, chores: false, move: false, fly: false } });
    await run(5000);
    expect(store.get().state.stats.bought).toBeGreaterThan(0);
    expect(store.get().state).toMatchObject({ born: T0, acts: 0, lastAct: 0 });
    store.setSettings({ music: 0 });
    store.setQty(10);
    expect(store.get().state.acts).toBe(0);
    expect(store.setAuto('build', false)).toBe(true);
    expect(store.get().state).toMatchObject({ born: T0, acts: 1, lastAct: T0 + 5000 });
    expect(store.buy('press')).toBe(false);
    expect(store.get().state.acts).toBe(1);
  });
  it('un déménagement et un Envol gardent la même partie, recommencer en commence une autre', async () => {
    const { store, clock } = await started({ ...RICH, earnedTotal: 1e30, earnedRun: 1e30, airport: 'hub', levels: startLevels('hub'), stats: { ...createState(0).stats, airports: 5 } });
    expect(store.takeOff()).not.toBeNull();
    expect(store.get().state).toMatchObject({ airport: 'aerodrome', born: T0, acts: 1 });
    clock.t += 9000;
    await store.reset();
    // un geste compté : sans lui, la partie passerait pour celle d'un appareil qui a perdu sa sauvegarde
    expect(store.get().state).toMatchObject({ born: T0 + 9000, acts: 1, lastAct: T0 + 9000 });
  });
});

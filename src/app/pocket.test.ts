import { describe, expect, test } from 'vitest';
import { AUTOS, createState, offline, offlineCap } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';
import { fakePlatform, flush, memory } from './fake.ts';
import { createPocket, message, POCKET_KEY, polite, type Hands } from './pocket.ts';
import { createStore } from './store.ts';

const money = (n: number) => `${Math.round(n)} $`, HOUR = 3_600_000;
/** heure locale, un jour de juin */
const local = (day: number, hour: number, min = 0) => new Date(2027, 5, day, hour, min).getTime();
const working = (now: number): GameState => ({ ...createState(now), levels: { ...createState(now).levels, checkin: 5, baggage: 5, gate: 5 } });

async function phone(o: { allowed?: boolean; mem?: ReturnType<typeof memory>; at?: number } = {}) {
  const mem = o.mem ?? memory(), f = fakePlatform(mem, undefined, o.at ?? local(10, 10)), store = createStore(f.platform), log: unknown[][] = [], can = { allowed: o.allowed ?? true };
  const hands: Hands = {
    buzz: (force) => { log.push(['secousse', force]); }, async ring(...a) { log.push(['message', ...a]); }, async hush() { log.push(['silence']); }, update() { log.push(['magasin']); },
    allowed: async () => can.allowed, async ask() { log.push(['demande']); return can.allowed; },
  };
  await store.start();
  const pocket = createPocket(f.platform, store, hands, money);
  await pocket.start();
  return { mem, f, store, pocket, can, heard: () => log.splice(0) };
}

describe('vibrations', () => {
  test('un achat se sent, un simple bouton non, et l’interrupteur coupe tout', async () => {
    const { pocket, heard, mem } = await phone();
    for (const id of ['tap', 'switch', 'no', 'welcome', 'buy', 'milestone', 'fly'] as const) pocket.feel(id);
    expect(heard()).toEqual([['secousse', 'light'], ['secousse', 'medium'], ['secousse', 'strong']]);
    pocket.setBuzz(false);
    pocket.feel('buy');
    expect(heard()).toEqual([]);
    await flush();
    const again = await phone({ mem });
    expect(again.pocket.get()).toEqual({ buzz: false, ring: false });
    again.pocket.setBuzz(true);
    expect(again.heard()).toEqual([['secousse', 'medium']]);
  });
});

describe('caisse pleine', () => {
  test('coupé au départ : rien n’est demandé ni prévu', async () => {
    const { f, heard } = await phone();
    f.pause(); f.resume();
    expect(heard()).toEqual([]);
  });

  test('activé : un message à l’heure où l’aéroport s’arrête, retiré au retour', async () => {
    const { f, store, pocket, heard } = await phone();
    expect(await pocket.setRing(true)).toBe(true);
    expect(heard()).toEqual([['demande']]);
    f.pause();
    const { state } = store.get(), [[kind, at, , text, topic]] = heard() as [[string, number, string, string, string]];
    expect([kind, at, topic]).toEqual(['message', state.lastSeen + offlineCap(state) * 1000, 'Caisse pleine']);
    // la somme promise est exactement celle que le jeu donnera, même des heures plus tard
    expect(text).toContain(money(offline(state, at + 5 * HOUR).report.cash));
    f.resume();
    expect(heard()).toEqual([['silence']]);
  });

  test('le téléphone refuse : l’interrupteur reste coupé', async () => {
    const { f, pocket, heard } = await phone({ allowed: false });
    expect(await pocket.setRing(true)).toBe(false);
    expect(pocket.get().ring).toBe(false);
    heard();
    f.pause();
    expect(heard()).toEqual([]);
  });

  test('gardé d’une fois sur l’autre, sauf si le droit a été retiré entre-temps', async () => {
    const first = await phone();
    await first.pocket.setRing(true);
    await flush();
    const second = await phone({ mem: first.mem });
    expect(second.pocket.get().ring).toBe(true);
    expect(second.heard()).toEqual([['silence']]);
    const third = await phone({ mem: first.mem, allowed: false });
    expect(third.pocket.get().ring).toBe(false);
  });

  test('couper retire le message déjà prévu ; un réglage abîmé ne bloque rien', async () => {
    const { pocket, heard } = await phone();
    await pocket.setRing(true);
    heard();
    expect(await pocket.setRing(false)).toBe(true);
    expect(heard()).toEqual([['silence']]);
    for (const raw of ['{', 'null', '3', '{"buzz":"oui"}']) {
      const mem = memory();
      mem.data.set(POCKET_KEY, raw);
      expect((await phone({ mem })).pocket.get(), raw).toEqual({ buzz: true, ring: false });
    }
  });

  test('jamais la nuit : ce qui tombe entre 22 h et 9 h attend le matin', () => {
    for (const [when, then] of [[local(10, 9), local(10, 9)], [local(10, 21, 59), local(10, 21, 59)], [local(10, 22), local(11, 9)], [local(10, 23, 30), local(11, 9)], [local(11, 0), local(11, 9)], [local(11, 8, 59), local(11, 9)], [local(30, 23), new Date(2027, 6, 1, 9).getTime()]] as const) expect(polite(when)).toBe(then);
  });

  test('le pilote automatique dépense à mesure : aucune somme promise ; un aéroport qui ne gagne rien se tait', () => {
    const now = local(10, 10), auto = Object.fromEntries(Object.keys(createState(0).auto).map((k) => [k, true])) as GameState['auto'];
    const piloted = message({ ...working(now), wings: 1e6, miles: 1e6, stats: { ...createState(0).stats, takeoffs: 50 }, auto }, 'fr', money)!;
    expect(AUTOS.length).toBeGreaterThan(0);
    expect(piloted.title).toBe('Ton pilote a fini son service');
    expect(piloted.text).not.toContain('$');
    expect(message(working(now), 'en', money)!.title).toBe('Your cash box is full!');
    expect(message({ ...createState(now), levels: Object.fromEntries(Object.keys(createState(now).levels).map((k) => [k, 0])) as GameState['levels'] }, 'fr', money)).toBeNull();
  });
});

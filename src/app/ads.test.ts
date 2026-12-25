import { describe, expect, test, vi } from 'vitest';
import { createState } from '../sim/index.ts';
import { createAds, type End } from './ads.ts';
import { fakePlatform, flush, memory } from './fake.ts';
import { decode, encode, MAIN_KEY, VERSION } from './save.ts';
import { createStore } from './store.ts';

const HOUR = 3_600_000, START = 1_000_000_000;
/** un joueur qui revient après `hours` heures */
async function back(hours: number) {
  const mem = memory(), f = fakePlatform(mem, undefined, START + hours * HOUR), born = createState(START);
  mem.data.set(MAIN_KEY, encode({ v: VERSION, savedAt: START, settings: { lang: 'fr', reducedMotion: false, eco: false, music: 0.5, sound: 0.7 }, state: { ...born, levels: { ...born.levels, checkin: 9, baggage: 9, gate: 9 } } }));
  const store = createStore(f.platform), sounds: boolean[] = [];
  await store.start();
  let end: (e: End | Error) => void = () => {}, prepare: (why: string | null) => void = () => {}, slow = false;
  const ads = createAds({ ready: () => (slow ? new Promise((ok) => { prepare = ok; }) : Promise.resolve(null)), show: () => new Promise((ok, no) => { end = (e) => (e instanceof Error ? no(e) : ok(e)); }), choices: async () => { throw new Error('hors ligne'); } }, store, (on) => { sounds.push(on); });
  return { f, mem, store, ads, sounds, slow: () => { slow = true; }, prepare: async (why: string | null) => { prepare(why); await flush(); }, end: async (e: End | Error) => { end(e); await flush(); } };
}

describe('une pub contre un bonus', () => {
  test('l’absence est doublée, enregistrée tout de suite, et une seule fois', async () => {
    const { store, ads, end, mem, sounds } = await back(5), { cash } = store.get().offline!, before = store.get().state.cash;
    const watching = ads.earn('double');
    await flush();
    expect(sounds).toEqual([true]);
    await end('seen');
    expect(await watching).toEqual({ end: 'seen', cash });
    expect(store.get().offline).toMatchObject({ cash: 2 * cash, double: 0 });
    expect(store.get().state.cash).toBeCloseTo(before + cash);
    expect(decode(mem.data.get(MAIN_KEY)!)!.state.cash).toBeCloseTo(before + cash);
    expect(sounds).toEqual([true, false]);
    const again = ads.earn('double');
    await flush();
    await end('seen');
    expect(await again).toEqual({ end: 'seen', cash: 0 });
  });

  test('quittée, absente ou en panne : aucun bonus, rien de compté, et le son revient', async () => {
    const { store, ads, end, sounds } = await back(5), before = store.get(), warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const how of ['left', 'none', new Error('réseau')] as const) {
      const watching = ads.earn('boost');
      await flush();
      await end(how);
      expect(await watching).toEqual({ end: how === 'left' ? 'left' : 'none', cash: 0 });
    }
    expect(store.get().state).toMatchObject({ boost: 0, ads: { count: 0 }, cash: before.state.cash });
    expect(store.get().offline!.double).toBe(before.offline!.double);
    expect(sounds).toEqual([true, false, true, false, true, false]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test('le joueur a refermé la fenêtre pendant la recherche : la pub ne se montre pas, et le son n’est jamais coupé', async () => {
    const { store, ads, sounds, slow, prepare } = await back(5);
    let wanted = true;
    slow();
    const watching = ads.earn('double', () => wanted);
    await flush();
    expect(sounds).toEqual([]);
    wanted = false;
    await prepare(null);
    expect(await watching).toEqual({ end: 'none', cash: 0 });
    expect(sounds).not.toContain(true);
    expect(store.get().offline!.double).toBeGreaterThan(0);
  });

  test('aucune pub prête : on ne montre rien', async () => {
    const { ads, slow, prepare } = await back(5), warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    slow();
    const watching = ads.earn('double');
    await prepare('réseau');
    expect(await watching).toEqual({ end: 'none', cash: 0 });
    expect(warn).toHaveBeenCalledWith('Pas de pub :', 'réseau');
    warn.mockRestore();
  });

  test('une seule pub à la fois', async () => {
    const { ads, end, store } = await back(5), first = ads.earn('boost');
    await flush();
    expect(await ads.earn('boost')).toEqual({ end: 'none', cash: 0 });
    await end('seen');
    expect((await first).end).toBe('seen');
    expect(store.get().state).toMatchObject({ boost: 7200, ads: { count: 1 } });
  });

  test('le temps de la pub est payé, mais n’est pas une absence ; partir pendant la pub en est une', async () => {
    const { f, store, ads, end } = await back(0.001), watching = ads.earn('boost'), before = store.get().state.cash;
    await flush();
    f.pause();
    f.clock.t += 90_000;
    f.resume();
    expect(store.get().offline).toBeNull();
    expect(store.get().state.cash).toBeGreaterThan(before);
    f.pause();
    f.clock.t += 3 * HOUR;
    f.resume();
    expect(store.get().offline).toMatchObject({ awaySec: expect.closeTo(3 * 3600, 0) });
    await end('left');
    await watching;
    f.pause();
    f.clock.t += 90_000;
    f.resume();
    expect(store.get().offline!.awaySec).toBeCloseTo(3 * 3600 + 90, 0);
  });

  test('téléphone hors ligne : revoir ses choix ne casse rien', async () => {
    expect(await (await back(0)).ads.choices()).toBe(false);
  });

  test('une partie d’avant les pubs se lit, avec un compte à zéro', async () => {
    const { ads: _, ...old } = createState(START), file = { v: VERSION, savedAt: START, settings: { lang: 'fr', reducedMotion: false, eco: false, music: 0.5, sound: 0.7 }, state: old };
    expect(decode(encode(file as never))!.state.ads).toEqual({ day: 0, count: 0 });
    expect(decode(encode({ ...file, state: { ...old, ads: { day: 1, count: -1 } } } as never))).toBeNull();
  });
});

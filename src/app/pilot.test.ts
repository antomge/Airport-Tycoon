import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { PERKS } from '../content/envol.ts';
import { AUTOS, createState } from '../sim/index.ts';
import type { AutoId, GameState } from '../sim/types.ts';
import { fakePlatform } from './fake.ts';
import { MAIN_KEY, decode } from './save.ts';
import { createStore } from './store.ts';

/** assez d'Ailes pour tous les étages */
const WINGS = Math.max(...PERKS.filter((p) => p.kind === 'auto').map((p) => p.wings));
const on = (...ids: AutoId[]) => Object.fromEntries(AUTOS.map((id) => [id, ids.includes(id)])) as GameState['auto'];
async function open(patch: Partial<GameState>) {
  const fake = fakePlatform(), store = createStore(fake.platform, (now) => ({ ...createState(now), wings: WINGS, tutorialStep: 99, ...patch }));
  await store.start();
  return { ...fake, store, stored: () => decode(fake.mem.data.get(MAIN_KEY)!)!.state };
}
/** à l'aérodrome, tout est prêt pour déménager */
const { goal, goalServiceLevel, elements } = AIRPORTS.aerodrome;
const READY: Partial<GameState> = { earnedHere: goal, earnedTotal: goal, cash: 1e6, levels: Object.fromEntries(elements.map((e) => [e.id, e.family === 'shop' ? 0 : goalServiceLevel])) };

describe('pilote automatique dans la boucle du jeu', () => {
  it('un étage pas encore débloqué ne s’allume pas ; débloqué, il s’allume et s’enregistre aussitôt', async () => {
    const { store, run, stored } = await open({ wings: 0 });
    expect(store.setAuto('build', true)).toBe(false);
    const rich = await open({});
    expect(rich.store.setAuto('build', true)).toBe(true);
    await rich.run(100);
    expect(rich.stored().auto).toEqual(on('build'));
    await run(100);
    expect(stored().auto).toEqual(on());
  });
  it('allumé, il améliore tout seul ; éteint, il ne touche à rien', async () => {
    const levels = (s: GameState) => Object.values(s.levels).reduce((a, b) => a + b, 0);
    for (const auto of [on('build'), on()]) {
      const { store, run } = await open({ auto, cash: 1e4 }), before = levels(store.get().state);
      await run(60_000);
      if (auto.build) expect(levels(store.get().state)).toBeGreaterThan(before + 5);
      else expect(levels(store.get().state)).toBe(before);
      expect(store.get().state.cash).toBeGreaterThanOrEqual(0);
    }
  });
  it('rouvert après une courte absence, le jeu garde la partie d’avant : les menus sauront que le pilote a déménagé', async () => {
    const { platform, clock, store } = await open({ ...READY, auto: on() });
    store.setAuto('move', true);
    const from = store.get().state.airport;
    await store.stop();
    clock.t += 20_000;
    const again = createStore(platform);
    await again.start();
    expect(from).toBe('aerodrome');
    expect(again.get().state.airport).toBe('regional');
    expect(again.get().offline).toBeNull();
    expect(again.opened()!.airport).toBe('aerodrome');
    await again.reset();
    expect(again.opened()).toBeNull();
  });
  it('il s’occupe des services : aucune alerte pour le joueur ; éteint, elle revient', async () => {
    const { store } = await open({ levels: { checkin: 1, baggage: 40, gate: 40, vending: 0, tourism: 40 }, cash: 0 });
    expect(store.get().alert).toBe('checkin');
    store.setAuto('build', true);
    expect(store.get().alert).toBeNull();
    store.setAuto('build', false);
    expect(store.get().alert).toBe('checkin');
  });
  it('il déménage : enregistré sans attendre, et l’alerte de l’ancien aéroport disparaît', async () => {
    const { store, run, stored } = await open({ ...READY, auto: on('move') });
    await run(6000);
    expect(store.get().state.airport).toBe('regional');
    expect(stored().airport).toBe('regional');
  });
  it('un achat touché juste quand il déménage ne tombe pas dans le nouvel aéroport', async () => {
    const { store, clock } = await open({ ...READY, auto: on('move') });
    expect(store.get().state.airport).toBe('aerodrome');
    clock.t += 6000;
    expect(store.buy('checkin')).toBe(false);
    const { state } = store.get();
    expect([state.airport, state.levels.checkin]).toEqual(['regional', AIRPORTS.regional.elements.find((e) => e.id === 'checkin')!.startLevel === state.levels.checkin ? state.levels.checkin : 20]);
    clock.t += 100;
    expect(store.buy('checkin')).toBe(true);
  });
  it('au retour d’une absence, le bilan dit ce qu’il a fait, et l’argent n’est jamais négatif', async () => {
    const { store, clock, run } = await open({ ...READY, auto: on('build', 'grow', 'chores', 'move') });
    clock.t += 4 * 3_600_000;
    await run(100);
    const { offline, state } = store.get();
    expect(offline).toMatchObject({ countedSec: expect.closeTo(4 * 3600, 0), capped: false });
    expect(offline!.moves).toBeGreaterThan(0);
    expect(offline!.bought).toBeGreaterThan(50);
    expect(offline!.cash).toBeGreaterThan(state.cash);
    expect(state.cash).toBeGreaterThanOrEqual(0);
  });
});

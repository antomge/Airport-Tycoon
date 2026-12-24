import { describe, expect, it } from 'vitest';
import { WING_UNIT } from '../content/envol.ts';
import type { GameState } from '../sim/types.ts';
import { fakePlatform } from './fake.ts';
import { MAIN_KEY, decode } from './save.ts';
import { createStore } from './store.ts';
import { arrival } from './trial.ts';

const DAY = 86_400_000;
async function open(patch: Partial<GameState>) {
  const fake = fakePlatform(), store = createStore(fake.platform, (now) => ({ ...arrival('international', now), ...patch }));
  await store.start();
  return { ...fake, store };
}

describe('Envol, récompenses et Miles', () => {
  it('s’envoler rend les Ailes gagnées, enregistre aussitôt, et un second toucher ne fait rien', async () => {
    const { store, mem, run } = await open({ earnedTotal: 400 * WING_UNIT, miles: 7 });
    expect(store.takeOff()).toBe(20);
    expect(store.takeOff()).toBeNull();
    const { state } = store.get();
    expect(state).toMatchObject({ airport: 'aerodrome', wings: 20, miles: 7 });
    await run(100);
    expect(decode(mem.data.get(MAIN_KEY)!)!.state.wings).toBe(20);
  });
  it('trois missions arrivent toutes seules ; une récompense ne se prend qu’une fois', async () => {
    const { store, run } = await open({ earnedTotal: 1e19 });
    await run(200);
    expect(store.get().state.missions).toHaveLength(3);
    expect(store.claimMission(0)).toBeNull();
    const before = store.get().state.miles, miles = store.claimStar('earned');
    expect(miles).toBeGreaterThan(0);
    expect(store.get().state.miles).toBe(before + miles!);
  });
  it('la récompense du jour revient le lendemain, même après des jours manqués', async () => {
    const { store, clock } = await open({ earnedTotal: 1e19 });
    expect(store.claimDaily()).toBeGreaterThan(0);
    expect(store.claimDaily()).toBeNull();
    clock.t += 9 * DAY;
    expect(store.claimDaily()).toBeGreaterThan(0);
    expect(store.get().state.daily.count).toBe(2);
  });
  it('les Miles achètent un boost et une décoration, jamais deux fois ni à crédit', async () => {
    const { store } = await open({ miles: 60 });
    expect(store.buyDecor('sunset')).toBe(true);
    expect(store.buyDecor('sunset')).toBe(false);
    expect(store.get().state.decor.livery).toBe('sunset');
    expect(store.wear('house')).toBe(true);
    expect(store.wear('gold')).toBe(false);
    expect(store.useBoost('double')).toEqual({ cash: 0 });
    expect(store.useBoost('double')).toBeNull();
    expect(store.get().state).toMatchObject({ miles: 0, boost: 7200 });
  });
});

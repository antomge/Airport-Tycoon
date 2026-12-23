import { describe, expect, it } from 'vitest';
import { AUTOS, autoOpen, computeFlow, takeOffAdvised } from '../sim/index.ts';
import type { AirportId } from '../sim/types.ts';
import { fakePlatform } from './fake.ts';
import { createStore } from './store.ts';
import { arrival } from './trial.ts';

const open = async (platform: ReturnType<typeof fakePlatform>['platform'], airport: AirportId) => {
  const store = createStore(platform, (now) => arrival(airport, now));
  await store.start();
  return store;
};

describe('version d’essai', () => {
  it('commence au national avec une équipe et de quoi acheter', async () => {
    const store = await open(fakePlatform().platform, 'national'), { state } = store.get();
    expect(state.airport).toBe('national');
    expect(state.team.services).toBeGreaterThan(0);
    expect(computeFlow(state).income).toBeGreaterThan(0);
    expect(store.buy('checkin')).toBe(true);
  });
  it('à l’international, l’Envol et la boutique s’essaient tout de suite', async () => {
    const store = await open(fakePlatform().platform, 'international');
    expect(store.useBoost('double')).not.toBeNull();
    expect(takeOffAdvised(store.get().state)).toBe(true);
    expect(store.takeOff()).toBeGreaterThan(0);
    expect(store.get().state.airport).toBe('aerodrome');
  });
  it('au grand hub et au mégahub, le pilote automatique s’essaie aussitôt : trois tâches, puis toutes', async () => {
    for (const [airport, tasks] of [['hub', 3], ['megahub', 5]] as const) {
      const store = await open(fakePlatform().platform, airport), { state } = store.get();
      expect(AUTOS.filter((id) => autoOpen(state, id)), airport).toHaveLength(tasks);
      expect(state.auto.build).toBe(false);
      expect(store.setAuto('build', true)).toBe(true);
      expect(computeFlow(state).income).toBeGreaterThan(0);
      expect(store.buy('checkin')).toBe(true);
    }
  });
  it('reprend la partie d’essai déjà commencée', async () => {
    const { platform } = fakePlatform(), first = await open(platform, 'national');
    first.buy('checkin');
    await first.stop();
    const { state } = (await open(platform, 'regional')).get();
    expect([state.airport, state.levels.checkin]).toEqual(['national', 2]);
  });
  it('tout effacer ramène au départ de l’essai, pas à l’aérodrome', async () => {
    const { platform } = fakePlatform(), store = await open(platform, 'national');
    store.buy('checkin');
    await store.reset();
    expect([store.get().state.airport, store.get().state.levels.checkin]).toEqual(['national', 1]);
    await store.stop();
    expect((await open(platform, 'regional')).get().state.airport).toBe('national');
  });
});

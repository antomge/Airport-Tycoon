import { describe, expect, it } from 'vitest';
import { computeFlow } from '../sim/index.ts';
import { fakePlatform } from './fake.ts';
import { MAIN_KEY, decode } from './save.ts';
import { createStore } from './store.ts';
import { prepare } from './trial.ts';

describe('version d’essai', () => {
  it('commence au national avec une équipe et de quoi acheter', async () => {
    const { platform } = fakePlatform();
    await prepare(platform, 'national');
    const store = createStore(platform);
    await store.start();
    const { state } = store.get();
    expect(state.airport).toBe('national');
    expect(state.team.services).toBeGreaterThan(0);
    expect(computeFlow(state).income).toBeGreaterThan(0);
    expect(store.buy('checkin')).toBe(true);
  });
  it('ne remplace jamais une partie d’essai déjà commencée', async () => {
    const { platform, mem } = fakePlatform();
    await prepare(platform, 'national');
    await prepare(platform, 'regional');
    expect(decode(mem.data.get(MAIN_KEY)!)!.state.airport).toBe('national');
  });
});

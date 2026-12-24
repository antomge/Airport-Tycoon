import { describe, expect, test } from 'vitest';
import { V1, V3 } from '../app/fake.ts';
import { decode } from '../app/save.ts';
import { buy, createState, live } from '../sim/index.ts';
import { decide, untouched } from './decide.ts';

const fresh = createState(0), old = decode(V3)!.state;

describe('partie neuve', () => {
  test('le temps qui passe ne la rend pas précieuse, un seul achat si', () => {
    const later = live(fresh, 60);
    expect(untouched(fresh)).toBe(true);
    expect(untouched(later)).toBe(true);
    expect(untouched(buy({ ...later, cash: 1e6 }, 'checkin', 1)!)).toBe(false);
  });
  test('une partie de la première version compte, même sans le compteur d’achats', () => {
    expect(decode(V1)!.state.stats.bought).toBe(0);
    expect(untouched(decode(V1)!.state)).toBe(false);
  });
});

// le tableau de la conception, ligne par ligne
test.each([
  ['le compte n’a pas encore de partie', { state: old, dirty: true, known: null }, null, 'send'],
  ['le compte a perdu sa partie', { state: old, dirty: false, known: 4 }, null, 'send'],
  ['partie neuve ici', { state: fresh, dirty: true, known: null }, { rev: 3 }, 'take'],
  ['partie neuve ici, effacée exprès, et le compte a avancé ailleurs', { state: fresh, dirty: true, known: 2 }, { rev: 3 }, 'take'],
  ['pas joué ici, le compte a avancé ailleurs', { state: old, dirty: false, known: 2 }, { rev: 3 }, 'take'],
  ['joué ici, le compte n’a pas bougé', { state: old, dirty: true, known: 3 }, { rev: 3 }, 'send'],
  ['pas joué ici, le compte n’a pas bougé', { state: old, dirty: false, known: 3 }, { rev: 3 }, 'send'],
  ['joué des deux côtés', { state: old, dirty: true, known: 2 }, { rev: 3 }, 'choose'],
  ['première connexion, une partie de chaque côté', { state: old, dirty: false, known: null }, { rev: 3 }, 'choose'],
] as const)('%s', (_, local, remote, verdict) => {
  expect(decide(local, remote)).toBe(verdict);
});

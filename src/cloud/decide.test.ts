import { describe, expect, test } from 'vitest';
import { V1, V3 } from '../app/fake.ts';
import { decode } from '../app/save.ts';
import { buy, createState, live } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';
import { decide, untouched, type Known } from './decide.ts';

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

// le tableau de la conception, ligne par ligne. `KNOWN` : la partie du compte vue en dernier, 40 gestes et 1000 s de jeu
const KNOWN = { rev: 2, game: 7, acts: 40, lastAct: 400, swap: false }, NEVER = { rev: null, game: 0, acts: 0, lastAct: 0, swap: false }, SELF = { owner: null, foreign: false }, OTHER = { owner: 'ana', foreign: true };
const game = (acts: number, more: Partial<GameState> = {}): GameState => ({ ...old, born: 7, acts, lastAct: acts * 10, playedSec: 1000, ...more });
const erased = { ...fresh, born: 8, acts: 1 }, damaged = { ...fresh, born: 9 };
test.each<[string, GameState, Known, typeof SELF | typeof OTHER, GameState | null, string]>([
  ['le compte n’a pas encore de partie', game(5), NEVER, SELF, null, 'send'],
  ['le compte a perdu sa partie', game(40), KNOWN, SELF, null, 'send'],
  ['le compte n’a pas de partie, celle d’ici vient d’un autre', game(40), { ...KNOWN, rev: null }, OTHER, null, 'choose'],
  ['le compte n’a pas de partie, un autre a commencé celle d’ici sans rien acheter', fresh, { ...KNOWN, rev: null }, OTHER, null, 'send'],
  ['première connexion, une partie de chaque côté', game(5), NEVER, SELF, game(9), 'choose'],
  ['première connexion, partie neuve ici', fresh, NEVER, SELF, game(9), 'take'],
  ['celle d’ici est à l’abri dans un autre compte', game(40), { ...KNOWN, rev: null }, OTHER, game(9, { born: 3 }), 'take'],
  ['celle d’ici vient d’un autre compte, et il lui manque des gestes', game(41), { ...KNOWN, rev: null }, OTHER, game(9, { born: 3 }), 'choose'],
  ['pas joué ici, joué ailleurs', game(40), KNOWN, SELF, game(45), 'take'],
  ['joué des deux côtés, autant de gestes', game(41), KNOWN, SELF, game(40, { lastAct: 399 }), 'choose'],
  ['joué des deux côtés', game(41), KNOWN, SELF, game(45), 'choose'],
  ['joué ici, l’autre appareil est resté ouvert', game(41), KNOWN, SELF, game(40, { playedSec: 1300 }), 'send'],
  ['joué ici, l’autre est resté ouvert des heures de plus', game(41), KNOWN, SELF, game(40, { playedSec: 9000 }), 'choose'],
  ['pas joué ici, l’autre est resté ouvert : le plus avancé des deux, ailleurs', game(40), KNOWN, SELF, game(40, { playedSec: 1300 }), 'take'],
  ['pas joué ici, l’autre est resté ouvert : le plus avancé des deux, ici', game(40), KNOWN, SELF, game(40, { playedSec: 900 }), 'send'],
  ['effacée exprès, l’autre appareil est resté ouvert', erased, KNOWN, SELF, game(40, { playedSec: 9000 }), 'send'],
  ['effacée exprès, mais joué ailleurs', erased, KNOWN, SELF, game(45), 'take'],
  ['sauvegarde d’ici abîmée : partie vierge', damaged, KNOWN, SELF, game(40), 'take'],
  ['sauvegarde d’ici abîmée : version plus ancienne', game(30), KNOWN, SELF, game(40), 'take'],
  ['le joueur a choisi celle d’ici, plus ancienne', game(30), { ...KNOWN, swap: true }, SELF, game(40, { playedSec: 9000 }), 'send'],
  ['il l’a choisie, mais on a encore joué ailleurs', game(30), { ...KNOWN, swap: true }, SELF, game(45), 'choose'],
])('%s', (_, here, known, origin, there, verdict) => {
  expect(decide(here, known, origin, there)).toBe(verdict);
});

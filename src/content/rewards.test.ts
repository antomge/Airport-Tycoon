import { expect, test } from 'vitest';
import { ADVISED, PERKS, WING_BONUS, WING_UNIT } from './envol.ts';
import { AWARDS, DAILY, GOALS_FROM, MISSIONS, MISSIONS_AT_ONCE } from './goals.ts';
import { BOOST_FACTOR, BOOST_MAX_SEC, BOOSTS, DECORS } from './market.ts';
import { AIRPORTS } from './airports.ts';

const whole = (n: number) => Number.isInteger(n) && n > 0;
const rising = (all: readonly number[]) => all.slice(1).every((n, i) => n > all[i]!);

test('l’Envol : +10 % par Aile, jamais conseillé sous +50 %, des avantages rangés du plus proche au plus lointain', () => {
  expect(WING_BONUS).toBe(0.1);
  expect(ADVISED).toBeGreaterThanOrEqual(1.5);
  // la première Aile se gagne à l'international, pas avant
  expect(WING_UNIT).toBeGreaterThan(10 * AIRPORTS.national.goal);
  expect(WING_UNIT).toBeLessThan(AIRPORTS.international.goal);
  expect(rising(PERKS.map((p) => p.wings))).toBe(true);
  for (const kind of ['cash', 'offline', 'levels', 'team', 'auto'] as const) {
    const values = PERKS.filter((p) => p.kind === kind).map((p) => p.value);
    // un avantage débloqué fait toujours mieux que le précédent, et que rien du tout
    expect(rising([{ cash: 1, offline: 8, levels: 1, team: 0, auto: 0 }[kind], ...values]), kind).toBe(true);
    expect(values.every(whole), kind).toBe(true);
  }
  expect(PERKS.filter((p) => p.kind === 'offline').at(-1)!.value).toBe(24);
  // les étages du pilote s'ouvrent un par un, le premier dès le premier Envol conseillé
  const autos = PERKS.filter((p) => p.kind === 'auto');
  expect(autos.map((p) => p.value)).toEqual([1, 2, 3, 4, 5]);
  expect(1 + WING_BONUS * autos[0]!.wings).toBeLessThanOrEqual(ADVISED);
  // des niveaux offerts ne remplissent jamais l'objectif à la place du joueur
  for (const { goalServiceLevel } of Object.values(AIRPORTS)) expect(Math.max(...PERKS.filter((p) => p.kind === 'levels').map((p) => p.value))).toBeLessThan(goalServiceLevel);
});

test('les missions : une par sorte, assez de sortes pour ne jamais retirer la même, des tailles qui ont un sens', () => {
  const all = Object.entries(MISSIONS);
  // il en faut une de libre quand on remplace la troisième
  expect(all.length).toBeGreaterThan(MISSIONS_AT_ONCE);
  for (const [kind, m] of all) {
    expect(m.kind).toBe(kind);
    expect(whole(m.miles), kind).toBe(true);
    expect(0 < m.size[0] && m.size[0] < m.size[1], kind).toBe(true);
    // un nombre choisi à la main reste petit : il ne grandit pas avec le joueur
    if (!m.per) expect(m.size[1], kind).toBeLessThanOrEqual(100);
  }
  expect(GOALS_FROM).toBeLessThan(AIRPORTS.aerodrome.goal / 10);
});

test('les succès : trois paliers de plus en plus durs, de mieux en mieux payés', () => {
  expect(Object.keys(AWARDS)).toHaveLength(11);
  for (const [id, { id: own, steps, miles }] of Object.entries(AWARDS)) {
    expect(own).toBe(id);
    expect(steps.every(whole) && rising(steps), id).toBe(true);
    expect(miles.every(whole) && rising(miles), id).toBe(true);
  }
  // le dernier palier demande tous les aéroports, ni plus ni moins
  expect(AWARDS.airports.steps[2]).toBe(Object.keys(AIRPORTS).length);
  // on ne demande jamais plus de boutiques qu'il n'en existe
  expect(AWARDS.shops.steps[2]).toBeLessThanOrEqual(Math.max(...Object.values(AIRPORTS).map((a) => a.elements.filter((e) => e.family === 'shop').length)));
});

test('la récompense du jour : une semaine, dont le dernier jour est le plus beau', () => {
  expect(DAILY).toHaveLength(7);
  expect(DAILY.every(whole)).toBe(true);
  expect(Math.max(...DAILY.slice(0, 6))).toBeLessThan(DAILY[6]!);
});

test('la boutique : six livrées et six styles, un seul gratuit de chaque, et des boosts qui servent', () => {
  for (const slot of ['livery', 'style'] as const) {
    const all = Object.values(DECORS).filter((d) => d.slot === slot);
    expect(all, slot).toHaveLength(6);
    expect(all.filter((d) => d.miles === 0), slot).toHaveLength(1);
    expect(all.every((d) => d.miles === 0 || whole(d.miles)), slot).toBe(true);
  }
  for (const [id, d] of Object.entries(DECORS)) expect(d.id).toBe(id);
  for (const [id, b] of Object.entries(BOOSTS)) { expect(b.id).toBe(id); expect(whole(b.miles), id).toBe(true); }
  expect(BOOST_FACTOR).toBeGreaterThan(1);
  // un nombre entier de boosts remplit la réserve
  expect(BOOST_MAX_SEC % BOOSTS.double.sec).toBe(0);
  // appeler un VIP coûte plus que ce qu'une mission de petites actions rapporte : pas de Miles sans fin
  expect(BOOSTS.vip.miles * MISSIONS.events.size[0]).toBeGreaterThan(MISSIONS.events.miles);
});

import { expect, test } from 'vitest';
import { AIRPORTS } from '../src/content/airports.ts';
import { TEXTS } from '../src/content/i18n.ts';
import { LISTING, SHOTS } from './listing.ts';

const both = Object.entries(LISTING) as ['fr' | 'en', (typeof LISTING)['fr']][];

test.each(both)('fiche %s : dans les longueurs de Google Play', (_, { name, short, full, news }) => {
  expect(name.length).toBeLessThanOrEqual(30);
  expect(short.length).toBeLessThanOrEqual(80);
  expect(full.length).toBeLessThanOrEqual(4000);
  expect(news.length).toBeLessThanOrEqual(500);
});

test.each(both)('fiche %s : ni promesse de classement, ni prix, ni appel aux enfants', (_, { name, short, full }) => {
  // refusés par Google dans un nom ou un résumé
  expect(`${name} ${short}`).not.toMatch(/gratuit|free|meilleur|best|n° ?1|#1|top|nouveau|new\b|!/i);
  expect(full).not.toMatch(/enfant|kid|child/i);
});

test('elle parle du jeu tel qu’il est : autant d’aéroports, et leurs vrais noms', () => {
  expect(Object.keys(AIRPORTS)).toHaveLength(6);
  expect(LISTING.fr.full).toContain('SIX AÉROPORTS');
  expect(LISTING.en.full).toContain('SIX AIRPORTS');
  for (const lang of ['fr', 'en'] as const) for (const id of ['aerodrome', 'hub', 'megahub'] as const) expect(LISTING[lang].full.toLowerCase()).toContain(TEXTS[lang][`airport.${id}`].toLowerCase());
});

test('les deux langues ont les mêmes parties et les mêmes captures', () => {
  const shape = (s: string) => s.split('\n').map((l) => (l === '' ? '' : l.startsWith('•') ? '•' : l === l.toUpperCase() ? 'T' : 'p')).join('');
  expect(shape(LISTING.en.full)).toBe(shape(LISTING.fr.full));
  for (const [, { shots }] of both) expect(Object.keys(shots)).toEqual([...SHOTS]);
});

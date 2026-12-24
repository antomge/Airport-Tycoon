import { describe, expect, test } from 'vitest';
import { AIRPORTS } from './airports.ts';
import { TEXTS, elementName, shortName, t, tn, type Key, type Lang } from './i18n.ts';

const keys = Object.keys(TEXTS.fr) as Key[];
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('textes', () => {
  test('mêmes clés en français et en anglais, aucune vide', () => {
    expect(Object.keys(TEXTS.en).sort()).toEqual([...keys].sort());
    for (const k of keys) for (const l of ['fr', 'en'] as const) expect(TEXTS[l][k].trim(), `${l} ${k}`).not.toBe('');
  });
  test('mêmes valeurs à remplir dans les deux langues', () => {
    for (const k of keys) expect(holes(TEXTS.en[k]), k).toEqual(holes(TEXTS.fr[k]));
  });
  test('typographie : insécables en français, apostrophes courbes partout', () => {
    for (const k of keys) {
      expect(TEXTS.fr[k], k).not.toMatch(/ [!?;:$%»]|« |[^\s\u202f\u00a0][!?;]/);
      expect(TEXTS.en[k], k).not.toMatch(/\s[!?;:%]/);
      for (const l of ['fr', 'en'] as const) expect(TEXTS[l][k], k).not.toContain("'");
    }
  });
  test('un singulier va toujours avec son pluriel, et un nombre ne quitte pas son unité', () => {
    for (const k of keys) {
      if (k.endsWith('.one')) expect(keys, k).toContain(k.slice(0, -4));
      for (const l of ['fr', 'en'] as const) expect(TEXTS[l][k], k).not.toMatch(/\} (h|Ailes?|Miles?|Wings?)\b/);
    }
  });
  test('le français tutoie', () => {
    for (const k of keys) expect(TEXTS.fr[k], k).not.toMatch(/\b(vous|votre|vos)\b/i);
  });
});

test('t remplace les valeurs et garde visibles celles qui manquent', () => {
  expect(t('fr', 'row.level', { level: 12 })).toBe('Niv. 12');
  expect(t('en', 'buy.done', { name: 'Gate' })).toBe('Gate, level {level}.');
});

test('tn accorde avec le nombre : zéro est singulier en français, pluriel en anglais', () => {
  const wings = (lang: Lang, n: number) => tn(lang, 'wings.n', n, { n }).replace(/\s/g, ' ');
  expect([0, 1, 2].map((n) => wings('fr', n))).toEqual(['0 Aile', '1 Aile', '2 Ailes']);
  expect([0, 1, 2].map((n) => wings('en', n))).toEqual(['0 Wings', '1 Wing', '2 Wings']);
  // sans singulier écrit, le texte habituel sert
  expect(tn('fr', 'award.do.vip', 1, { n: 1 })).toBe('Accueille 1 VIP');
});

test('certains services changent de nom avec l’aéroport', () => {
  expect(elementName('fr', 'aerodrome', 'checkin')).toBe('Accueil');
  expect(elementName('fr', 'regional', 'checkin')).toBe('Enregistrement');
  expect(elementName('fr', 'regional', 'gate')).toBe('Portes d’embarquement');
  expect(elementName('en', 'aerodrome', 'vending')).toBe('Vending machine');
});

test('le nom court ne vaut que là où le nom entier est long', () => {
  expect(shortName('fr', 'regional', 'gate')).toBe('Embarquement');
  expect(shortName('fr', 'aerodrome', 'gate')).toBe('Porte');
  expect(shortName('fr', 'regional', 'checkin')).toBe('Enregistrement');
});

test('chaque élément de chaque aéroport a un nom et une description', () => {
  for (const air of Object.values(AIRPORTS)) {
    for (const e of air.elements) {
      for (const lang of ['fr', 'en'] satisfies Lang[]) {
        expect(elementName(lang, air.id, e.id)).toBeTruthy();
        expect(t(lang, `about.${e.id}`)).toBeTruthy();
      }
    }
  }
});

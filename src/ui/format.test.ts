import { describe, expect, test } from 'vitest';
import { brief, count, countdown, counter, duration, money, percent, price, rate, tally } from './format.ts';

/** espace fine insécable */
const F = '\u202f', H = '\u00a0';

describe('money', () => {
  test('en français, entier jusqu’au million puis suffixes', () => {
    expect(money(0, 'fr')).toBe(`0${F}$`);
    expect(money(950, 'fr')).toBe(`950${F}$`);
    expect(money(12_480, 'fr')).toBe(`12${F}480${F}$`);
    expect(money(999_999.9, 'fr')).toBe(`999${F}999${F}$`);
    expect(money(1.24e6, 'fr')).toBe(`1,24${F}M$`);
    expect(money(3.5e9, 'fr')).toBe(`3,5${F}Md$`);
    expect(money(1.2e12, 'fr')).toBe(`1,2${F}T$`);
    expect(money(1e15, 'fr')).toBe(`1${F}aa$`);
    expect(money(2.5e18, 'fr')).toBe(`2,5${F}ab$`);
  });
  test('en anglais, le dollar passe devant', () => {
    expect(money(12_480, 'en')).toBe('$12,480');
    expect(money(1.24e6, 'en')).toBe('$1.24M');
    expect(money(3.5e9, 'en')).toBe('$3.5B');
    expect(money(1.2e12, 'en')).toBe('$1.2T');
  });
  test('ne dépasse jamais 9 caractères, jusqu’à 1e300', () => {
    for (const lang of ['fr', 'en'] as const) {
      for (let e = 0; e <= 300; e++) {
        for (const m of [1, 1.24, 9.999, 9.9999999]) {
          const s = money(m * 10 ** e, lang);
          expect(s.length, s).toBeLessThanOrEqual(9);
          expect(s).not.toMatch(/NaN|undefined|e\+/);
        }
      }
    }
  });
  test('n’annonce jamais plus que ce qu’on possède, ni un prix trop bas', () => {
    expect(money(12.9, 'fr')).toBe(`12${F}$`);
    expect(money(1_239_999, 'fr')).toBe(`1,23${F}M$`);
    expect(price(12.1, 'fr')).toBe(`13${F}$`);
    expect(price(12, 'fr')).toBe(`12${F}$`);
    expect(price(1_231_000, 'fr')).toBe(`1,24${F}M$`);
    expect(price(1.24e6, 'fr')).toBe(`1,24${F}M$`);
    expect(price(999_999.5, 'fr')).toBe(`1${F}M$`);
    expect(price(999_999_999, 'fr')).toBe(`1${F}Md$`);
  });
  test('supporte les valeurs impossibles', () => {
    expect(money(NaN, 'fr')).toBe(`0${F}$`);
    expect(money(-0.2, 'fr')).toBe(`0${F}$`);
    expect(money(-50, 'fr')).toBe(`\u221250${F}$`);
    expect(money(Infinity, 'en')).toBe('$∞');
  });
});

test('jusqu’à 1e300, tout reste court, lisible et de plus en plus grand', () => {
  for (const lang of ['fr', 'en'] as const) {
    const seen = new Set<string>();
    for (let e = 4; e <= 300; e++) {
      const text = brief(1.24 * 10 ** e, lang);
      expect(text.length, text).toBeLessThanOrEqual(8);
      // la carte ne sait dessiner que ces caractères : voir GLYPH_NAMES dans art/people.ts
      expect(text, text).toMatch(/^[\d.,\s$]+(k|K|M|Md|B|T|[a-z]{2})?\$?$/);
      expect(rate(1.24 * 10 ** e, lang, true).length).toBeLessThanOrEqual(11);
      expect(count(1.24 * 10 ** e, lang).length).toBeLessThanOrEqual(7);
      seen.add(text);
    }
    expect(seen.size).toBe(297);
  }
});

test('count court : milliers abrégés dès 10 000', () => {
  expect(count(5600, 'fr', true)).toBe(`5${F}600`);
  expect(count(70_400, 'fr', true)).toBe(`70,4${F}k`);
  expect(count(70_400, 'fr')).toBe(`70${F}400`);
});

test('counter garde sa largeur quand il passe un compte rond', () => {
  expect(counter(1.2e6, 'fr')).toBe(`1,20${F}M$`);
  expect(counter(12e6, 'fr')).toBe(`12,0${F}M$`);
  expect(counter(950, 'fr')).toBe(`950${F}$`);
});

test('rate montre les petits revenus et raccourcit les grands', () => {
  expect(rate(0, 'fr')).toBe(`+0${F}$/s`);
  expect(rate(0.05, 'fr')).toBe(`+0,05${F}$/s`);
  expect(rate(0.4, 'fr')).toBe(`+0,4${F}$/s`);
  expect(rate(3, 'en')).toBe('+$3/s');
  expect(rate(386.7, 'fr')).toBe(`+386${F}$/s`);
  expect(rate(12_480, 'fr')).toBe(`+12${F}480${F}$/s`);
  expect(rate(12_480, 'fr', true)).toBe(`+12,4${F}k$/s`);
  expect(rate(1.29e6, 'en', true)).toBe('+$1.2M/s');
});

test('count, percent et duration', () => {
  expect(count(4.5, 'fr')).toBe('4,5');
  expect(count(96.4, 'fr')).toBe('96');
  expect(count(12_480, 'en')).toBe('12,480');
  expect(count(-1, 'fr')).toBe('0');
  expect(percent(0.9999, 'fr')).toBe(`99${F}%`);
  expect(percent(1, 'en')).toBe('100%');
  expect(duration(20, 'fr')).toBe(`1${H}min`);
  expect(duration(11_520, 'fr')).toBe(`3${H}h${H}12${H}min`);
  expect(duration(28_800, 'en')).toBe(`8${H}h`);
  expect(duration(187_200, 'fr')).toBe(`2${H}j${H}4${H}h`);
});

test('compte à rebours : heures, minutes ou secondes, jamais zéro tant qu’il reste du temps', () => {
  expect(countdown(0.1)).toBe(`1${H}s`);
  expect(countdown(24)).toBe(`24${H}s`);
  expect(countdown(60)).toBe(`60${H}s`);
  expect(countdown(60.5)).toBe(`2${H}min`);
  expect(countdown(2700)).toBe(`45${H}min`);
  expect(countdown(3600)).toBe(`1${H}h`);
  expect(countdown(3601)).toBe(`1${H}h${H}01`);
  expect(countdown(7140)).toBe(`1${H}h${H}59`);
});

test('Ailes et Miles : exacts jusqu’à cinq chiffres, puis en court', () => {
  expect(tally(0, 'fr')).toBe('0');
  expect(tally(99_999, 'fr')).toBe(`99${F}999`);
  expect(tally(123_456, 'en')).toBe(`123${F}K`);
  expect(tally(1.5e9, 'fr')).toBe(`1,5${F}Md`);
});

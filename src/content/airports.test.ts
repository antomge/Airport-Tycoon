import { expect, test } from 'vitest';
import { AIRPORTS } from './airports.ts';

const all = Object.entries(AIRPORTS);

test('chaque aéroport porte son identifiant et mène à un aéroport connu', () => {
  for (const [id, air] of all) {
    expect(air.id).toBe(id);
    if (air.next) expect(AIRPORTS[air.next]).toBeDefined();
  }
});

test('identifiants uniques dans chaque aéroport', () => {
  for (const [, air] of all) expect(new Set(air.elements.map((e) => e.id)).size).toBe(air.elements.length);
});

test('chaque service d’un circuit existe, et chaque service sert à un circuit', () => {
  for (const [, air] of all) {
    const services = air.elements.filter((e) => e.family === 'service').map((e) => e.id).sort();
    expect([...new Set([...air.departures, ...air.arrivals])].sort()).toEqual(services);
  }
});

test('croissances entre 1,07 et 1,15', () => {
  for (const [, air] of all) for (const e of air.elements) {
    expect(e.growth, e.id).toBeGreaterThanOrEqual(1.07);
    expect(e.growth, e.id).toBeLessThanOrEqual(1.15);
  }
});

test('toutes les valeurs sont finies et positives', () => {
  for (const [, air] of all) {
    for (const v of [air.startCash, air.ticket, air.arrivalTax, air.goal, air.goalServiceLevel]) expect(Number.isFinite(v) && v > 0).toBe(true);
    expect(air.saleShare).toBeGreaterThanOrEqual(0);
    expect(air.saleShare).toBeLessThanOrEqual(1);
    for (const e of air.elements) {
      for (const [k, v] of Object.entries(e)) {
        if (typeof v === 'number' && k !== 'startLevel') expect(Number.isFinite(v) && v > 0, `${e.id}.${k}`).toBe(true);
      }
      expect(Number.isInteger(e.startLevel) && e.startLevel >= 0).toBe(true);
      if (e.family === 'shop') expect(e.buyRate).toBeLessThanOrEqual(1);
    }
  }
});

test('on démarre avec tous les services et au moins un avion, et de quoi faire un premier achat', () => {
  for (const [, air] of all) {
    expect(air.elements.every((e) => e.family !== 'service' || e.startLevel >= 1)).toBe(true);
    expect(air.elements.some((e) => e.family === 'plane' && e.startLevel >= 1)).toBe(true);
    expect(air.elements.some((e) => e.baseCost * e.growth ** e.startLevel <= air.startCash)).toBe(true);
  }
});

test('le régional propose tout ce que proposait l’aérodrome, et davantage', () => {
  const ids = AIRPORTS.regional.elements.map((e) => e.id);
  for (const e of AIRPORTS.aerodrome.elements) expect(ids).toContain(e.id);
  expect(ids.length).toBeGreaterThan(AIRPORTS.aerodrome.elements.length);
});

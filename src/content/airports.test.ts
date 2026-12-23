import { expect, test } from 'vitest';
import { AIRPORTS } from './airports.ts';
import { EVENT_GAP, EVENTS, HELP_SHARE } from './events.ts';
import { TEAM } from './team.ts';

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

test('chaque aéroport propose tout ce que proposait le précédent, et davantage', () => {
  for (const [, air] of all) if (air.next) {
    const before = air.elements.map((e) => e.id), after = AIRPORTS[air.next].elements.map((e) => e.id);
    expect(after).toEqual(expect.arrayContaining(before));
    expect(after.length).toBeGreaterThan(before.length);
    expect(AIRPORTS[air.next].goal).toBeGreaterThan(air.goal);
  }
});

test('l’équipe : un responsable par famille, une petite action chacun, des prix qui montent', () => {
  const team = Object.entries(TEAM);
  expect(team.map(([, t]) => t.family).sort()).toEqual(['plane', 'service', 'shop']);
  expect(team.map(([, t]) => t.helps).sort()).toEqual(Object.keys(EVENTS).sort());
  for (const [id, t] of team) {
    expect(t.id).toBe(id);
    expect(t.baseCost).toBeGreaterThan(0);
    expect(t.growth).toBeGreaterThan(1);
    expect(t.perLevel).toBeGreaterThan(0);
  }
});

test('les petites actions : chacune donne quelque chose, et finit avant la suivante', () => {
  for (const [kind, e] of Object.entries(EVENTS)) {
    expect(e.kind).toBe(kind);
    expect(e.weight).toBeGreaterThan(0);
    expect(e.worth + e.rush).toBeGreaterThan(0);
    // assez de temps pour réagir
    expect(e.stays).toBeGreaterThanOrEqual(15);
    expect(e.stays).toBeLessThan(EVENT_GAP[0]);
  }
  expect(HELP_SHARE > 0 && HELP_SHARE < 1).toBe(true);
});

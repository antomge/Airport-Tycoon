import type { AirportDef, AirportId } from '../sim/types.ts';

/**
 * Données d'équilibrage. Les tests de rythme (src/sim/pacing.test.ts) gardent ces valeurs honnêtes.
 * Principe : les services lents au départ ont une petite croissance, les rapides une grande. Leurs prix se
 * rejoignent donc au fil de la partie, et le goulot passe de l'un à l'autre au lieu de rester au même endroit.
 */
export const AIRPORTS: Record<AirportId, AirportDef> = {
  aerodrome: {
    id: 'aerodrome', next: 'regional', startCash: 10, saleShare: 0.1, ticket: 4, arrivalTax: 1,
    departures: ['checkin', 'baggage', 'gate'], arrivals: ['baggage'],
    goal: 250_000, goalServiceLevel: 25,
    elements: [
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 4, growth: 1.12, capacity: 6 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 10, growth: 1.15, capacity: 8 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 6, growth: 1.14, capacity: 9 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 900, growth: 1.13, buyRate: 0.1, basket: 2 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 4, growth: 1.14, seats: 4, turnaroundSec: 24, landingFee: 3, stands: 1 },
    ],
  },
  regional: {
    id: 'regional', next: null, startCash: 100_000, saleShare: 0.1, ticket: 120, arrivalTax: 30,
    departures: ['checkin', 'baggage', 'security', 'gate'], arrivals: ['carousel'],
    goal: 45_000_000_000, goalServiceLevel: 50,
    elements: [
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 2_400, growth: 1.11, capacity: 70 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 3_500, growth: 1.14, capacity: 80 },
      { family: 'service', id: 'security', startLevel: 1, baseCost: 2_200, growth: 1.11, capacity: 60 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 6_000, growth: 1.15, capacity: 90 },
      { family: 'service', id: 'carousel', startLevel: 1, baseCost: 1_600, growth: 1.13, capacity: 66 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 45_000, growth: 1.15, buyRate: 0.4, basket: 6 },
      { family: 'shop', id: 'coffee', startLevel: 0, baseCost: 1_700_000, growth: 1.11, buyRate: 0.7, basket: 20 },
      { family: 'shop', id: 'press', startLevel: 0, baseCost: 60_000_000, growth: 1.11, buyRate: 0.6, basket: 70 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 3_000, growth: 1.15, seats: 25, turnaroundSec: 20, landingFee: 600, stands: 1 },
      { family: 'plane', id: 'turboprop', startLevel: 0, baseCost: 950_000, growth: 1.12, seats: 72, turnaroundSec: 30, landingFee: 5_000, stands: 1 },
    ],
  },
};

import type { AirportDef, AirportId } from '../sim/types.ts';

/** Données d'équilibrage. Les tests de rythme (src/sim/pacing.test.ts) gardent ces valeurs honnêtes. */
export const AIRPORTS: Record<AirportId, AirportDef> = {
  aerodrome: {
    id: 'aerodrome', next: 'regional', startCash: 20, saleShare: 0.1, ticket: 4, arrivalTax: 1,
    departures: ['checkin', 'baggage', 'gate'], arrivals: ['baggage'],
    goal: 60_000, goalServiceLevel: 10,
    elements: [
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 8, growth: 1.1, capacity: 6 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 12, growth: 1.1, capacity: 8 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 16, growth: 1.1, capacity: 9 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 60, growth: 1.12, buyRate: 0.3, basket: 2 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 30, growth: 1.12, seats: 4, turnaroundSec: 24, landingFee: 5, stands: 1 },
    ],
  },
  regional: {
    id: 'regional', next: null, startCash: 1500, saleShare: 0.1, ticket: 14, arrivalTax: 4,
    departures: ['checkin', 'baggage', 'security', 'gate'], arrivals: ['carousel'],
    goal: 40_000_000, goalServiceLevel: 40,
    elements: [
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 400, growth: 1.1, capacity: 40 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 500, growth: 1.1, capacity: 46 },
      { family: 'service', id: 'security', startLevel: 1, baseCost: 600, growth: 1.1, capacity: 44 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 700, growth: 1.1, capacity: 52 },
      { family: 'service', id: 'carousel', startLevel: 1, baseCost: 550, growth: 1.1, capacity: 44 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 900, growth: 1.11, buyRate: 0.35, basket: 5 },
      { family: 'shop', id: 'coffee', startLevel: 0, baseCost: 9_000, growth: 1.12, buyRate: 0.3, basket: 24 },
      { family: 'shop', id: 'press', startLevel: 0, baseCost: 80_000, growth: 1.12, buyRate: 0.22, basket: 110 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 800, growth: 1.11, seats: 12, turnaroundSec: 20, landingFee: 60, stands: 1 },
      { family: 'plane', id: 'turboprop', startLevel: 0, baseCost: 6_000, growth: 1.12, seats: 48, turnaroundSec: 40, landingFee: 420, stands: 1 },
    ],
  },
};

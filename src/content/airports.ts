import type { AirportDef, AirportId } from '../sim/types.ts';

/**
 * Données d'équilibrage. src/sim/pacing.test.ts (durées) et balance.test.ts (plaisir) gardent ces valeurs honnêtes.
 * Principe : les services lents au départ ont une petite croissance, les rapides une grande. Leurs prix se
 * rejoignent donc au fil de la partie, et le goulot passe de l'un à l'autre au lieu de rester au même endroit.
 * Au national, chaque nouveauté coûte ce qu'une absence de plus rapporte : une ou deux s'ouvrent à chaque visite.
 */
export const AIRPORTS: Record<AirportId, AirportDef> = {
  aerodrome: {
    id: 'aerodrome', next: 'regional', startCash: 10, saleShare: 0.1, ticket: 4, arrivalTax: 1,
    departures: ['checkin', 'baggage', 'gate'], arrivals: ['baggage'],
    goal: 250_000, goalServiceLevel: 25, team: false, takeOff: false,
    elements: [
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 4, growth: 1.12, capacity: 6 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 10, growth: 1.15, capacity: 8 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 6, growth: 1.14, capacity: 9 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 900, growth: 1.13, buyRate: 0.1, basket: 2 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 4, growth: 1.14, seats: 4, turnaroundSec: 24, landingFee: 3, stands: 1 },
    ],
  },
  regional: {
    id: 'regional', next: 'national', startCash: 200_000, saleShare: 0.1, ticket: 120, arrivalTax: 30,
    departures: ['checkin', 'baggage', 'security', 'gate'], arrivals: ['carousel'],
    goal: 45_000_000_000, goalServiceLevel: 50, team: true, takeOff: false,
    elements: [
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 3_000, growth: 1.11, capacity: 70 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 4_400, growth: 1.14, capacity: 80 },
      { family: 'service', id: 'security', startLevel: 1, baseCost: 2_750, growth: 1.11, capacity: 60 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 7_500, growth: 1.15, capacity: 90 },
      { family: 'service', id: 'carousel', startLevel: 1, baseCost: 2_000, growth: 1.13, capacity: 66 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 56_000, growth: 1.15, buyRate: 0.4, basket: 6 },
      { family: 'shop', id: 'coffee', startLevel: 0, baseCost: 3_200_000, growth: 1.13, buyRate: 0.7, basket: 20 },
      { family: 'shop', id: 'press', startLevel: 0, baseCost: 90_000_000, growth: 1.13, buyRate: 0.6, basket: 120 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 6_000, growth: 1.15, seats: 25, turnaroundSec: 20, landingFee: 600, stands: 1 },
      { family: 'plane', id: 'turboprop', startLevel: 0, baseCost: 2_500_000, growth: 1.12, seats: 110, turnaroundSec: 30, landingFee: 60_000, stands: 1 },
    ],
  },
  national: {
    id: 'national', next: 'international', startCash: 60_000_000_000, saleShare: 0.1, ticket: 1_200_000, arrivalTax: 300_000,
    departures: ['parking', 'checkin', 'baggage', 'security', 'gate'], arrivals: ['carousel'],
    goal: 1e18, goalServiceLevel: 100, team: true, takeOff: false,
    elements: [
      { family: 'service', id: 'parking', startLevel: 1, baseCost: 8.4e8, growth: 1.11, capacity: 610 },
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 6.6e8, growth: 1.12, capacity: 630 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 1.3e9, growth: 1.14, capacity: 870 },
      { family: 'service', id: 'security', startLevel: 1, baseCost: 1.4e9, growth: 1.11, capacity: 670 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 2e9, growth: 1.15, capacity: 840 },
      { family: 'service', id: 'carousel', startLevel: 1, baseCost: 7e8, growth: 1.13, capacity: 660 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 2e10, growth: 1.15, buyRate: 0.5, basket: 40_000 },
      { family: 'shop', id: 'coffee', startLevel: 0, baseCost: 7e12, growth: 1.14, buyRate: 0.7, basket: 200_000 },
      { family: 'shop', id: 'press', startLevel: 0, baseCost: 1.3e14, growth: 1.14, buyRate: 0.5, basket: 1_400_000 },
      { family: 'shop', id: 'cafe', startLevel: 0, baseCost: 2.5e15, growth: 1.14, buyRate: 0.6, basket: 5_000_000 },
      { family: 'shop', id: 'souvenirs', startLevel: 0, baseCost: 3e16, growth: 1.14, buyRate: 0.4, basket: 60_000_000 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 7e8, growth: 1.15, seats: 120, turnaroundSec: 20, landingFee: 2e7, stands: 1 },
      { family: 'plane', id: 'turboprop', startLevel: 1, baseCost: 1.9e9, growth: 1.14, seats: 300, turnaroundSec: 30, landingFee: 8e7, stands: 1 },
      { family: 'plane', id: 'jet', startLevel: 0, baseCost: 9e11, growth: 1.13, seats: 900, turnaroundSec: 40, landingFee: 1.4e10, stands: 2 },
    ],
  },
  // On s'en envole vers le troisième jour, bien avant son objectif : il mènera au grand hub, après deux Envols environ.
  international: {
    id: 'international', next: null, startCash: 4e17, saleShare: 0.1, ticket: 3e11, arrivalTax: 7.5e10,
    departures: ['parking', 'checkin', 'baggage', 'security', 'customs', 'gate'], arrivals: ['customs', 'carousel'],
    goal: 3e28, goalServiceLevel: 150, team: true, takeOff: true,
    elements: [
      { family: 'service', id: 'parking', startLevel: 1, baseCost: 4e15, growth: 1.11, capacity: 6_100 },
      { family: 'service', id: 'checkin', startLevel: 1, baseCost: 2.1e15, growth: 1.12, capacity: 6_300 },
      { family: 'service', id: 'baggage', startLevel: 1, baseCost: 7.9e15, growth: 1.14, capacity: 8_700 },
      { family: 'service', id: 'security', startLevel: 1, baseCost: 6.6e15, growth: 1.135, capacity: 7_700 },
      { family: 'service', id: 'customs', startLevel: 1, baseCost: 5.5e15, growth: 1.12, capacity: 7_400 },
      { family: 'service', id: 'gate', startLevel: 1, baseCost: 1.25e16, growth: 1.15, capacity: 8_400 },
      { family: 'service', id: 'carousel', startLevel: 1, baseCost: 3.6e15, growth: 1.13, capacity: 5_200 },
      { family: 'shop', id: 'vending', startLevel: 0, baseCost: 1e17, growth: 1.15, buyRate: 0.5, basket: 4e9 },
      { family: 'shop', id: 'coffee', startLevel: 0, baseCost: 7.5e18, growth: 1.14, buyRate: 0.7, basket: 2.8e10 },
      { family: 'shop', id: 'press', startLevel: 0, baseCost: 1.2e20, growth: 1.14, buyRate: 0.5, basket: 2e11 },
      { family: 'shop', id: 'cafe', startLevel: 0, baseCost: 1.5e21, growth: 1.14, buyRate: 0.6, basket: 1.5e12 },
      { family: 'shop', id: 'souvenirs', startLevel: 0, baseCost: 3.8e22, growth: 1.14, buyRate: 0.4, basket: 4.2e12 },
      { family: 'shop', id: 'dutyfree', startLevel: 0, baseCost: 2e23, growth: 1.14, buyRate: 0.5, basket: 6.3e12 },
      { family: 'shop', id: 'restaurant', startLevel: 0, baseCost: 7.2e23, growth: 1.14, buyRate: 0.4, basket: 1.2e13 },
      { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 3.5e15, growth: 1.15, seats: 600, turnaroundSec: 20, landingFee: 5e13, stands: 1 },
      { family: 'plane', id: 'turboprop', startLevel: 1, baseCost: 1e16, growth: 1.14, seats: 1_500, turnaroundSec: 30, landingFee: 2e14, stands: 1 },
      { family: 'plane', id: 'jet', startLevel: 1, baseCost: 2e16, growth: 1.13, seats: 1_600, turnaroundSec: 40, landingFee: 3e14, stands: 2 },
      { family: 'plane', id: 'widebody', startLevel: 0, baseCost: 2.2e19, growth: 1.13, seats: 14_000, turnaroundSec: 60, landingFee: 3e16, stands: 2 },
    ],
  },
};

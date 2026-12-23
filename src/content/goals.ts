import type { AwardDef, AwardId, MissionDef, MissionKind } from '../sim/types.ts';

/** Missions et succès s'ouvrent une fois cette somme gagnée : pas pendant les toutes premières minutes. */
export const GOALS_FROM = 1_000;
export const MISSIONS_AT_ONCE = 3;

/** Les petits objectifs du moment. Trois à la fois, jamais deux de la même sorte. */
export const MISSIONS: Record<MissionKind, MissionDef> = {
  earn: { kind: 'earn', count: 'earnedRun', per: 'income', size: [8, 15], miles: 3 },
  pax: { kind: 'pax', count: 'pax', per: 'pax', size: [8, 15], miles: 3 },
  flights: { kind: 'flights', count: 'flights', per: 'flights', size: [6, 12], miles: 3 },
  buy: { kind: 'buy', count: 'bought', per: null, size: [15, 40], miles: 3 },
  events: { kind: 'events', count: 'events', per: null, size: [2, 4], miles: 4 },
  milestones: { kind: 'milestones', count: 'milestones', per: null, size: [1, 3], miles: 4 },
};

/** Les succès racontent toute la partie : trois étoiles chacun, jamais perdues. */
export const AWARDS: Record<AwardId, AwardDef> = {
  pax: { id: 'pax', count: 'pax', steps: [10_000, 100_000_000, 100_000_000_000], miles: [5, 20, 60] },
  flights: { id: 'flights', count: 'flights', steps: [500, 20_000, 500_000], miles: [5, 20, 60] },
  earned: { id: 'earned', count: 'earnedTotal', steps: [1e6, 1e18, 1e27], miles: [5, 20, 60] },
  airports: { id: 'airports', count: 'airports', steps: [2, 4, 6], miles: [10, 30, 100] },
  vip: { id: 'vip', count: 'vip', steps: [5, 50, 300], miles: [5, 20, 60] },
  bag: { id: 'bag', count: 'bag', steps: [10, 100, 600], miles: [5, 20, 60] },
  rush: { id: 'rush', count: 'rush', steps: [8, 80, 500], miles: [5, 20, 60] },
  service: { id: 'service', count: 'service', steps: [50, 100, 300], miles: [5, 20, 60] },
  shops: { id: 'shops', count: 'shops', steps: [1, 5, 7], miles: [5, 20, 60] },
  team: { id: 'team', count: 'team', steps: [3, 20, 60], miles: [5, 20, 60] },
  takeoffs: { id: 'takeoffs', count: 'takeoffs', steps: [1, 5, 20], miles: [15, 40, 100] },
};

/** Récompense du jour : une semaine qui tourne. Manquer un jour ne fait rien perdre. */
export const DAILY: readonly number[] = [5, 5, 10, 5, 10, 10, 25];

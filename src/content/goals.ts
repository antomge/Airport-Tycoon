import type { AwardDef, AwardId, MissionDef, MissionKind } from '../sim/types.ts';

/** Missions et succès s'ouvrent une fois cette somme gagnée : pas pendant les toutes premières minutes. */
export const GOALS_FROM = 1_000;
export const MISSIONS_AT_ONCE = 3;

/**
 * Les petits objectifs du moment. Trois à la fois, jamais deux de la même sorte.
 * Argent, passagers et vols se comptent en minutes du débit actuel : quelques minutes de jeu quand tout grandit vite,
 * une absence quand tout est calme. Le reste se finit en une ou deux visites.
 */
export const MISSIONS: Record<MissionKind, MissionDef> = {
  earn: { kind: 'earn', count: 'earnedRun', per: 'income', size: [120, 300], miles: 3 },
  pax: { kind: 'pax', count: 'pax', per: 'pax', size: [90, 240], miles: 3 },
  flights: { kind: 'flights', count: 'flights', per: 'flights', size: [60, 150], miles: 3 },
  buy: { kind: 'buy', count: 'bought', per: null, size: [50, 100], miles: 3 },
  events: { kind: 'events', count: 'events', per: null, size: [3, 6], miles: 4 },
  milestones: { kind: 'milestones', count: 'milestones', per: null, size: [3, 6], miles: 3 },
};

/**
 * Les succès racontent toute la partie : trois étoiles chacun, jamais perdues. La première tombe le premier jour,
 * la deuxième en quelques jours, la troisième en semaines, presque toujours au mégahub.
 * Le million de vols donne le rythme des 100 % : le nombre de vols ne dépend que des avions possédés, donc du temps,
 * et prend six à sept semaines à tout le monde, pilote automatique ou non. Les petites actions demandent du jeu ouvert :
 * leur dernier palier prend deux semaines à qui passe cinq fois par jour, et deux mois à qui passe trois fois cinq minutes.
 */
export const AWARDS: Record<AwardId, AwardDef> = {
  pax: { id: 'pax', count: 'pax', steps: [10_000, 1e9, 2e16], miles: [5, 20, 60] },
  flights: { id: 'flights', count: 'flights', steps: [300, 20_000, 1_000_000], miles: [5, 20, 60] },
  earned: { id: 'earned', count: 'earnedTotal', steps: [1e6, 1e18, 1e81], miles: [5, 20, 60] },
  airports: { id: 'airports', count: 'airports', steps: [2, 4, 6], miles: [10, 30, 100] },
  vip: { id: 'vip', count: 'vip', steps: [3, 20, 60], miles: [5, 20, 60] },
  bag: { id: 'bag', count: 'bag', steps: [8, 50, 180], miles: [5, 20, 60] },
  rush: { id: 'rush', count: 'rush', steps: [5, 30, 120], miles: [5, 20, 60] },
  service: { id: 'service', count: 'service', steps: [50, 150, 600], miles: [5, 20, 60] },
  shops: { id: 'shops', count: 'shops', steps: [1, 5, 11], miles: [5, 20, 60] },
  team: { id: 'team', count: 'team', steps: [3, 60, 420], miles: [5, 20, 60] },
  takeoffs: { id: 'takeoffs', count: 'takeoffs', steps: [1, 3, 16], miles: [15, 40, 100] },
};

/** Récompense du jour : une semaine qui tourne. Manquer un jour ne fait rien perdre. */
export const DAILY: readonly number[] = [5, 5, 10, 5, 10, 10, 25];

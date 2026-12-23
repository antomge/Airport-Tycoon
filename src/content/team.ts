import type { TeamDef, TeamId } from '../sim/types.ts';

/** Les trois responsables. Ils suivent le joueur d'un aéroport à l'autre. Peu de niveaux, mais chers : on compte dessus pour tout le jeu. */
export const TEAM: Record<TeamId, TeamDef> = {
  services: { id: 'services', family: 'service', baseCost: 4_000_000, growth: 3, perLevel: 0.1, helps: 'bag' },
  shops: { id: 'shops', family: 'shop', baseCost: 6_000_000, growth: 3, perLevel: 0.1, helps: 'rush' },
  runway: { id: 'runway', family: 'plane', baseCost: 3_000_000, growth: 3, perLevel: 0.1, helps: 'vip' },
};

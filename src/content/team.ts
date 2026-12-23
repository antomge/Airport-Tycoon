import type { TeamDef, TeamId } from '../sim/types.ts';

/** Les trois responsables. Ils suivent le joueur d'un aéroport à l'autre. Valeurs vérifiées par les tests de rythme. */
export const TEAM: Record<TeamId, TeamDef> = {
  services: { id: 'services', family: 'service', baseCost: 2_000_000, growth: 1.8, perLevel: 0.1, helps: 'bag' },
  shops: { id: 'shops', family: 'shop', baseCost: 3_000_000, growth: 1.8, perLevel: 0.1, helps: 'rush' },
  runway: { id: 'runway', family: 'plane', baseCost: 4_000_000, growth: 1.8, perLevel: 0.1, helps: 'vip' },
};

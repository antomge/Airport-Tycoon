import type { PerkDef } from '../sim/types.ts';

/** L'Envol : on revend tout, on repart de l'aérodrome, et on garde des Ailes pour toujours. */
/** revenus ajoutés par Aile */
export const WING_BONUS = 0.1;
/** Ailes = racine carrée de (tout l'argent gagné ÷ ceci) */
export const WING_UNIT = 6.5e23;
/**
 * L'Envol n'est conseillé que s'il multiplie le bonus total au moins par ceci. À ×1,5, un joueur qui passe cinq fois
 * par jour mettait 31 h à revenir à l'international, contre 38 h la première fois : pas de quoi sentir la puissance.
 */
export const ADVISED = 2.5;

/**
 * Les trois premiers arrivent avec le premier Envol conseillé : c'est eux qu'on sent dès les premières secondes.
 * Ensuite, chaque Envol en apporte un ou deux. Les niveaux offerts restent sous l'objectif de l'aérodrome (25).
 */
export const PERKS: readonly PerkDef[] = [
  { wings: 5, kind: 'cash', value: 100 },
  { wings: 10, kind: 'levels', value: 10 },
  { wings: 15, kind: 'team', value: 5 },
  // PROVISOIRE : étages du pilote automatique
  { wings: 20, kind: 'auto', value: 1 },
  { wings: 40, kind: 'offline', value: 12 },
  { wings: 60, kind: 'auto', value: 2 },
  { wings: 100, kind: 'team', value: 10 },
  { wings: 150, kind: 'levels', value: 20 },
  { wings: 200, kind: 'auto', value: 3 },
  { wings: 350, kind: 'offline', value: 16 },
  { wings: 600, kind: 'auto', value: 4 },
  { wings: 900, kind: 'cash', value: 1_000 },
  { wings: 1_500, kind: 'team', value: 15 },
  { wings: 2_000, kind: 'auto', value: 5 },
  { wings: 4_000, kind: 'offline', value: 24 },
];

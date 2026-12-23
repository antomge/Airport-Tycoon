import type { PerkDef } from '../sim/types.ts';

/** L'Envol : on revend tout, on repart de l'aérodrome, et on garde des Ailes pour toujours. */
/** revenus ajoutés par Aile */
export const WING_BONUS = 0.1;
/** Ailes = racine carrée de (tout l'argent gagné ÷ ceci) */
export const WING_UNIT = 1e19;
/** l'Envol n'est conseillé que s'il multiplie le bonus total au moins par ceci */
export const ADVISED = 1.5;

export const PERKS: readonly PerkDef[] = [
  { wings: 5, kind: 'cash', value: 3 },
  { wings: 10, kind: 'levels', value: 5 },
  { wings: 20, kind: 'offline', value: 12 },
  { wings: 35, kind: 'team', value: 1 },
  { wings: 60, kind: 'cash', value: 10 },
  { wings: 100, kind: 'levels', value: 10 },
  { wings: 180, kind: 'offline', value: 16 },
  { wings: 300, kind: 'team', value: 3 },
  { wings: 600, kind: 'levels', value: 25 },
  { wings: 1_000, kind: 'offline', value: 24 },
];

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
/** Après l'international, on arrive avec déjà assez d'Ailes pour repartir : il faut d'abord y avoir gagné ces heures de revenus. */
export const SETTLED_HOURS = 8;
/** Déménager vaut mieux que s'envoler quand l'objectif est à moins de ces heures de revenus. */
export const NEXT_HOURS = 12;
/** Secondes entre deux gestes du pilote automatique : il achète une chose à la fois, au rythme d'un joueur tranquille. */
export const AUTO_SEC = 5;

/**
 * Les quatre premiers arrivent avec le premier Envol conseillé : c'est eux qu'on sent dès les premières secondes.
 * Ensuite, chaque Envol en apporte un ou deux, jusqu'au mégahub, où les Ailes se comptent en milliards de milliards.
 * Un étage du pilote automatique par Envol pour qui suit les conseils : deux à l'international, trois au grand hub.
 * Les niveaux offerts restent sous l'objectif de l'aérodrome (25).
 */
export const PERKS: readonly PerkDef[] = [
  { wings: 5, kind: 'cash', value: 100 },
  { wings: 10, kind: 'levels', value: 10 },
  { wings: 12, kind: 'team', value: 5 },
  { wings: 15, kind: 'auto', value: 1 },
  { wings: 40, kind: 'offline', value: 12 },
  { wings: 50, kind: 'auto', value: 2 },
  { wings: 100, kind: 'team', value: 10 },
  { wings: 140, kind: 'auto', value: 3 },
  { wings: 150, kind: 'levels', value: 20 },
  { wings: 350, kind: 'offline', value: 16 },
  { wings: 900, kind: 'cash', value: 1_000 },
  { wings: 1_500, kind: 'team', value: 15 },
  { wings: 4_000, kind: 'offline', value: 24 },
  { wings: 1e8, kind: 'auto', value: 4 },
  { wings: 1e11, kind: 'auto', value: 5 },
  { wings: 1e12, kind: 'team', value: 20 },
  { wings: 1e13, kind: 'cash', value: 3_000 },
  { wings: 1e16, kind: 'cash', value: 10_000 },
  { wings: 1e20, kind: 'team', value: 30 },
  { wings: 1e23, kind: 'cash', value: 1e5 },
  { wings: 1e25, kind: 'team', value: 45 },
  { wings: 1e26, kind: 'cash', value: 1e6 },
  { wings: 5e26, kind: 'team', value: 60 },
  { wings: 1.5e27, kind: 'cash', value: 1e7 },
  { wings: 4e27, kind: 'team', value: 80 },
  { wings: 1e28, kind: 'cash', value: 1e8 },
  { wings: 2.5e28, kind: 'team', value: 100 },
  { wings: 6e28, kind: 'cash', value: 1e9 },
  { wings: 1.5e29, kind: 'team', value: 120 },
  { wings: 3.5e29, kind: 'cash', value: 1e10 },
];

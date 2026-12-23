import type { AirportId, ElementId, LiveryId, StyleId } from '../sim/types.ts';

/**
 * Format des images fabriquées par art/bake.ts et lues par la scène.
 * Un pixel vaut : R + (G & 63) × 256 = code couleur (rampe × 5 + ton), 16383 = vide ;
 * G & 64 = appartient à un objet ajouté (et non au décor) ; G & 128 = déjà à l'ombre ;
 * B = profondeur : z = B / 2 − 4 pour les cartes, z = B / 4 − 4 pour les sprites.
 */
export const EMPTY = 16383, OBJECT = 64, SHADED = 128, LIGHT_MAX = 1.25, LUT_WIDTH = 1024;

export interface Rect { x: number; y: number; w: number; h: number }
/** ox, oy : position du coin haut gauche par rapport au point d'ancrage */
export interface SpriteRect extends Rect { ox: number; oy: number }
/** place : coin haut gauche dans la carte */
export interface PatchRect extends Rect { px: number; py: number }
export interface MapArt {
  image: string;
  light: string;
  patches: string;
  patchLight: string;
  w: number;
  h: number;
  /** pixel de la carte où se trouve le point (0, 0, 0) */
  ox: number;
  oy: number;
  /** par élément, stades 1 à 5 */
  elements: Partial<Record<ElementId, PatchRect[]>>;
  /** boîtes englobantes de chaque élément, pour le toucher ; la première sert au centrage */
  hit: Partial<Record<ElementId, Rect[]>>;
}
export interface Manifest {
  hash: string;
  lut: string;
  atlas: string;
  sprites: Record<string, SpriteRect>;
  livery: { main: number; band: number; count: number };
  /** décorations : rampes à échanger dans la table de couleurs, [de, vers, de, vers…] */
  decor: { style: Record<StyleId, number[]>; livery: Record<LiveryId, number[]> };
  maps: Record<AirportId, MapArt>;
}

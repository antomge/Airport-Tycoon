import type { LiveryId, StyleId } from '../src/sim/types.ts';
import { M, ramp, slots, type Mat, type MatOpts } from './engine.ts';

/**
 * Décorations : chaque couleur que le joueur peut changer a sa propre rampe, reconnaissable à son rôle.
 * Le jeu échange ces rampes dans la table de couleurs : aucune image en plus, et sans décoration rien ne bouge d'un pixel.
 */

/** main : bandeaux, enseignes, portails. deep : socles. soft : tapis, allées. seat : mobilier d'accent. tint, tintL : vitrages de l'aérogare. dawn1, dawn2 : anneaux de la grande arche. */
type Base = 'main' | 'deep' | 'soft' | 'seat' | 'tint' | 'tintL' | 'dawn1' | 'dawn2';
/** ces teintes-là se déduisent des autres : damiers des sols, reflet de l'arche */
export type Role = Base | 'floor' | 'floorB' | 'pool1' | 'pool2' | 'pool3';
/** couleur, puis couleur allumée la nuit (la même par défaut) */
type Paint = string | [day: string, night: string];
const STYLE: Record<Exclude<StyleId, 'original'>, Record<Base, Paint> & { floors?: [string, string] }> = {
  // récif : rose corail et lagon
  coral: { main: '#ff5a78', deep: '#c2335c', soft: '#ffbcc0', seat: '#1fb8b4', tint: ['#ffd3cc', '#ff9f92'], tintL: ['#ffeae4', '#ffd0c4'], dawn1: ['#ffd49a', '#ffb961'], dawn2: ['#ffa9a8', '#ff7d8c'] },
  // sous-bois : vert sapin et miel
  forest: { main: '#2f9a58', deep: '#1c6143', soft: '#aedda6', seat: '#d9963f', tint: ['#bfe8cd', '#79d79a'], tintL: ['#e2f6e4', '#c6f5cb'], dawn1: ['#fbe690', '#ffdc5e'], dawn2: ['#d3ea94', '#b4e566'] },
  // prune : magenta profond et rose poudré
  plum: { main: '#a63a8c', deep: '#66235e', soft: '#eeb6e0', seat: '#f08bb4', tint: ['#ecc6ee', '#dd84dc'], tintL: ['#f8e4f8', '#f7c4f2'], dawn1: ['#ffc4a8', '#ffa071'], dawn2: ['#f29ccb', '#f0619f'] },
  // minuit : bleu nuit et lumière de lune
  midnight: { main: ['#2b3a86', '#5a74ff'], deep: '#151d4d', soft: '#8797dc', seat: '#f2cf5b', tint: ['#a9b8f2', '#4f66e8'], tintL: ['#d3dcff', '#a9bcff'], dawn1: ['#d5deff', '#a9bcff'], dawn2: ['#b9c6fb', '#7288f5'] },
  // royal : or et velours bordeaux
  royal: { main: ['#f2b52c', '#ffc93f'], deep: '#8a1639', soft: '#cf2f52', seat: '#a81d45', tint: ['#ffe6ad', '#ffc85c'], tintL: ['#fff6dc', '#ffe9ab'], dawn1: ['#ffd873', '#ffbf3f'], dawn2: ['#ee9c92', '#d8465f'], floors: ['#fbeccb', '#f5dfb0'] },
};

const day = (p: Paint) => (typeof p === 'string' ? p : p[0]);
const pale = (p: Paint, k: number): string => '#' + [1, 3, 5].map((i) => { const v = parseInt(day(p).slice(i, i + 2), 16); return Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
export const STYLES = Object.fromEntries(Object.entries(STYLE).map(([id, p]) => [id, { ...p, floor: p.floors?.[0] ?? pale(p.soft, .58), floorB: p.floors?.[1] ?? pale(p.soft, .44), pool1: pale(p.dawn1, .4), pool2: pale(p.dawn2, .45), pool3: pale(p.tint, .45) }])) as Record<Exclude<StyleId, 'original'>, Record<Role, Paint>>;

/** matière du terminal, dont le style du joueur change la couleur */
export const A = (role: Role, h: string, o: MatOpts = {}): Mat => M(h, { ...o, slot: `style-${role}` });
export const tone = (role: Role, h: string, glow?: string): number => ramp(h, { ...(glow && { glow }), slot: `style-${role}` });

/** Carlingue : trois hauteurs, chacune en rayures obliques paires et impaires, et des éclats épars. Tout est blanc sur les livrées des stades. */
export const HULL = ['top0', 'top1', 'mid0', 'mid1', 'low0', 'low1', 'speck'] as const;
type Part = 'main' | 'band' | 'wing' | 'tip' | 'tail' | (typeof HULL)[number];
export const LIVERIES: Record<Exclude<LiveryId, 'house'>, Record<Part, Paint>> = {
  sunset: { main: ['#7a35a0', '#5b2f96'], band: ['#ffd766', '#f0b866'], top0: ['#ffa94f', '#e0905a'], top1: ['#ffa94f', '#e0905a'], mid0: ['#ff7a55', '#c9605f'], mid1: ['#ff7a55', '#c9605f'], low0: ['#ea4c84', '#a53c80'], low1: ['#ea4c84', '#a53c80'], speck: ['#ffc46a', '#f2b070'], wing: ['#ffc49a', '#b58592'], tip: ['#ea4c84', '#c24382'], tail: ['#ff8f6a', '#cb6c68'] },
  lagoon: { main: ['#0f86b4', '#0d79ac'], band: ['#ffe08c', '#f3cf86'], top0: ['#f4fffb', '#c3f0ea'], top1: ['#f4fffb', '#c3f0ea'], mid0: ['#8fe6dc', '#63cfca'], mid1: ['#8fe6dc', '#63cfca'], low0: ['#33c3cf', '#2aa6ba'], low1: ['#33c3cf', '#2aa6ba'], speck: ['#f4fffb', '#c3f0ea'], wing: ['#d9f5f1', '#8fd3d6'], tip: ['#33c3cf', '#2fb4c4'], tail: ['#8fe6dc', '#63cfca'] },
  candy: { main: ['#ff5fa6', '#d9539b'], band: ['#7fe6cf', '#6fd3c4'], top0: ['#ffffff', '#f3d9ee'], top1: ['#ff9ec6', '#e585b9'], mid0: ['#ffffff', '#f3d9ee'], mid1: ['#ff9ec6', '#e585b9'], low0: ['#ffffff', '#f3d9ee'], low1: ['#ff9ec6', '#e585b9'], speck: ['#ffffff', '#f3d9ee'], wing: ['#ffe3ef', '#d9aad0'], tip: ['#7fe6cf', '#6fd3c4'], tail: ['#ff9ec6', '#e585b9'] },
  night: { main: '#191f52', band: ['#ffd65c', '#ffe08a'], top0: '#343f92', top1: '#343f92', mid0: '#2c357f', mid1: '#2c357f', low0: '#242b6b', low1: '#242b6b', speck: ['#fff3b4', '#fff3b4'], wing: '#46529f', tip: ['#ffd65c', '#ffe08a'], tail: '#343f92' },
  gold: { main: ['#b9690f', '#a65f1c'], band: ['#fff6cf', '#ffeeb8'], top0: ['#ffe680', '#ffdf78'], top1: ['#ffe680', '#ffdf78'], mid0: ['#ffcd44', '#ffc348'], mid1: ['#ffcd44', '#ffc348'], low0: ['#f2a922', '#d9932c'], low1: ['#f2a922', '#d9932c'], speck: ['#fffbe2', '#fff9dc'], wing: ['#ffd65e', '#eebb52'], tip: ['#fff6cf', '#ffeeb8'], tail: ['#f2a922', '#d9932c'] },
};
export const part = (name: Exclude<Part, 'main' | 'band'>, h: string): number => ramp(h, { slot: `plane-${name}` });

/** pour chaque rampe à rôle, celle qui la remplace : [de, vers, de, vers…] */
const swap = (kind: string, paint: Record<string, Paint>): number[] => slots(kind).flatMap(({ r, name, glow }) => {
  const p = paint[name.replace(/\d+$/, '')] ?? paint[name];
  if (!p) return [];
  const [day, night] = typeof p === 'string' ? [p, undefined] : p;
  // une enseigne allumée le reste ; une peinture ne s'allume que si la décoration le veut
  return [r, ramp(day, { ...((night || glow) && { glow: night ?? day }) })];
});
export interface Swaps { style: Record<StyleId, number[]>; livery: Record<LiveryId, number[]> }
/** à appeler quand tout est dessiné : les rampes se déclarent en dessinant */
export const swaps = (): Swaps => ({
  style: { original: [], ...Object.fromEntries(Object.entries(STYLES).map(([id, p]) => [id, swap('style-', p)])) as Record<Exclude<StyleId, 'original'>, number[]> },
  livery: { house: [], ...Object.fromEntries(Object.entries(LIVERIES).map(([id, p]) => [id, swap('plane-', p)])) as Record<Exclude<LiveryId, 'house'>, number[]> },
});

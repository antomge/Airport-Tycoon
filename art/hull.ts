import { HULL, part } from './decor.ts';
import { hash, M, ramp, type Mat } from './engine.ts';
import { mod } from './props.ts';

const { abs, floor } = Math;

/** Livrées des stades : couleur principale et bande. Une par stade, 5 par avion, dans l'ordre de PLANES.
 *  Elles occupent des rampes voisines : le jeu change de livrée en décalant la rampe, sans image en plus. */
const STAGE_PAINT: [string, string][] = [
  ['#1fb3a7', '#ffc93a'], ['#4b93e6', '#f8f6f1'], ['#ff8a4d', '#35435f'], ['#8c5bb5', '#ffc93a'], ['#e8b22f', '#35435f'],
  ['#ff6d57', '#ffc93a'], ['#2f6fd0', '#7fd0f0'], ['#23a06b', '#f8f6f1'], ['#35435f', '#ff6d57'], ['#d6a021', '#f8f6f1'],
  ['#3f8cf0', '#ffd257'], ['#ee5566', '#f8f6f1'], ['#12a594', '#ffd257'], ['#6a55d0', '#ff9fa8'], ['#22366b', '#ffc93a'],
  ['#2ea3c7', '#f8f6f1'], ['#ff7a45', '#ffd257'], ['#18a06f', '#c9f0a0'], ['#d13d7c', '#ffd0dd'], ['#5b3fd6', '#ffc93a'],
  ['#0f9fb5', '#ffc93a'], ['#e2574c', '#f8f6f1'], ['#3a56c5', '#ffd257'], ['#1c8f5f', '#ffe08a'], ['#7b2fa8', '#ffc93a'],
  ['#ff5d73', '#ffd257'], ['#00a7c4', '#f8f6f1'], ['#f08a24', '#22366b'], ['#5a3fd0', '#7fe0f0'], ['#1d2b52', '#ffc93a'],
];
const main = STAGE_PAINT.map(([c], i) => ramp(c, { slot: 'plane-main' + i })), band = STAGE_PAINT.map(([, c], i) => ramp(c, { slot: 'plane-band' + i }));
export const LIVERY = { main: main[0]!, band: band[0]!, count: STAGE_PAINT.length };

/** le haut de la carlingue, blanc sur les livrées des stades ; une décoration y peint un dégradé, des rayures ou des étoiles */
export const hull = Object.fromEntries(HULL.map((n) => [n, part(n, '#f8f6f1')])) as Record<(typeof HULL)[number], number>;
export const skinAt = (x: number, v: number, q: number): number => {
  if (hash(floor(x / 1.6) + 40, floor(v / 1.6) * 7 + 3) < .075) return hull.speck;
  const h = v > q * .58 ? 'top' : v > q * .12 ? 'mid' : 'low';
  return hull[`${h}${mod(x + v * 1.1, 11) < 5.5 ? 0 : 1}`];
};
export const wingMat = (h: string, half: number): Mat => { const tip = part('tip', h); return { ...M(h), r: part('wing', h), tex: (_x, y) => (abs(y) > half * .76 ? tip : undefined) }; };
export const tailMat = (h: string): Mat => ({ ...M(h), r: part('tail', h) });

/** eng : écart des moteurs. low : ailes basses en flèche, réacteurs dessous. */
export interface PlaneSpec { L: number; R: number; span: number; g: number; chord: number; eng?: number; nose?: boolean; low?: boolean; jumbo?: boolean; delta?: boolean; decks?: number }

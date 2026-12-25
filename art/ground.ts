import { tone } from './decor.ts';
import { hash, ramp, S } from './engine.ts';
import { mod } from './props.ts';

/** Textures de sol communes aux cartes. */
const { floor, abs, hypot, max, min } = Math;
const g1 = ramp('#8fd273'), g2 = ramp('#84ca6c'), g3 = ramp('#a6dd7f'), flowers = [ramp('#ffffff'), ramp('#ffe07a'), ramp('#ffb3bf')];
export const G = {
  asph: ramp('#66738c'), run: ramp('#5d6a83'), road: ramp('#58647c'), white: ramp('#fbfaf6'), yel: ramp('#ffcf4a'), conc: ramp('#ccd3dc'), conc2: ramp('#c3cbd6'),
  side: ramp('#e6dfd2'), red: ramp('#f2705f'), wheat: ramp('#ecc766'), wheat2: ramp('#dfb553'), dirt: ramp('#d9b98a'), water: ramp('#7cc8f2'), water2: ramp('#93d5f6'),
  tileA: ramp('#f4ead8'), tileB: ramp('#ecdfc8'), tileC: tone('floor', '#cfeae4'), tileD: tone('floorB', '#c1e2dc'), carpA: tone('floor', '#bcd3f2'), carpB: tone('floorB', '#b0c9ec'), wood: ramp('#e0a468'),
};
export const grass = (x: number, y: number): number => {
  const h = hash(floor(x), floor(y)), big = floor(mod(x, 48) / 24) ? g1 : g2;
  return h < .012 ? flowers[floor(h * 250)]! : h < .05 ? S(big, -1) : h > .965 ? g3 : big;
};
/** champ cultivé, sillons le long de x */
export const field = (x: number, y: number): number => {
  const h = hash(floor(x), floor(y));
  return mod(y, 7) < 1.4 ? G.wheat2 : h > .9 ? S(G.wheat, 1) : h < .12 ? G.wheat2 : G.wheat;
};
export const slab = (x: number, y: number, s = 22): number =>
  mod(x, s) < 1 || mod(y, s) < 1 ? S(G.conc, -1) : (floor(x / s) + floor(y / s)) & 1 ? G.conc : G.conc2;
/** piste le long de x ; v = distance à l'axe */
export function runway(x: number, v: number, half: number): number | undefined {
  const a = abs(v), h = hash(floor(x), floor(v));
  if (a > half) return undefined;
  if (a > half - 2 && a < half - 1) return G.white;
  if (a < .8 && mod(x, 24) < 14) return G.white;
  if (h < .03) return G.asph;
  return a > 3 && a < 8 && hash(floor(x / 26), 3) > .5 && mod(x, 26) < 18 && h < .7 ? S(G.run, -1) : G.run;
}
/** distance à une ligne brisée */
export function near(x: number, y: number, pts: readonly (readonly [number, number])[]): number {
  let best = 1e9;
  for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1]!, [c, d] = pts[i]!, k = min(1, max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); best = min(best, hypot(x - a - k * (c - a), y - b - k * (d - b))); }
  return best;
}
/** petites rues qui suivent des lignes brisées, avec leur bordure ; là où elles se touchent, elles ne font qu'une */
export function lanes(x: number, y: number, ways: readonly (readonly [pts: readonly (readonly [number, number])[], half: number])[]): number | undefined {
  const d = min(...ways.map(([pts, half]) => near(x, y, pts) - half));
  return d > 1.6 ? undefined : d > 0 ? G.side : G.asph;
}
export const lane = (x: number, y: number, pts: readonly (readonly [number, number])[], half = 5.5): number | undefined => lanes(x, y, [[pts, half]]);
/**
 * Débouché d'une rue (le long de y, de a à b) sur une route qui suit x, à travers le trottoir : coins arrondis et passage piéton.
 * `edge` : bord de la route ; `way` : 1 si la rue arrive par les petits y, −1 sinon ; `deep` : largeur du trottoir.
 */
export function mouth(x: number, y: number, a: number, b: number, edge: number, way: 1 | -1 = 1, deep = 13, R = 7): number | undefined {
  const d = max(a - x, x - b), e = (edge - y) * way;
  if (e < 0 || e > deep || d >= R) return undefined;
  if (d > 0) { if (e >= R) return undefined; const q = hypot(R - d, R - e); return q > R ? G.asph : q > R - 1.2 ? S(G.conc, 1) : undefined; }
  return deep > 8 && e > 5 && e < 10 && mod(x - a, 4) < 2.2 ? G.white : G.asph;
}
export const tiles = (x: number, y: number, a = G.tileA, b = G.tileB, s = 7): number => ((floor(x / s) + floor(y / s)) & 1 ? a : b);
export const planksX = (x: number, s = 5): number => (mod(x, s) < 1 ? S(G.wood, -1) : G.wood);
/** contour pointillé d'un emplacement encore vide */
export const lot = (x: number, y: number, x0: number, y0: number, x1: number, y1: number): boolean =>
  x >= x0 && x < x1 && y >= y0 && y < y1 && (((x < x0 + 1 || x >= x1 - 1) && mod(y, 5) < 3) || ((y < y0 + 1 || y >= y1 - 1) && mod(x, 5) < 3));

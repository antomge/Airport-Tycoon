import { RING } from '../src/scene/plans/megahub.ts';
import type { StandPlan } from '../src/scene/routes.ts';
import { A, tone } from './decor.ts';
import { hash, M, Model, ramp, S, type Mat, type Rgb, type Tex } from './engine.ts';
import { mast } from './kit.ts';
import { palm } from './maps/coast.ts';
import { C, mod, P, r } from './props.ts';
import { flag, neon, small, tank } from './stages-national.ts';

/** Architecture du mégahub : blanc nacré, or et rose lotus, posés sur une lagune. Le motif partout répété est un pétale. */
const { PI, abs, cos, sin, atan2, hypot, floor, min } = Math;
export const main = A('main', '#efa524'), gold = main.r, deep = tone('deep', '#a5521d'), soft = tone('soft', '#ffdc98'), softL = tone('floor', '#fff0d2'), rose = A('seat', '#e8617f');
/** verre de l'aérogare : champagne le jour, braise la nuit */
export const pane = tone('tint', '#ffe4bd', '#ffb35a'), paneL = tone('tintL', '#fff5e2', '#ffe2a6'), dawn1 = tone('dawn1', '#ffd08c', '#ffa547'), dawn2 = tone('dawn2', '#ffb6b4', '#ff7a88');
export const pearl = M('#fdfaf4'), snow = pearl.r, ivory = ramp('#f1eadd'), gilt = ramp('#edb94f'), gild = M('#f3bf4b', { glow: '#ffcf6e' }), glint = M('#fff2c8', { glow: '#fff4cc', u: 1, ns: 1 });
export const WATER = { deep: ramp('#3fb4dc', { glow: '#2b86d8' }), mid: ramp('#5ccbe2', { glow: '#38a6e4' }), light: ramp('#8de3e6', { glow: '#5fd0ee' }), foam: ramp('#ffffff', { glow: '#d4f6ff' }) };
export const WARM: Rgb = [255, 204, 140], AQUA: Rgb = [110, 215, 255];

/** point donné comme à l'écran : `u` de gauche à droite, `v` vers le bas (en pixels, au sol) */
export const at = (u: number, v: number): [number, number] => [v + u / 2, v - u / 2];
/** bloc de face : de u0 à u1 à l'écran, de v0 (au fond) à v1 (devant) */
export const face = (m: Model, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, mt: Mat): Model => m.ext('z', [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], z0, z1, mt);
/** texture d'une façade de face : (u, z) devant, et le dessus */
export const front = (f: (u: number, z: number) => number | undefined, top?: (u: number, v: number) => number | undefined): Tex => (x, y, z, nx, ny, nz) => nx + ny > 1.3 ? f(x - y, z) : nz > .9 ? top?.(x - y, (x + y) / 2) : undefined;

/** demi-largeur d'un pétale de lotus à la hauteur t (0 à 1) : pied resserré, ventre plein, pointe */
const girth = (t: number): number => (t < .4 ? .62 + .38 * sin(PI / 2 * t / .4) : cos(PI / 2 * ((t - .4) / .6) ** 1.2));
const outline = (w: number, h: number): [number, number][] => { const side = [0, .1, .2, .32, .44, .56, .67, .77, .86, .94].map((t): [number, number] => [w * girth(t), h * t]); return [...side, [0, h], ...[...side].reverse().map(([a, b]): [number, number] => [-a, b])]; };
/** vitrail d'un pétale : lumière au pied, rose à la pointe, nervures blanches, bord doré. a : écart à l'axe, b : hauteur */
const stained = (w: number, h: number) => (a: number, b: number): number => {
  const t = b / h, k = abs(a) / Math.max(.5, w * girth(min(1, Math.max(0, t)))), vein = abs(mod(b - abs(a) * 1.15, h * .2) - h * .1);
  if (k > 1 - 2.2 / w) return gilt;
  if (abs(a) < .8 || (vein < .65 && k < .86 && w > 14) || k > 1 - 3.6 / w) return snow;
  const c = t + k * .3, n = c < .34 ? paneL : c < .58 ? pane : c < .84 ? dawn1 : dawn2;
  return mod(a + b * .7, 27) < 4 ? S(n, 1) : n;
};
/** grand pétale de verre, de face : axe en u, plan en v, penché de `turn` radians */
export function petal(m: Model, u: number, v: number, z: number, w: number, h: number, turn = 0): void {
  const c = cos(turn), s = sin(turn), glass = stained(w, h), mt = M('#fdfaf4', { ns: 1, u: 1, tex: (x, y, q, nx, ny) => { if (nx + ny < 1.2) return gilt; const p = x - y - u, e = q - z; return glass(p * c - e * s, p * s + e * c); } });
  m.slab(outline(w, h).map(([a, b]): [number, number, number] => { const p = a * c + b * s, e = b * c - a * s; return [...at(u + p, v), z + e]; }), [1.6, 1.6, 0], mt);
}
/** rang de petits pétales au-dessus d'un mur, le long de x ou de y */
export function crest(m: Model, axis: 'x' | 'y', from: number, n: number, step: number, z: number, h: number): void {
  const glass = stained(step / 2, h);
  for (let i = 0; i < n; i++) { const mid = from + step * (i + .5); m.ext(axis === 'x' ? 'y' : 'x', outline(step / 2, h).map(([a, b]): [number, number] => [mid + a, z + b]), -1.4, 1, M('#fdfaf4', { tex: (x, y, q, nx, ny) => (axis === 'x' ? ny : nx) > .9 ? glass((axis === 'x' ? x : y) - mid, q - z) : gilt })); }
}
/** façade vitrée : socle, montants blancs, reflets. u : le long du mur */
export const glazing = (u: number, z: number, high = 30): number => z < 3 ? deep : z < 4 ? snow : z > high - 2.4 ? gilt : mod(u, 12.5) < 1.1 || abs(z - 19) < .6 ? snow : mod(u + z * .8, 33) < 4 || mod(u + z * .8 + 9, 33) < 1.6 ? S(paneL, 1) : S(pane, 1);
/** garde-corps : verre bas, main courante dorée */
export const railing = (u: number, z: number): number | undefined => z > 1.4 && z < 5.4 ? (mod(u, 13) < 1.1 ? undefined : paneL) : z >= 5.4 ? gold : undefined;
export const low = M('#fdfaf4', { tex: (x, y, z, nx, ny) => railing(nx > .9 ? y : ny > .9 ? x : x - y, z) });
/** verre d'une cloison, reflets en biais */
export const partition = M('#ffe4bd', { ns: 1, tex: (x, y, z, nx) => { const u = nx > .9 ? y : x; return z < 2 || z > 9.2 || mod(u, 12) < 1 ? snow : mod(u + z, 23) < 4 ? paneL : pane; } });

/** Passerelle de verre : un tube sur piliers le long de `axis`, de `from` à `to`, puis un bras vers chaque porte d'avion. */
export function jetty(m: Model, axis: 'x' | 'y', line: number, from: number, to: number, arms: { at: number; to: number }[] = []): void {
  const swap = axis === 'x', lean = (far: boolean): Mat => M('#fdfaf4', { tex: (x, y, z, nx, _ny, nz) => {
    const [u, side] = far === swap ? [y, nx > .9] : [x, nx < .9];
    if (nz > .9) return mod(u, 14) < 1.2 ? gold : undefined;
    return side || nz < -.9 ? (z > 12.4 && z < 17.6 ? (mod(u, 7) < 1.2 ? undefined : r.glass) : z < 11 ? gold : undefined) : z > 12 && z < 18 ? r.glass : undefined;
  } });
  const box = (a0: number, b0: number, z0: number, a1: number, b1: number, z1: number, mt: Mat) => { const [p, q, s, t] = [min(a0, a1), Math.max(a0, a1), min(b0, b1), Math.max(b0, b1)]; return swap ? m.box(p, s, z0, q, t, z1, mt) : m.box(s, p, z0, t, q, z1, mt); };
  const leg = (a: number, b: number, w: number) => { box(a - w, b - w, 0, a + w, b + w, 9.6, C.steel); box(a - w - 1.6, b - w - 1.6, 0, a + w + 1.6, b + w + 1.6, 1.6, C.dark); };
  const way = Math.sign(to - from), end = to + way * 3;
  box(from, line - 5, 9.6, end, line + 5, 19.6, lean(false));
  const drum = (a: number) => m.cyl('z', swap ? a : line, swap ? line : a, 7.2, 9, 20.4, M('#fdfaf4', { tex: (x, y, z, _nx, _ny, nz) => { const [p, q] = swap ? [x - a, y - line] : [x - line, y - a]; return nz > .9 ? (hypot(p, q) > 5.8 ? gold : undefined) : z > 12 && z < 17.6 ? (mod(atan2(q, p) * 4, 2) < .4 ? undefined : r.glass) : undefined; } }));
  if (!arms.length) drum(to);
  for (const k of [.35, .72]) leg(from + (to - from) * k, line, 1.4);
  leg(to, line, 2.2);
  for (const arm of arms) { box(arm.at - 4.6, line + (arm.to > line ? 5 : -5), 9.6, arm.at + 4.6, arm.to, 19.4, lean(true)); drum(arm.at); leg(arm.at, arm.to + (arm.to > line ? -6 : 6), 1.4); }
  for (const k of [.3, .75]) { const a = from + (to - from) * k; m.lamp(swap ? a : line, swap ? line : a, 14, 28, WARM, .8); }
}

/* ---------- eau et jardins ---------- */
export { palm };
/** fleur de lotus lumineuse : deux couronnes de pétales et un cœur doré */
export function lotus(m: Model, s = 1, c = '#ff9fb4', glow = '#ff8fae'): void {
  const f = M(c, { glow, hl: 0, o: 0, ns: 1 }), g = M('#ffd6de', { glow: '#ffd0dc', hl: 0, o: 0, ns: 1 });
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; m.ell(cos(a) * 3.4 * s, sin(a) * 3.4 * s, 1.4 * s, (1.1 + abs(cos(a)) * 1.3) * s, (1.1 + abs(sin(a)) * 1.3) * s, 1.5 * s, f); }
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; m.ell(cos(a) * 1.8 * s, sin(a) * 1.8 * s, 2.8 * s, 1.5 * s, 1.5 * s, 1.9 * s, g); }
  m.ell(0, 0, 3.4 * s, 1.1 * s, 1.1 * s, 1.5 * s, glint);
}
export const pad = (m: Model, R: number): void => { m.cyl('z', 0, 0, R, 0, .8, M('#4fae6a', { ns: 1, tex: (x, y, _z, _nx, _ny, nz) => nz < .9 ? undefined : abs(mod(atan2(y, x), 2 * PI) - .6) < .28 ? WATER.mid : hypot(x, y) > R - .9 ? ramp('#8fd67c') : undefined })); };
/** jet d'eau */
export function jet(m: Model, h: number, w = 1): void { const c = M('#dff7ff', { o: 0, ns: 1, glow: '#a8ecff' }); for (const [k, z] of [[1, .24], [.7, .52], [.4, .8]] as const) m.ell(0, 0, h * z, w * 2.4 * k, w * 2.4 * k, h * .24, c); }
/** nappe d'eau qui tombe, en filets : coque de rayon R, du bas au haut */
export const fall = (m: Model, R: number, z0: number, z1: number): void => { m.tube('z', 0, 0, R, z0, z1, M('#bdeef9', { o: 0, ns: 1, hl: 0, glow: '#8fe4ff', tex: (x, y, z) => { const a = floor(atan2(y, x) * R / 1.5), h = hash(a, floor(z / 5 + hash(a, 7) * 9)); return z < z0 + 3 || h > .72 ? WATER.foam : h < .3 ? WATER.light : undefined; } }), (x, y) => hash(floor(atan2(y, x) * R / 1.5), 3) > .2); };

/** bac fleuri rectangulaire, blanc à liseré doré */
const petals = ['#ff8fa6', '#ffffff', '#ffd257', '#ff6f7d', '#ffc4cf'].map((c) => ramp(c)), leafyL = ramp('#7ccf6d');
export const bloom = (x: number, y: number, k: number): number | undefined => { const h = hash(floor(x / 1.6), floor(y / 1.6)); return h > .58 ? petals[floor(mod((x + y) / 11 + k + h, 5))] : h < .22 ? leafyL : undefined; };
export const bed = (m: Model, x: number, y: number, w: number, d: number, k = 0): Model => m.at(x, y, 0, (q) => { q.box(0, 0, 0, w, d, 2.4, M('#fdfaf4', { tex: (_x, _y, z) => z > 1.6 ? gilt : undefined })); q.box(.9, .9, 2.4, w - .9, d - .9, 4, M('#4fae5e', { hl: 0, tex: (a, b, z) => bloom(a + x, b - z + y, k) })); });
export const hedge = (m: Model, x: number, y: number, w: number, d: number, h = 5): Model => m.at(x, y, 0, (q) => q.box(0, 0, 0, w, d, h, M('#43a866', { hl: 0, tex: (a, b, z) => { const e = hash(floor(a / 1.7) + x, floor(b / 1.7) + floor(z / 1.7) * 9); return e > .8 ? leafyL : e < .2 ? S(ramp('#43a866'), -1) : undefined; } })));
/** lampadaire : une tige blanche et un bouton de lotus allumé */
export const bud = (m: Model, h = 22, R = 36): void => { m.cyl('z', 0, 0, .8, 0, h, C.white); m.cyl('z', 0, 0, 2, 0, 1.4, gild); m.ell(0, 0, h + 2.4, 2.2, 2.2, 3.4, M('#ffdfae', { glow: '#ffe2ac', u: 1, ns: 1 })); m.cyl('z', 0, 0, 1.6, h - .6, h + .6, gild); m.lamp(0, 0, h - 3, R, WARM, .9); };
/** balise au sol */
export const beacon = (m: Model, x: number, y: number, c: string, glow: Rgb): Model => m.at(x, y, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, M(c, { glow: c, ns: 1 })); q.lamp(0, 0, 1, 7, glow, .7); });
export const bench = (m: Model, x: number, y: number): Model => m.at(x, y, 0, (q) => { q.box(0, 0, 2.2, 12, 3.4, 3.2, C.wood); q.box(0, 0, 3.2, 12, .8, 6, C.wood); for (const a of [1, 10]) q.box(a, .6, 0, a + 1, 2.8, 2.2, C.dark); });
/** arbre en fleurs, ou vert */
export const tree = (m: Model, x: number, y: number, s = 1, v = 3): Model => m.at(x, y, 0, (q) => P.tree(q, s, v));

/** hauteur du socle de la tour, avant tout restaurant */
export const TOWER = { shaft: 6.4, cup: 34, top: 64 };
/** La tour-cascade : un fût blanc sur son île, et une corolle dorée d'où l'eau tombe dans le lac. */
export function tower(m: Model): void {
  const { tower: { x, y } } = RING;
  m.at(x, y, 1, (q) => {
    q.cyl('z', 0, 0, 17, 0, 2, M('#fdfaf4', { tex: (a, b, _z, _nx, _ny, nz) => { const d = hypot(a, b); return nz < .9 ? undefined : d > 15.4 ? gilt : d < 11 ? (hash(floor(a / 2), floor(b)) > .7 ? WATER.foam : WATER.light) : ivory; } }));
    q.cyl('z', 0, 0, TOWER.shaft, 2, TOWER.top, M('#fdfaf4', { tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? undefined : mod(z, 15) < 1.2 ? gilt : abs(a - b) < 3.4 ? (mod(z, 5) < .9 ? snow : r.glass) : undefined }));
    [[8, 26, 28.4], [10.6, 28.4, 31], [13, 31, TOWER.cup]].forEach(([R, a, b], i) => q.cyl('z', 0, 0, R!, a!, b!, i & 1 ? main : pearl));
    fall(q, 11.4, 2, 31);
    q.cyl('z', 0, 0, 8.4, TOWER.top - 4, TOWER.top - 1.4, main);
    q.ell(0, 0, TOWER.top - 1, 6, 6, 9, M('#fdfaf4', { tex: (a, b, z) => mod(atan2(b, a) / PI * 4, 1) < .16 || z > TOWER.top + 5.4 ? gilt : undefined })); q.box(-.5, -.5, TOWER.top + 7, .5, .5, TOWER.top + 17, gild); q.ell(0, 0, TOWER.top + 17.6, 1.4, 1.4, 1.4, C.red);
    q.lamp(0, 0, 8, 46, AQUA, 1); q.lamp(0, 0, TOWER.cup + 6, 26, WARM, .7);
  });
}

/* ---------- autour des avions ---------- */
/** conteneur à bagages : une caisse au pan coupé */
export const crate = (m: Model, x: number, y: number, c: Mat) => m.at(x, y, 0, (q) => { q.ext('x', [[-4, 1.4], [4, 1.4], [4, 9], [-1.4, 9], [-4, 6]], -4, 4, M('#efe9de', { tex: (a, _b, z, nx, _ny, nz) => nz > .9 ? undefined : z > 3.4 && z < 5.4 ? c.r : nx > .9 ? undefined : mod(a, 4) < .7 ? r.steel : undefined })); q.box(-4.6, -4.6, .4, 4.6, 4.6, 1.4, C.dark); });
export const place = (m: Model, f: Model, x: number, y: number) => { m.id++; for (const p of f.p) m.solid(p, x, y, 0); };
/** groupe électrique */
export const power = (m: Model, x: number, y: number) => m.at(x, y, 0, (q) => { q.box(-5, -3, 1, 6, 3, 6.4, main); q.box(-5, -3, 6.4, 0, 3, 9, C.ink); for (const a of [-3, 4]) for (const b of [-3, 3]) q.cyl('y', a, 1.6, 1.6, b - .4, b + .4, C.rubber); });
/** camion-élévateur : la cabine montée sur ciseaux */
const lift = (m: Model, x: number, y: number) => m.at(x, y, 0, (q) => { q.box(-10, -4.4, 2, 10, 4.4, 4.4, C.dark); for (const a of [-6, 6]) for (const b of [-4.4, 4.4]) q.cyl('y', a, 2.2, 2.2, b - .5, b + .5, C.rubber); for (const [a, b] of [[-7, 5], [5, -7]] as const) q.ext('y', [[a, 4.4], [a + 2, 4.4], [b + 2, 13], [b, 13]], -3, 3, C.steel); q.box(-10, -4.4, 13, 4, 4.4, 23, { ...pearl, tex: (a, _y, z, nx, ny) => ny > .9 && z > 16 && z < 20 ? gold : nx > .9 && z > 15 ? r.steel : undefined }); q.box(5, -4.4, 4.4, 10, 4.4, 11, { ...main, tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 7 && z < 10 ? r.dglass : undefined }); });
/** traits de lumière au sol, dans le sens de l'avion */
export function glow(m: Model, s: StandPlan, off: number, from: number, to: number, c = '#ffd257'): void {
  const a = s.yaw ?? PI / 2, [k, n] = [cos(a), sin(a)], p = (l: number, o: number): [number, number] => [l * k + o * n, l * n - o * k], mt = neon(c);
  m.at(s.x, s.y, 0, (q) => { for (const o of [-off, off]) for (let l = from; l < to; l += 11) q.ext('z', [p(l, o - .8), p(l + 7, o - .8), p(l + 7, o + .8), p(l, o + .8)], 0, .4, mt); });
}
/** Le matériel d'un grand avion se tient devant l'aile libre, là où rien ne le cache. (x, y) : le milieu de cet emplacement ; `turn` : il est plus long le long de y. */
export function crew(m: Model, st: number, s: StandPlan, x: number, y: number, turn: boolean, big: boolean): void {
  const p = (a: number, b: number): [number, number] => (turn ? [x + b, y + a] : [x + a, y + b]);
  for (const [a, b] of [[-15, -12], [15, -12], [15, 12]] as const) m.at(...p(a, b), 0, P.cone);
  power(m, ...p(-9, 9));
  if (st >= 2) { m.box(p(-14, -11)[0], p(-14, -11)[1], 0, p(14, 12)[0], p(14, 12)[1], .4, M('#d8dde6', { ns: 1, hl: 0, o: 0, tex: (a, b) => mod(a + b, 8) < 1.2 ? r.yellow : undefined })); crate(m, ...p(9, 7), rose); if (big) crate(m, ...p(9, -4), main); }
  if (st >= 3) { if (big) lift(m, ...p(-4, -6)); else place(m, small('#fdfaf4', gold), ...p(-3, -5)); }
  if (st >= 4) { m.at(...p(-17, 2), 0, (q) => mast(q, 40)); m.at(...p(18, 2), 0, (q) => tank(q, main)); }
  if (st >= 5) { [rose, main, C.teal].forEach((c, i) => flag(m, ...p(-14 + i * 11, -16), c, 30)); glow(m, s, big ? 21 : 13, -78, big ? 30 : 18); }
}

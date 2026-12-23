import { PLANS, type StandPlan } from '../src/scene/routes.ts';
import type { ElementId } from '../src/sim/types.ts';
import { A, type Role } from './decor.ts';
import { hash, M, Model, ramp, S, type Mat } from './engine.ts';
import { azure, belts, carpet, cart, gateSign, lamp, mast, mat, paper, pearl, pile, planks, rope, truck, vending, type Stage } from './kit.ts';
import { C, mod, P, r, sign, stripes } from './props.ts';

/** Décors du national : blanc, verre et bleu azur, avec des touches de jaune et de corail. */
const { floor, abs } = Math;
const blue = azure.r, gold = M('#ffc93a'), solar = M('#2d4f86', { tex: (x, y, _z, _nx, _ny, nz) => nz > .5 ? (mod(x, 7) < .8 || mod(y, 6) < .8 ? r.steel : mod(x + y, 23) < 3 ? S(ramp('#2d4f86'), 2) : undefined) : r.white });
export const neon = (c: string) => M(c, { glow: c, u: 1, ns: 1 });
export const glassWall = (step = 9): Mat => M('#a9def4', { glow: '#ffd68c', ns: 1, tex: (x, y, z, nx) => z < 1.4 || mod(nx > .9 ? y : x, step) < 1 ? r.white : undefined });
export const copy = (m: Model, from: Model, x: number, y: number, z = 0) => { m.id++; for (const p of from.p) m.solid(p, x, y, z); };
export const flag = (m: Model, x: number, y: number, c: Mat, h = 26) => m.at(x, y, 0, (q) => { q.box(-.5, -.5, 0, .5, .5, h, C.dark); q.box(.5, -.4, h - 8, 9, .2, h - 1, c); });

/** voiture garée, avant vers +y : CAR.car tournée d'un quart */
function parked(m: Model, x: number, y: number, z: number, c: string): void {
  m.at(x, y, z, (q) => {
    q.box(-4.4, -9, 1.6, 4.4, 9, 5.4, M(c, { tex: (a, _b, h, _nx, ny) => ny > .9 && h > 3 && h < 4.6 && abs(a) > 2.4 ? r.amber : undefined }));
    q.box(-3.8, -6, 5.4, 3.8, 4, 9, M(c, { tex: (_a, b, h, _nx, _ny, nz) => nz < .9 && h < 8.2 && abs(b + 1) > .6 ? r.dglass : undefined }));
    for (const b of [-5.5, 5.5]) for (const s of [-1, 1]) q.cyl('x', b, 1.8, 1.9, s * 4.4 - .5, s * 4.4 + .5, C.rubber);
  });
}
const PAINT = ['#ff6d57', '#f8f6f1', '#4b93e6', '#ffc93a', '#1fb3a7', '#8c5bb5', '#dfe6ee', '#35435f'];
/** une rangée de places de 13 de large : `full` = part occupée */
export const row = (m: Model, x: number, y: number, z: number, n: number, seed: number, full: number) => { for (let i = 0; i < n; i++) if (hash(i * 3 + seed, seed * 7) < full) parked(m, x + 6.5 + i * 13, y, z, PAINT[floor(hash(i + seed, seed) * PAINT.length)]!); };
/** dalle de parking : marquage au sol, muret et poteaux */
export const deck = (m: Model, x0: number, y0: number, x1: number, y1: number, z: number, rim = blue) => {
  m.box(x0, y0, z - 2, x1, y1, z, M('#dfe5ee', { tex: (x, y, _z, _nx, _ny, nz) => nz < .9 ? undefined : mod(x - x0, 13) < 1 && (y < y0 + 18 || y > y1 - 18) ? r.white : ramp('#7c879c') }));
  const wall = M('#f4f7fb', { tex: (_x, _y, h) => h > z + 2.2 ? rim : undefined });
  m.box(x0, y1 - 1, z, x1, y1, z + 3.4, wall); m.box(x1 - 1, y0, z, x1, y1 - 1, z + 3.4, wall); m.box(x0, y0, z, x1, y0 + 1, z + 3.4, wall); m.box(x0, y0 + 1, z, x0 + 1, y1 - 1, z + 3.4, wall);
};

/** couleur d'une boutique : sa matière et sa teinte */
export interface Tint { mat: Mat; hex: string; role: Role }
const AZURE: Tint = { mat: azure, hex: '#3f8cf0', role: 'main' };
export function coffeeShop(q: Model, st: number, c = AZURE): void {
  q.box(0, 6, 0, 21, 11, 8, st >= 4 ? A(c.role, c.hex, { tex: (_x, _y, z) => z < 1.6 ? r.ink : undefined }) : M('#e0a468', { tex: planks('#e0a468') })); q.box(-.6, 5.4, 8, 21.6, 11.6, 9.2, C.white); q.box(1, 6.5, 9.2, 6, 9.5, 14, C.steel);
  if (st >= 2) { q.box(0, 0, 0, 21, 1.6, 23, C.cream); q.box(5, 1.6, 10, 16, 2.6, 20, sign('#35435f', '#ffd89a', 'cup', 5, 10, 11, 10)); }
  if (st >= 3) q.ext('x', [[1, 25], [12, 20], [12, 21.6], [1, 27]], -1, 22, stripes(c.hex, '#f8f6f1', 3.7, 0, c.role));
  if (st >= 2) q.at(2, 21, 0, (d) => { P.table(d); d.at(-1, -5, 0, (e) => P.stool(e)); });
  if (st >= 4) { q.at(18, 21, 0, (d) => { P.table(d); d.at(1, -5, 0, (e) => P.stool(e, C.yellow)); }); q.box(12, 7, 9.2, 18, 10, 12.4, C.coral); }
  if (st >= 5) { for (const x of [2, 10.5, 19]) q.at(x, 14, 21, lamp); q.box(5, 0, 26, 17, 1.6, 37, sign('#ffc93a', '#35435f', 'cup', 5, 26, 12, 11)); q.box(-2, 12, 0, 23, 25, .4, carpet('#c98a58')); q.at(7, 8, 9.2, (d) => { d.cyl('z', 1.4, 0, 1.7, 0, 3.4, C.glass); }); }
  q.lamp(10, 14, 14, 36);
}
export function pressShop(q: Model, st: number, c = AZURE): void {
  const rack = (x: number, y: number, w: number, h: number) => q.at(x, y, 0, (d) => d.box(0, 0, 0, w, 3.4, h, M('#2d4f86', { tex: (a, _b, z, _nx, ny) => ny > .9 && a > .8 && a < w - .8 && z > 1.5 && z < h - 1 ? (mod(z - 1.5, 3.6) < .8 ? r.white : paper[(floor(a / 2.2) * 5 + floor(z / 3.6) * 3) % 6]) : undefined })));
  rack(0, 1, 13, st >= 3 ? 16 : 10);
  if (st >= 2) q.at(17, 6, 0, (d) => { d.box(0, 0, 0, 8, 5, 7, M('#f8f6f1', { tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? C.coral.r : undefined })); d.box(4, 1, 7, 6.4, 4, 9.4, C.ink); });
  if (st >= 3) { rack(14, 0, 11, 18); q.at(0, 13, 0, (d) => d.cyl('z', 0, 0, 2.6, 0, 9, M('#ff9fa8', { tex: (x, y, z) => mod(z, 3) < .8 ? r.white : paper[floor(Math.atan2(y, x) * 1.6 + 9 + z / 3) % 6] }))); }
  if (st >= 4) { q.ext('x', [[1, 24], [12, 19.4], [12, 21], [1, 26]], -1, 26, stripes('#ff6d57', '#f8f6f1', 3.4)); q.box(7, .4, 25.6, 19, 2, 36, sign('#ff6d57', '#fff6e8', 'bag', 7, 25.6, 12, 10.4)); }
  if (st >= 5) { q.box(-2, 4, 0, 27, 23, .4, carpet('#ffb3a6')); q.at(22, 19, 0, (d) => { d.box(-3, -3, 0, 3, 3, 4, C.wood); [[-1.6, -1.6], [1.6, -1.4], [0, 1.4]].forEach(([a, b], i) => d.box(a! - 1.2, b! - 1.2, 4, a! + 1.2, b! + 1.2, 6 + i * 1.4, [C.yellow, C.teal, C.coral][i]!)); }); [C.coral, C.yellow, c.mat].forEach((c, i) => { q.box(-1.4 + i * .5, 17 + i * 2.4, 0, -1 + i * .5, 17.4 + i * 2.4, 13 + i * 2, C.dark); q.ell(-1.2 + i * .5, 17.2 + i * 2.4, 15 + i * 2, 2.2, 2.2, 2.7, c); }); }
  q.lamp(12, 12, 14, 34);
}
export function cafeShop(q: Model, st: number, c = AZURE): void {
  const brick = M('#f3e7d0', { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 11 && z < 13 ? undefined : ny > .9 && z > 13 ? (mod(z, 5) < .9 ? C.woodD.r : mod(x, 2.6) < 1.5 ? paper[floor(x / 2.6 + floor(z / 5) * 3) % 6] : undefined) : undefined });
  q.box(3, 8, 0, 30, 13, 8, M('#e0a468', { tex: (x, y, z, nx, ny) => ny > .9 && st >= 2 && z > 2 && z < 7 && x > 14 ? (mod(z, 2.6) < .7 ? r.white : mod(x, 3) < 2 ? paper[floor(x / 3) % 5] : r.glassL) : planks('#e0a468')(x, y, z, nx, ny, 0) })); q.box(2.4, 7.4, 8, 30.6, 13.6, 9.4, C.white);
  q.box(5, 9, 9.4, 11, 12, 14, C.steel); q.box(6, 12, 10, 10, 12.4, 11.4, C.coral);
  if (st >= 2) { q.box(0, 0, 0, 34, 1.8, 24, brick); q.at(4, 22.4, 0, (d) => { P.table(d); d.at(-.4, -5.6, 0, (e) => P.stool(e, C.yellow)); }); }
  if (st >= 3) { q.at(30, 22, 0, (d) => { P.table(d); d.at(0, -5.6, 0, (e) => P.stool(e)); }); if (st < 5) for (const x of [6, 13, 20, 27]) q.at(x, 14, 19, lamp); q.box(11, 1.8, 14, 23, 3, 25, sign(c.hex, '#fff6e8', 'cup', 11, 14, 12, 11, c.role)); }
  if (st === 4) { q.ext('x', [[1, 29], [16, 24], [16, 25.6], [1, 31]], -2, 36, stripes(c.hex, '#f8f6f1', 4.4, 0, c.role)); q.at(33, 9, 0, P.plant); }
  if (st >= 5) { // mezzanine avec parasols
    for (const x of [-1, 34]) q.box(x, 14, 0, x + 1.2, 15.2, 17, C.steel);
    q.box(-2, 0, 17, 36, 16, 19, M('#f4f7fb', { tex: (x, y, _z, _nx, _ny, nz) => nz > .9 ? (mod(x, 4) < .8 ? S(C.wood.r, -1) : C.wood.r) : c.mat.r }));
    q.box(-2, 15.4, 19, 36, 16, 23.4, glassWall(6)); q.box(35.4, 0, 19, 36, 15.4, 23.4, glassWall(6));
    for (const [x, c] of [[6, '#ff6d57'], [18, '#ffc93a'], [30, '#3f8cf0']] as const) q.at(x, 9.4, 19, (d) => { P.table(d); d.box(-.4, -.4, 6, .4, .4, 11, C.dark); d.ell(0, 0, 9.4, 5.6, 5.6, 3.4, M(c, { hl: 0, tex: (a, b, z) => z < 9.6 ? S(ramp(c), -1) : mod(Math.atan2(b, a) / Math.PI * 4, 2) < 1 ? r.white : undefined })); });
    for (const x of [4, 12, 20, 28]) q.at(x, 13, 15.4, (d) => d.ell(0, 0, 0, 2, 2, 1.6, C.lampOn));
    q.box(-3, 13.8, 0, 37, 26, .4, carpet('#c98a58')); q.lamp(17, 10, 30, 34);
  }
  q.lamp(17, 18, 14, 44);
}
export function souvenirsShop(q: Model, st: number, c = AZURE): void {
  const globe = (x: number, y: number, z: number, s = 1) => q.at(x, y, z, (d) => { d.cyl('z', 0, 0, 2 * s, 0, 1.4 * s, C.woodD); d.ell(0, 0, 3.8 * s, 2.7 * s, 2.7 * s, 2.7 * s, M('#a9def4', { glow: '#cdefff', tex: (_x, _y, h) => h < 3.4 * s ? r.white : undefined })); });
  const bear = (x: number, y: number, z: number, c: string, s = 1) => q.at(x, y, z, (d) => { const f = M(c), e = M('#fff0d8'); d.ell(0, 0, 3 * s, 3 * s, 2.6 * s, 3.2 * s, f); d.ell(.6 * s, 1.6 * s, 2.8 * s, 1.7 * s, 1.4 * s, 2 * s, e); d.ell(0, 0, 7.6 * s, 2.6 * s, 2.4 * s, 2.4 * s, f); d.ell(.7 * s, 2 * s, 7 * s, 1.2 * s, 1 * s, 1 * s, e); for (const a of [-1, 1]) { d.ell(a * 2 * s, 0, 9.8 * s, 1 * s, .8 * s, 1 * s, f); d.ell(a * 2.4 * s, 1.6 * s, 1.2 * s, 1.3 * s, 1.8 * s, 1.2 * s, f); } });
  const shelf = (x: number, w: number, h: number) => q.at(x, 0, 0, (d) => { d.box(0, 0, 0, w, 1.2, h, C.cream); for (let z = 0; z <= h - 5; z += 6) d.box(0, 1.2, z, w, 4.4, z + 1, C.wood); });
  // table de cartes et boules à neige
  q.at(2, 9, 0, (d) => { d.box(0, 0, 4.4, 17, 7, 5.6, C.wood); for (const a of [1, 15]) for (const b of [1, 5]) d.box(a, b, 0, a + 1, b + 1, 4.4, C.woodD); });
  globe(5, 12.4, 5.6); globe(11, 12.4, 5.6);
  if (st >= 2) { shelf(0, 24, 19); for (let i = 0; i < 4; i++) bear(3.4 + i * 5.8, 2.8, 7, ['#c98a58', '#ff9fa8', '#f8f6f1', '#8cc7f5'][i]!, .5); for (let i = 0; i < 4; i++) globe(3.6 + i * 5.6, 2.8, 13, .62); for (let i = 0; i < 5; i++) q.box(1.6 + i * 4.6, 1.6, 1, 4.6 + i * 4.6, 4, 4.4, [C.coral, c.mat, C.yellow, C.teal, C.plum][i]!); }
  if (st >= 3) { q.box(2, 8.8, 5.6, 4, 15.8, 5.7, C.white); globe(16.4, 12.4, 5.6, 1.1); q.box(6, 0, 19, 18, 1.8, 30, sign('#ff6d9a', '#fff6e8', 'bag', 6, 19, 12, 11)); q.at(24.5, 10, 0, (d) => { d.cyl('z', 0, 0, .5, 0, 12, C.dark); for (const [z, c] of [[4, 0], [8, 2]] as const) d.cyl('z', 0, 0, 2.5, z, z + 3.4, M('#f8f6f1', { tex: (x, y) => paper[floor(Math.atan2(y, x) * 1.8 + 9 + c) % 6] })); }); }
  if (st >= 4) { q.ext('x', [[1, 25], [12, 20], [12, 21.6], [1, 27]], -1, 27, stripes('#ff6d9a', '#f8f6f1', 3.5)); bear(23.4, 22, 0, '#c98a58', 1.15); }
  if (st >= 5) { // la montgolfière-vitrine et le tapis
    q.box(-2, 7, 0, 28, 27, .4, carpet('#ffb9cf')); q.at(-1, 21, 0, (d) => { d.box(-2.4, -2.4, 0, 2.4, 2.4, 3.6, C.woodD); for (const a of [-2, 1.6]) for (const b of [-2, 1.6]) d.box(a, b, 3.6, a + .4, b + .4, 9, C.dark); d.ell(0, 0, 15, 6, 6, 7, M('#ff6d9a', { hl: 0, tex: (x, y) => { const k = mod(Math.atan2(y, x) / Math.PI * 4, 3); return k < 1 ? r.white : k < 2 ? r.yellow : undefined; } })); });
    for (const x of [3, 12, 21]) q.at(x, 14, 19.4, (d) => d.ell(0, 0, 0, 2, 2, 1.8, C.lampOn));
  }
  q.lamp(12, 14, 14, 38, [255, 214, 190]);
}

// Le bandeau de toit cache le bas du tarmac : tout le matériel se tient plus loin, devant les ailes et à côté du nez.
export function tourismGear(m: Model, st: number, { x, y }: StandPlan, c = AZURE): void {
  for (const a of [-19.6, 21]) m.at(x + a, y + 6, 0, P.cone);
  m.at(x + 11, y + 17, 0, P.cone); m.at(x - 9, y + 14, 0, P.cone);
  if (st >= 2) m.at(x + 14, y + 12, 0, (q) => { for (const [a, b] of [[0, 0], [5, 1], [2, 5]] as const) q.cyl('z', a, b, 2.3, 0, 6, M('#ff6d57', { tex: (_x, _y, z) => mod(z, 3) < .8 ? r.white : undefined })); });
  if (st >= 3) copy(m, small('#ffc93a'), x - 14, y + 23);
  if (st >= 4) { m.at(x + 24, y + 16, 0, (q) => mast(q, 26)); m.box(x + 3, y + 5, 0, x + 20, y + 11, .4, mat(c.role, c.hex)); m.at(x + 12, y + 24, 0, (q) => pile(q, 6)); }
  if (st >= 5) { flag(m, x - 22.4, y + 12, c.mat); flag(m, x - 22.4, y + 21, gold); flag(m, x - 22.4, y + 30, C.coral); m.box(x - 19, y - 24, 0, x - 18, y + 4, .4, neon('#ffd257')); m.box(x + 18, y - 24, 0, x + 19, y + 4, .4, neon('#ffd257')); }
}
export function turbopropGear(m: Model, st: number, { x, y }: StandPlan, c = AZURE): void {
  for (const a of [-30, 30]) m.at(x + a, y + 8, 0, P.cone);
  m.at(x - 12, y + 24, 0, P.cone); m.at(x + 18, y + 24, 0, P.cone);
  if (st >= 2) { cart(m, x - 20, y + 12, 0); cart(m, x - 20, y + 21, 1); m.at(x + 12, y + 12, 0, (q) => pile(q, 3)); }
  if (st >= 3) truck(m, x - 14, y + 36);
  if (st >= 4) { m.at(x - 29, y + 18, 0, (q) => mast(q, 34)); m.at(x + 29, y + 18, 0, (q) => mast(q, 34)); m.box(x + 8, y + 8, 0, x + 16, y + 32, .4, mat(c.role, c.hex)); }
  if (st >= 5) { flag(m, x - 29, y + 28, C.coral, 30); flag(m, x + 29, y + 28, gold, 30); for (const a of [-29, 28]) m.box(x + a, y - 30, 0, x + a + 1, y + 6, .4, neon('#ffd257')); }
}
export function jetGear(m: Model, st: number, { x, y }: StandPlan, c = AZURE): void {
  m.at(x - 9, y + 40, 0, P.cone); m.at(x - 32, y + 10, 0, P.cone); m.at(x + 34, y + 10, 0, P.cone);
  m.at(x - 17, y + 20, 0, (q) => { q.box(-4, -3, 1, 6, 3, 6, gold); q.box(-4, -3, 6, 0, 3, 8.4, C.ink); for (const a of [-2, 4]) for (const b of [-3, 3]) q.cyl('y', a, 1.4, 1.4, b - .4, b + .4, C.rubber); }); // groupe électrique
  if (st >= 2) { cart(m, x - 26, y + 30, 0); cart(m, x - 26, y + 39, 1); cart(m, x - 26, y + 48, 0); }
  if (st >= 3) { copy(m, small('#f4f7fb', c.mat.r), x - 8, y + 50); m.at(x + 31, y + 30, 0, (q) => tank(q, c.mat)); m.box(x - 8, y + 37.4, 0, x + 8, y + 38.6, .4, neon('#ffd257')); }
  if (st >= 4) { m.at(x - 35, y + 24, 0, (q) => mast(q, 40)); m.cyl('z', x + 16, y + 20, 7.9, 18.6, 21.4, c.mat); m.box(x - 30, y + 12, 0, x - 11, y + 15, .4, mat(c.role, c.hex)); }
  if (st >= 5) { // totem lumineux de la porte, fanions, balisage
    m.at(x + 16, -4, 36, (q) => { for (const a of [-4, 3]) q.box(a, -.6, 0, a + 1, .6, 6, C.steel); q.box(-7, -1.2, 6, 7, 1.2, 18, sign('#ffc93a', '#35435f', 'plane', -7, 6, 14, 12)); });
    flag(m, x - 35, y + 34, C.coral, 30); flag(m, x - 35, y + 44, c.mat, 30);
    for (const a of [-33.6, 34]) for (let b = -36; b < 8; b += 11) m.box(x + a, y + b, 0, x + a + 1, y + b + 7, .4, neon('#ffd257'));
  }
}
const stands = (p: string) => PLANS.national.stands.filter((s) => s.plane === p);

export const national: Partial<Record<ElementId, Stage>> = {
  parking: (m, st) => {
    // arrêt de la navette, contre la façade ; la borne ; puis le parking lui-même
    m.at(24, 90, 0, (q) => {
      if (st === 1) { q.box(8, 2, 0, 9, 3, 13, C.dark); q.box(5, 1.6, 12, 12, 3.4, 18, azure); q.box(6.4, 3.4, 13.4, 10.6, 3.7, 16.6, C.white); q.box(14, 2, 2.2, 28, 5, 3.4, C.wood); for (const x of [15, 26]) q.box(x, 2.4, 0, x + 1, 4.6, 2.2, C.dark); }
      else {
        q.box(2, 0, 0, 38, 1, 13, glassWall(9)); q.box(0, -1, 13, 40, 7, 14.8, st >= 5 ? gold : azure);
        for (const x of [2, 37]) q.box(x, 5, 0, x + 1, 6, 13, C.steel);
        q.box(6, 1.6, 2.4, 24, 4, 3.6, C.wood); q.lamp(20, 8, 10, 34);
        if (st >= 3) { q.at(28, 1, 5, (d) => P.board(d, 9, 7)); q.box(8, 4, 14.8, 20, 5.4, 22, A('main', '#3f8cf0', { glow: '#3f8cf0', tex: (x, _y, z, _nx, ny) => ny > .9 && z > 16.4 && z < 20.4 && x > 9.4 && x < 18.6 && mod(x, 2.6) < 1.8 ? r.white : undefined })); }
      }
    });
    m.at(20, 107, 0, (q) => { q.box(-1.6, -1.6, 0, 1.6, 1.6, 9, A('main', '#3f8cf0', { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 5 && z < 8 && abs(x) < 1 ? r.txt : undefined })); q.box(-2, -2, 9, 2, 2, 10.4, C.white); });
    // panneau P
    m.at(80, 100, 0, (q) => { const h = 12 + st * 3; q.box(-1, -1, 0, 1, 1, h, C.dark); q.box(-6, -1.4, h, 6, 1.4, h + 13, A('main', '#3f8cf0', { glow: '#3f8cf0', tex: (x, _y, z, _nx, ny) => { const u = floor(x + 3), v = floor(z - h - 2); return ny > .9 && u >= 0 && u < 6 && v >= 0 && v < 9 && (u < 2 || (v > 2 && u < 5 && (v < 5 || v > 6)) || (u > 3 && v > 3 && v < 8)) ? r.white : undefined; } })); });
    const lines = (x0: number, x1: number, y0: number, y1: number) => m.box(x0, y0, 0, x1, y1, .3, M('#66738c', { ns: 1, hl: 0, o: 0, tex: (x) => mod(x - x0, 13) < 1.1 ? r.white : undefined }));
    lines(90, 208 - 13, 56, 74);
    if (st < 4) {
      lines(90, 181, 82, 100);
      row(m, 90, 65, 0, 8, 2, [0, .55, .8, .95][st]!);
      row(m, 142, 91, 0, 3, 5, [0, .4, .8, 1][st]!);
      if (st >= 2) for (const x of [106, 158]) m.at(x, 78, 0, (q) => { q.box(-7, -1.6, 0, 7, 1.6, 1.4, pearl); q.at(0, 0, 1, (d) => P.tree(d, .6, x > 120 ? 3 : 0)); });
      if (st === 3) { // ombrières solaires
        for (const x of [92, 143, 194]) for (const y of [57, 73]) m.box(x, y, 0, x + 1.2, y + 1.2, 12.6, C.steel);
        m.at(0, 0, 0, (q) => q.ext('x', [[54.6, 15.6], [76, 12.4], [76, 13.6], [54.6, 16.8]], 90, 197, solar));
      }
      m.at(186, 96, 0, (q) => { q.box(-3, -3, 0, 3, 3, 9, M('#f4f7fb', { tex: (_x, _y, z, nx, ny) => (nx > .9 || ny > .9) && z > 4 && z < 8 ? r.glass : undefined })); q.box(-4, -4, 9, 4, 4, 10.4, azure); q.box(4, 1.4, 4, 16, 2.4, 5.2, M('#f8f6f1', { tex: (x) => mod(x, 4) < 2 ? r.coral : undefined })); });
    } else {
      // étage : rampe à droite, piliers, voitures dessous et dessus
      const x0 = 104, x1 = 182, back = 62, front = 103;
      row(m, x0, 93, 0, 6, 5, .85);
      for (const x of [x0 + 1, 130, 156, x1 - 3]) for (const y of [back + 1, front - 3]) m.box(x, y, 0, x + 2, y + 2, 12, pearl);
      deck(m, x0, back, x1, front, 14);
      row(m, x0, 72, 14, 6, 8, .8);
      m.at(0, 0, 0, (q) => q.ext('x', [[66, 0], [101, 0], [66, 14]], x1, x1 + 13, M('#8b96aa', { tex: (x, _y, _z, nx) => nx > .9 ? r.white : abs(x - x1 - 6.5) < .6 ? r.yellow : undefined })));
      if (st === 4) { row(m, x0, 93, 14, 6, 3, .7); m.at(97, 66, 0, (q) => { q.box(-4, -4, 0, 5, 5, 28, glassWall(4.4)); q.box(-5, -5, 28, 6, 6, 30, azure); }); }
      if (st >= 5) { // deuxième étage en retrait vers le boulevard, ascenseur de verre, enseigne
        for (const x of [x0 + 1, 130, 156, x1 - 3]) for (const y of [80, front - 3]) m.box(x, y, 14, x + 2, y + 2, 25, pearl);
        deck(m, x0, 79, x1, front, 27);
        row(m, x0, 93, 27, 6, 9, .75);
        m.at(97, 66, 0, (q) => { q.box(-4, -4, 0, 5, 5, 40, glassWall(4.4)); q.box(-5, -5, 40, 6, 6, 42, gold); q.lamp(0, 6, 20, 30, [180, 225, 255], .8); });
        m.box(x0 + 18, front - .4, 16, x0 + 60, front + 1, 24, A('main', '#3f8cf0', { glow: '#4f97f5', tex: (x, _y, z, _nx, ny) => ny > .9 && z > 18 && z < 22 && mod(x, 4) < 2.8 && x > x0 + 21 && x < x0 + 57 ? r.white : undefined }));
      }
    }
    m.lamp(140, 80, 14, 60, [255, 236, 200], .7);
  },

  checkin: (m, st) => m.at(-54, 44, 1, (q) => {
    const desk = (x: number, w: number) => q.at(x, 0, 0, (d) => {
      d.box(0, 0, 0, w, 6, 7, M('#f4f7fb', { tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? blue : ny > .9 && z < 5.8 ? S(blue, 1) : undefined }));
      d.box(-.5, -.5, 7, w + .5, 6.6, 8.2, st >= 4 ? C.white : C.wood); d.box(w - 5.4, 1.5, 8.2, w - 1.4, 2.6, 11.8, C.ink);
      d.box(w, 0, 0, w + 6, 6, 2.4, M('#59667f', { tex: (a, b, _z, _nx, _ny, nz) => nz > .9 && b > 1 && b < 5 ? S(ramp('#414c63'), mod(a, 3) < 1 ? 1 : 0) : undefined }));
      if (st >= 3) { d.box(1, 1, 8.2, 1.8, 1.8, 13, C.steel); d.box(0, .8, 13, w - 1, 2, 17.4, M('#26395c', { glow: '#3f78b8', tex: (a, _b, z, _nx, ny) => ny > .9 && z > 14.4 && z < 16.4 && mod(a, 2.4) < 1.6 ? r.amber : undefined })); }
    });
    const kiosk = (x: number, y: number) => q.at(x, y, 0, (d) => { d.box(0, 0, 0, 4, 3.4, 10, azure); d.box(.5, 3.4, 5, 3.5, 3.8, 9.2, C.screen); d.box(.4, 3.4, 3, 3.6, 5, 3.8, C.white); });
    if (st <= 2) { desk(1, 12); desk(23, 12); } else { desk(-1, 9); desk(15, 9); desk(31, 9); }
    if (st >= 2) { kiosk(36, 12); kiosk(42, 12); }
    if (st >= 3) q.box(-1, 7, 0, 32, 27, .4, mat('soft', '#8fbdf5'));
    if (st >= 4) { kiosk(36, 22); kiosk(42, 22); rope(q, [[4.6, 9], [4.6, 29]]); }
    if (st >= 5) {
      q.box(-3, -3.4, 0, -2, -2.4, 24, C.steel); q.box(46.6, -3.4, 0, 47.6, -2.4, 24, C.steel);
      q.box(-4, -3.6, 21, 48.6, -1.8, 26, M('#ffc93a', { glow: '#ffd257', tex: (x, _y, z, _nx, ny) => ny > .9 && z > 22.4 && z < 24.6 && mod(x, 3.4) < 2.2 && abs(mod(x, 27) - 12) < 9 ? r.ink : undefined }));
      q.at(-1.4, 16, 0, P.plant); q.at(-1.4, 28, 0, P.plant); rope(q, [[26.6, 14.4], [26.6, 22]]);
    }
    q.lamp(22, 14, 16, 48);
  }),

  security: (m, st) => {
    const lane = (x: number) => { // tapis de contrôle à gauche, portique à droite
      m.at(x, 43, 1, P.scanner);
      m.at(x + 8, 52, 1, P.arch);
      if (st >= 3) m.at(x + 6.5, 52, 20, (d) => d.box(0, 0, 0, 15, 4, 5, M('#4cc26a', { glow: '#7dffa0', tex: (a, _b, z, _nx, ny) => ny > .9 && z > 1.6 && z < 3.4 && mod(a, 3) < 2 ? r.white : undefined })));
      if (st >= 3) m.box(x + 8, 57, 1, x + 20, 66, 1.4, mat('soft', '#8fbdf5'));
    };
    if (st === 1) { m.at(51, 52, 1, P.arch); m.at(42, 48, 1, (d) => { d.box(0, 0, 0, 6, 14, 6, C.wood); d.at(3, 4, 6, (b) => P.suitcase(b, C.coral)); }); } else lane(43);
    if (st >= 4) lane(22);
    if (st >= 5) {
      m.box(30, 41, 1, 42, 42, 10, glassWall(6)); m.box(52, 41, 1, 55, 42, 10, glassWall(6)); m.box(59.4, 41, 1, 64, 42, 10, glassWall(6));
      m.at(24, 68, 1, (d) => { d.box(0, 0, 0, 8, 5, 7, azure); d.box(-.5, -.5, 7, 8.5, 5.5, 8, C.white); d.box(2, 1, 8, 6.4, 2, 12, C.screen); });
      m.at(18.6, 40, 1, P.plant);
      for (const x of [43, 22]) m.box(x + 7.4, 51.6, 25, x + 20.6, 56.4, 26, neon('#7dffa0'));
    }
    m.lamp(52, 60, 16, 40, [205, 235, 255], .8);
  },

  gate: (m, st) => {
    const seats = (y: number, n: number, c: Mat) => m.at(18, y, 1, (d) => P.seats(d, n, c));
    seats(6, st >= 2 ? 5 : 3, st >= 3 ? azure : C.steel);
    if (st >= 2 && st < 5) m.at(-9.6, 3, 19, gateSign);
    if (st >= 3) { seats(17, 5, azure); m.at(10.5, 8, 1, (d) => { d.box(0, 0, 0, 5, 7, 7, M('#f4f7fb', { tex: (_x, _y, z) => z < 5 ? blue : undefined })); d.box(1.4, 1.4, 7, 2.6, 5, 11, C.ink); }); }
    if (st >= 4) {
      m.at(19, 3, 14, (d) => P.board(d, 26, 12));
      m.box(16.4, 5, 1, 47, 28, 1.4, mat('main', '#5b9bf0'));
      m.box(-2, 4, 1, 9.4, 28, 1.4, carpet('#ffd257'));
      m.at(47, 8, 1, P.plant);
    }
    if (st >= 5) { // portiques d'embarquement et accueil doré
      m.box(-14, 3, 18, 6, 5, 29, sign('#ffc93a', '#35435f', 'plane', -14, 18, 20, 11));
      for (const x of [-2.4, 9]) m.at(x, 9, 1, (d) => { d.box(-.7, -3, 0, .7, 3, 8, C.white); d.box(-.7, 1, 8, .7, 3, 9.4, C.green); });
      m.at(17, 25, 1, P.plant); m.at(47, 26, 1, P.plant);
      m.at(32, 25.6, 1, (d) => { d.cyl('z', 0, 0, 1, 0, 7, C.steel); d.cyl('z', 0, 0, 3.4, 7, 8, C.white); for (const a of [-1.6, 1.4]) d.box(a, -.4, 8, a + .8, .4, 10.4, C.screen); });
    }
    m.lamp(2, 14, 16, 34); m.lamp(32, 16, 16, 38);
  },

  baggage: (m, st) => m.at(-186, -58, 0, (q) => {
    const w = st >= 2 ? 58 : 34, top = st >= 4 ? 24 : 18;
    q.at(4, 30, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < (st >= 2 ? 6 : 3); i++) d.at(5 + i * 8, 4.4, 5, (b) => P.suitcase(b, [C.coral, C.blue, C.yellow, C.plum, C.teal, C.woodD][i])); });
    if (st >= 3) q.at(4, 12, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < 5; i++) d.at(8 + i * 9, 4.4, 5, (b) => P.suitcase(b, [C.teal, C.coral, C.woodD, C.blue, C.yellow][i])); });
    for (const x of [0, w - 1.6]) for (const y of [0, 41]) q.box(x, y, 0, x + 1.6, y + 1.6, top, C.steel);
    if (st < 3) q.box(-1, -1, top, w + 1, 18, top + 1.8, M('#b3bece', { tex: (x) => mod(x, 5) < 1 ? S(C.steel.r, -1) : undefined }));
    if (st >= 3) q.ext('x', [[-3, top + 6], [st >= 4 ? 22 : 16, top], [st >= 4 ? 22 : 16, top + 1.8], [-3, top + 8]], -2, w + 2, st >= 4 ? M('#f4f7fb', { tex: (x) => mod(x, 12) < 1 ? blue : mod(x, 12) > 4 && mod(x, 12) < 9 ? r.glassL : undefined }) : stripes('#3f8cf0', '#f8f6f1', 4.6, 0, 'main'));
    if (st >= 2) q.box(0, 0, 0, w, 1.4, top, st >= 4 ? glassWall(10) : M('#dfe6ee', { tex: (x) => mod(x, 6) < 1 ? S(C.steel.r, 0) : undefined }));
    if (st >= 4) { // scanners sur les deux tapis
      for (const [x, y] of [[18, 27.4], [34, 9.4]] as const) q.at(x, y, 0, (d) => d.box(0, 0, 0, 11, 14, 15, M('#f4f7fb', { tex: (a, b, z, nx, ny) => nx > .9 && z > 5 && z < 11 && b > 2 && b < 12 ? r.dglass : ny > .9 && z > 9 && z < 12 && a > 2 && a < 9 ? ramp('#7dffa0', { glow: '#7dffa0' }) : z < 2 ? blue : undefined })));
    }
    if (st >= 5) {
      for (const x of [9, 44]) q.at(x, 25.6, 0, (d) => { d.box(-3, -3, 0, 3, 3, 3, C.ink); d.cyl('z', 0, 0, 2, 3, 10, gold); d.ext('y', [[-1, 9], [1.6, 9], [-5, 18], [-7.6, 17]], -1.2, 1.2, gold); d.box(-9, -1.4, 11, -5.4, 1.4, 17, C.dark); d.ell(0, 0, 10, 2.4, 2.4, 2.4, C.ink); });
      q.box(16, -1, top + 7, 42, .6, top + 18, sign('#3f8cf0', '#f8f6f1', 'bag', 16, top + 7, 26, 11, 'main'));
      q.box(-1, 43, 0, w + 1, 44, 2.4, gold);
    }
    q.lamp(w / 2, 24, 12, 44, [255, 224, 170], .85);
  }),

  carousel: (m, st) => {
    m.at(-112, 12, 1, (q) => {
      if (st === 1) { belts(q, 36, 22); q.box(8, 7.5, 4, 28, 14.5, 8, C.steel); } else P.carousel(q, 36, 22);
      if (st >= 5) { for (const [x, y, a, b] of [[-1, -1, 37, 0], [-1, 22, 37, 23], [36, 0, 37, 22]] as const) q.box(x, y, 0, a, b, 5.2, gold); }
    });
    if (st >= 3) m.at(-112, 48, 1, (q) => { P.carousel(q, 36, 20); [C.coral, C.blue, C.yellow, C.plum].forEach((c, i) => q.at(6 + i * 8, 17, 4, (b) => P.suitcase(b, c))); });
    else m.at(-110, 52, 1, (q) => { for (let i = 0; i < 1 + st; i++) q.at(i * 11, 0, 0, (d) => trolley(d)); });
    if (st >= 4) {
      m.at(-111, 3, 15, (d) => P.board(d, 34, 12));
      m.at(-112, 74, 1, (q) => { for (let i = 0; i < 4; i++) q.at(i * 5, 0, 0, (d) => trolley(d)); });
      m.at(-112, 40, 1, P.plant); m.at(-79, 40, 1, P.plant);
    }
    if (st >= 5) {
      m.box(-115, 35, 1, -63, 47, 1.4, mat('soft', '#8fbdf5')); m.box(-74, 10, 1, -63, 35, 1.4, mat('soft', '#8fbdf5'));
      for (const y of [23, 58]) for (const x of [-101, -87]) m.at(x, y, 21, lamp);
      m.at(-69, 70, 1, (d) => { d.box(0, 0, 0, 5, 5, 11, azure); d.box(.6, 5, 5, 4.4, 5.4, 10, C.screen); });
    }
    m.lamp(-94, 24, 18, 46); if (st >= 3) m.lamp(-94, 58, 18, 40);
  },

  vending: (m, st) => m.at(68, 4, 1, (q) => vending(q, st)),

  coffee: (m, st) => m.at(-37, 4, 1, (q) => coffeeShop(q, st)),

  press: (m, st) => m.at(-66, 4, 1, (q) => pressShop(q, st)),

  cafe: (m, st) => m.at(91, 4, 1, (q) => cafeShop(q, st)),

  souvenirs: (m, st) => m.at(142, 4, 1, (q) => souvenirsShop(q, st)),

  tourism: (m, st) => stands('tourism').forEach((s) => tourismGear(m, st, s)),
  turboprop: (m, st) => stands('turboprop').forEach((s) => turbopropGear(m, st, s)),
  jet: (m, st) => stands('jet').forEach((s) => jetGear(m, st, s)),
};

/** chariot à bagages de l'aérogare */
export function trolley(m: Model, handle = azure): void { m.box(0, 0, 1.4, 9, 4, 2.4, C.steel); m.box(0, 0, 2.4, 1, 4, 8, handle); m.box(1.4, .4, 2.4, 7, 3.6, 5.6, M(['#ff6d57', '#ffc93a', '#8c5bb5'][abs(m.id) % 3]!)); }
/** petite camionnette de piste, avant vers +x */
export function small(c: string, side = blue): Model { const m = new Model(); m.box(-9, -4, 1.8, 3, 4, 11, M(c, { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 4 && z < 8 && x > -7 && x < 1 ? side : undefined })); m.box(3, -4, 1.8, 9, 4, 8.6, M('#f8f6f1', { tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 5 && z < 8 ? r.dglass : undefined })); m.box(4, -1.4, 8.6, 6, 1.4, 9.8, C.lampOn); for (const x of [-5.5, 5.5]) for (const s of [-1, 1]) m.cyl('y', x, 1.9, 1.9, s * 4 - .5, s * 4 + .5, C.rubber); return m; }
/** citerne de kérosène, dans le sens de y */
export function tank(m: Model, cab = azure): void { m.box(-4.4, -12, 2, 4.4, 6, 4, C.dark); m.cyl('y', 0, 8.4, 4.4, -12, 5, M('#f8f6f1', { tex: (_x, y) => y > -6 && y < -2 ? cab.r : undefined })); m.box(-4.4, 6, 1.8, 4.4, 13, 11, { ...cab, tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 6 && z < 10 ? r.dglass : undefined }); for (const y of [-8, -3, 9]) for (const s of [-1, 1]) m.cyl('x', y, 2, 2, s * 4.4 - .5, s * 4.4 + .5, C.rubber); }

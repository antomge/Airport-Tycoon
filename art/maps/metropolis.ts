import { hash, M, Model, ramp, S, type Tex } from '../engine.ts';
import { G, grass, lot } from '../ground.ts';
import { C, mod, P, r } from '../props.ts';
import { motorboat, palm, sailboat } from './coast.ts';

/** Autour du grand hub : la métropole au-delà de la piste, un quartier sous le boulevard, et le jardin des serres. */
const { abs, sin, cos, PI, floor, hypot, atan2, max } = Math;
const lit = ramp('#8fb4d8', { glow: '#ffd68c' }), warm = ramp('#a3c4de', { glow: '#ffb765' }), dim = ramp('#86aacf', { glow: '#37508a' });
const quayA = ramp('#ebe5dc'), quayB = ramp('#dfd8ce'), seas = ['#7fdce0', '#5cc4e6', '#49aee0'].map((c) => ramp(c)), glint = ramp('#a6e2f8'), foam = ramp('#ffffff'), street = ramp('#6b7790'), lawn = ramp('#7cc566'), lawnL = ramp('#8ed074'), sandy = ramp('#eadbb9');

const BAY = { near: -262, far: -350 };
const paving = (x: number, y: number) => (mod(x, 10) < 1 || mod(y, 10) < 1 ? S(quayB, -1) : (floor(x / 10) + floor(y / 10)) & 1 ? quayA : quayB);
/** la baie entre la piste et la ville */
export function bay(x: number, y: number): number | undefined {
  if (y > BAY.near + 14) return undefined;
  if (y > BAY.near) return y < BAY.near + 1.4 ? G.conc : y > BAY.near + 12.6 ? S(quayB, -1) : paving(x, y);
  if (y > BAY.far) {
    const d = Math.min(BAY.near - y, y - BAY.far), h = hash(floor(x / 5), floor(y / 2));
    return d < 1.4 ? foam : h > .955 ? glint : seas[d < 9 ? 0 : d < 24 ? 1 : 2];
  }
  if (y > BAY.far - 14) return y > BAY.far - 1.4 ? G.conc : paving(x, y);
  return mod(x, 62) < 11 || mod(y + 364, 58) > 47 ? (abs(mod(x, 62) - 5.5) < .5 && mod(y, 8) < 4 ? G.white : street) : paving(x, y);
}

/** façade : bandes ou fenêtres, chacune allumée ou non la nuit */
const windows = (seed: number, w = 4, bands = false, base = -1): Tex => (x, y, z, nx, ny, nz) => {
  if (nz > .75) return undefined;
  const u = nx > .9 ? y : ny > .9 ? x : atan2(y, x) * 12, h = hash(floor(u / w) + seed, floor(z / 5) * 3 + (nx > .9 ? 40 : 0)), on = h > .72 ? warm : h > .36 ? lit : dim;
  return z < 4 ? (base >= 0 ? base : undefined) : bands ? (mod(z, 5) > 1.7 ? on : undefined) : mod(u, w) > 1.3 && mod(z, 5) > 1.7 ? on : undefined;
};
const block = (m: Model, w: number, d: number, h: number, c: string, seed: number, bands = false, z = 0) => m.box(-w / 2, -d / 2, z, w / 2, d / 2, z + h, M(c, { tex: windows(seed, 4, bands) }));
/** toiture : jardin, piscine, machines ou terrasse */
function roof(m: Model, w: number, d: number, h: number, kind: number): void {
  if (kind === 0) { m.box(-w / 2 + 2, -d / 2 + 2, h, w / 2 - 2, d / 2 - 2, h + 1, M('#7cc566', { tex: (x, y) => hash(floor(x / 2) + 3, floor(y / 2)) > .8 ? lawnL : undefined })); m.at(-w / 5, 0, h, (q) => P.bush(q, 1)); m.at(w / 5, d / 6, h, (q) => P.bush(q, 2)); }
  if (kind === 1) { m.box(-w / 2 + 3, -d / 2 + 3, h, w / 2 - 3, d / 2 - 3, h + .8, M('#7cc8f2', { glow: '#6fd0ff', tex: (x, y) => abs(x) > w / 2 - 4.2 || abs(y) > d / 2 - 4.2 ? r.white : undefined })); }
  if (kind === 2) { m.box(-w / 4, -d / 4, h, w / 8, d / 8, h + 5, C.steel); m.box(w / 6, 0, h, w / 3, d / 4, h + 3, C.dark); }
  if (kind === 3) { m.box(-w / 2 - 1, -d / 2 - 1, h, w / 2 + 1, d / 2 + 1, h + 2, C.white); }
}

/** les tours du centre, chacune sa silhouette */
export function skyline(m: Model): void {
  const t = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  const spire = (q: Model, z: number, h: number) => { q.box(-.6, -.6, z, .6, .6, z + h, C.steel); q.ell(0, 0, z + h, 1.4, 1.4, 1.4, C.red); };
  t(150, -384, (q) => { [[15, 0, 34], [12, 34, 64], [9, 64, 88], [5, 88, 100]].forEach(([a, b, c], i) => q.box(-a!, -a!, b!, a!, a!, c!, M(['#c7e0ea', '#d5eaf0', '#e2f3f5', '#f2fafa'][i]!, { tex: windows(3 + i, 4, true) }))); spire(q, 100, 16); });
  t(92, -384, (q) => { q.cyl('z', 0, 0, 14, 0, 74, M('#a9d8d6', { tex: windows(11, 4, true) })); q.cyl('z', 0, 0, 15.4, 74, 77, C.white); q.ell(0, 0, 77, 11, 11, 8, M('#a9def4', { glow: '#8fffd8' })); });
  t(30, -384, (q) => { for (const [x, h, c] of [[-9, 84, '#f0d9c4'], [9, 70, '#ecc9ae']] as const) { q.box(x - 7, -11, 0, x + 7, 11, h, M(c, { tex: windows(17 + x) })); q.box(x - 8, -12, h, x + 8, 12, h + 2, C.white); } q.box(-3, -5, 44, 3, 5, 50, M('#a9def4', { glow: '#ffd68c' })); });
  t(-32, -386, (q) => { q.ext('y', [[-14, 0], [14, 0], [14, 58], [-14, 92]], -12, 12, M('#b7cbee', { tex: (x, y, z, nx, ny, nz) => nz > .3 ? (mod(x, 6) < 1 ? r.white : ramp('#cfe0f7')) : windows(29, 4, true)(x, y, z, nx, ny, nz) })); });
  t(-94, -384, (q) => { block(q, 28, 24, 52, '#efe3cf', 31); q.at(0, 0, 52, (d) => { d.box(-9, -8, 0, 9, 8, 14, M('#f6efe2', { tex: windows(33) })); d.ext('x', [[-9, 14], [9, 14], [0, 24]], -10, 10, M('#d9774f')); }); });
  t(214, -386, (q) => { block(q, 30, 26, 46, '#e3d8ee', 37); roof(q, 30, 26, 46, 0); }); t(256, -384, (q) => { q.cyl('z', 0, 0, 12, 0, 60, M('#cfe3f0', { tex: windows(39, 4, true) })); q.cyl('z', 0, 0, 13, 60, 62, C.white); });
  t(-154, -384, (q) => { block(q, 30, 28, 36, '#d6e2f0', 41, true); roof(q, 30, 28, 36, 2); }); t(-212, -386, (q) => { block(q, 28, 24, 28, '#f1dccb', 43); roof(q, 28, 24, 28, 1); }); t(-268, -384, (q) => { block(q, 30, 24, 22, '#dfe9d9', 45); roof(q, 30, 24, 22, 0); });
  // deuxième et troisième rangs, vus entre les premiers
  const back: [number, number, number, string][] = [[182, -440, 72, '#dcd6f0'], [122, -442, 96, '#cfe6ea'], [62, -440, 60, '#f0e2cf'], [0, -442, 88, '#d2ddf2'], [-62, -440, 66, '#e9d3dc'], [-124, -440, 48, '#cfe0ea'], [-182, -440, 40, '#efe3cf'], [152, -500, 90, '#c9dcf0'], [92, -500, 66, '#ecd9cc'], [30, -500, 104, '#d8ecec'], [-30, -500, 58, '#e4dcf0'], [-92, -500, 50, '#dbe6f2'], [92, -556, 80, '#e6e0f2'], [30, -556, 62, '#d6e8f0'], [-30, -556, 72, '#f0e4d6']];
  back.forEach(([x, y, h, c], i) => t(x, y, (q) => { block(q, 26 + i % 3 * 3, 24 + i % 2 * 4, h, c, 51 + i * 3, i % 2 === 0); if (i % 4 === 1) { block(q, 16, 14, 14, '#f4f8fb', 90 + i, true, h); spire(q, h + 14, 12); } else roof(q, 26, 24, h, i % 4 === 3 ? 0 : 3); }));
  for (let x = -330; x < 330; x += 31) if (abs(x - 236) > 14) t(x, BAY.far - 7, (q) => palm(q, .7));
  for (let x = -330; x < 700; x += 34) if (abs(x - 236) > 14) t(x, BAY.near + 8, (q) => (floor(x / 34) & 1 ? P.lamp(q, 16) : P.tree(q, .62, 1)));
  // pont suspendu
  t(236, 0, (q) => {
    const a = BAY.near + 6, b = BAY.far - 6, red = M('#ff7a4d', { tex: (_x, _y, z) => mod(z, 14) < 1.4 ? S(ramp('#ff7a4d'), -1) : undefined }), mid = (a + b) / 2, sag = (y: number, p: number, w: number) => 15 + 37 * ((y - p) / w) ** 2;
    q.box(-7, b, 9, 7, a, 12, M('#f4f4f0', { tex: (x, y, _z, _nx, _ny, nz) => nz > .9 ? (abs(x) > 5.6 ? r.white : abs(x) < .5 && mod(y, 8) < 4 ? G.white : G.road) : ramp('#ff7a4d') }));
    for (const y of [a - 22, b + 22]) { for (const x of [-7.6, 6]) q.box(x, y - 1.6, 0, x + 1.8, y + 1.6, 54, red); q.box(-7.6, y - 1.4, 46, 7.8, y + 1.4, 49, red); q.box(-7.6, y - 1.4, 28, 7.8, y + 1.4, 30, red); }
    for (const x of [-7, 7]) for (let y = b + 22; y < a - 22; y += 3) { const w = (a - b) / 2 - 22; q.box(x - .5, y, sag(y, mid, w), x + .5, y + 3.2, sag(y, mid, w) + 1.6, red); if (floor(y) % 2) q.box(x - .25, y, 12, x + .25, y + .5, sag(y, mid, w), C.white); }
    q.lamp(0, a - 22, 40, 26, [255, 170, 110], .8); q.lamp(0, b + 22, 40, 26, [255, 170, 110], .8);
  });
  for (const [x, y, c] of [[-60, -300, '#ff6d57'], [20, -322, '#ffc93a'], [150, -292, '#0c9a70'], [320, -318, '#4b93e6'], [400, -290, '#ff9fb0']] as const) t(x, y, (q) => sailboat(q, c));
  t(80, -300, (q) => motorboat(q, '#ff8a4d')); t(196, -330, (q) => motorboat(q, '#1fb3a7')); t(286, -284, (q) => motorboat(q, '#4b93e6'));
}

/* ---------- le quartier, sous le boulevard ---------- */
const PARK = { x: 232, y: 566 }, FIELD = { x: 372, y: 612 };
export function quarter(x: number, y: number): number | undefined {
  if (y < 480) return undefined;
  const d = hypot((x - PARK.x) / 1.25, y - PARK.y), f = hypot((x - FIELD.x) / 1.35, y - FIELD.y);
  if (d < 46) return d > 43 ? S(sandy, -1) : d > 37 ? sandy : d < 17 ? (d > 15.4 ? r.white : hash(floor(x / 4), floor(y)) > .85 ? G.water2 : G.water) : abs(x - PARK.x) < 3 || abs(y - PARK.y) < 3 ? sandy : hash(floor(x / 2), floor(y / 2)) > .93 ? lawnL : lawn;
  if (f < 62) return paving(x, y);
  const across = mod(x + 10, 92), down = mod(y - 482, 72);
  if (down > 58) return abs(down - 65) < .5 && mod(x, 8) < 4 ? G.white : street;
  if (across < 13) return abs(across - 6.5) < .5 && mod(y, 8) < 4 ? G.white : street;
  return across < 16 || across > 89 || down < 3 || down > 55 ? G.side : lot(x, y, 0, 0, 0, 0) ? r.white : grass(x, y);
}
/** grande roue */
function wheel(m: Model): void {
  const R = 30, z = 36;
  for (const s of [-1, 1]) for (const y of [-4, 4]) m.slab([[s * 13, y, 0], [s * 15.4, y, 0], [1, y, z + 1], [-1, y, z + 1]], [0, .9, 0], C.white);
  for (let i = 0; i < 20; i++) { const a = i * PI / 10, b = a + PI / 10; for (const k of [R, R - 5]) m.slab([[cos(a) * k, -1, z + sin(a) * k], [cos(b) * k, -1, z + sin(b) * k], [cos(b) * (k + 1.4), -1, z + sin(b) * (k + 1.4)], [cos(a) * (k + 1.4), -1, z + sin(a) * (k + 1.4)]], [0, 2, 0], M(k === R ? '#0c9a70' : '#ffffff', { ns: 1, glow: k === R ? '#4fe0ae' : '#d9fff0' })); }
  for (let i = 0; i < 10; i++) { const a = i * PI / 5; m.slab([[cos(a + 1.57) * .5, 0, z + sin(a + 1.57) * .5], [cos(a) * R, 0, z + sin(a) * R], [cos(a - 1.57) * .5, 0, z + sin(a - 1.57) * .5]], [0, .8, 0], C.white); m.at(cos(a) * (R + 1), 1, z + sin(a) * (R + 1), (q) => { q.box(-2.6, -2, -5, 2.6, 2, 0, M(['#ff6d57', '#ffc93a', '#4b93e6', '#ff9fb0', '#8c5bb5'][i % 5]!, { glow: ['#ff8a70', '#ffd76a', '#7fb6ff', '#ffc0cc', '#c79bff'][i % 5]!, tex: (_x, _y, h, _nx, ny) => ny > .9 && h > -3.4 && h < -1.2 ? r.glassL : undefined })); }); }
  m.cyl('y', 0, z, 3, -3, 3.4, C.yellow); m.lamp(0, 10, 30, 60, [170, 255, 220], .8);
}
/** stade ovale : gradins clairs et pelouse rayée */
function stadium(m: Model): void {
  const ring = (R: number, z0: number, z1: number, c: Parameters<typeof m.ext>[4]) => m.ext('z', Array.from({ length: 24 }, (_, i): [number, number] => [cos(i * PI / 12) * R * 1.35, sin(i * PI / 12) * R]), z0, z1, c);
  ring(40, 0, 15, M('#f4f7f6', { tex: (x, y, z, _nx, _ny, nz) => { const d = hypot(x / 1.35, y); if (nz < .7) return z > 12 ? ramp('#0c9a70') : mod(atan2(y, x / 1.35) * 40, 6) < 1.4 ? r.white : z > 4 && z < 10 ? r.dglass : undefined; return d > 37 ? undefined : d > 25 ? (mod(d, 3) < 1 ? r.white : hash(floor(x / 1.5), floor(y / 1.5)) > .5 ? ramp('#ff9640') : ramp('#0c9a70')) : d > 23.6 ? r.white : abs(x) < .7 || abs(hypot(x, y) - 7) < .6 ? r.white : mod(x, 9) < 4.5 ? ramp('#6cc75f') : ramp('#5cb955'); } }));
  for (const [x, y] of [[-42, -30], [42, -30], [-42, 30], [42, 30]] as const) m.at(x, y, 0, (q) => { q.box(-.8, -.8, 0, .8, .8, 34, C.steel); q.box(-4, -1, 34, 4, 1, 39, C.dark); q.box(-3.4, 1, 34.6, 3.4, 1.6, 38.4, C.lampOn); q.lamp(-x * .5, -y * .5, 14, 46, [255, 250, 225], .9); });
}
export function district(m: Model): void {
  const t = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  t(PARK.x - 4, PARK.y - 34, wheel); t(FIELD.x, FIELD.y, stadium);
  for (let i = 0; i < 12; i++) { const a = i * PI / 6 + .26; if (sin(a) > -.7) t(PARK.x + cos(a) * 42, PARK.y + sin(a) * 34, (q) => P.tree(q, .8, i % 4)); }
  t(PARK.x, PARK.y, (q) => { for (const [R, z] of [[3.6, 5], [2.2, 10]] as const) q.ell(0, 0, z, R, R, 5, M('#d5f1fb', { o: 0, ns: 1, glow: '#a9d8ff' })); q.lamp(0, 0, 5, 34, [170, 215, 255], .8); });
  // immeubles, un par parcelle : bas près du boulevard
  const lots: [number, number, number, number, number, string, number][] = [
    [34, 512, 56, 34, 22, '#f6d9c4', 0], [124, 512, 58, 34, 26, '#dfeee6', 1], [128, 584, 54, 38, 30, '#f4e6cb', 0], [34, 584, 58, 40, 34, '#dbe6f4', 2], [-58, 512, 56, 36, 28, '#efe0f0', 0], [-60, 584, 50, 34, 36, '#f6e3d2', 1],
    [40, 656, 60, 40, 34, '#f0d6cc', 0], [128, 656, 56, 38, 42, '#d9ebe9', 1], [222, 660, 60, 40, 30, '#f3ead6', 0], [126, 728, 56, 38, 34, '#e5dff2', 2], [222, 730, 58, 38, 40, '#f6d9c4', 0], [314, 730, 60, 40, 30, '#dfeee6', 1], [312, 800, 56, 38, 34, '#dbe6f4', 0], [404, 730, 56, 38, 24, '#f4e6cb', 0], [222, 802, 56, 38, 30, '#f0e2cf', 2],
    [496, 512, 56, 34, 24, '#f0d6cc', 0], [494, 590, 54, 40, 30, '#dfeee6', 1], [494, 660, 54, 38, 26, '#f3ead6', 0], [586, 520, 50, 36, 26, '#dbe6f4', 0], [588, 592, 50, 36, 30, '#f6d9c4', 1],
  ];
  lots.forEach(([x, y, w, d, h, c, k], i) => t(x, y, (q) => {
    if (i % 3 === 1) { q.at(-w / 4, 0, 0, (a) => { block(a, w / 2, d, h, c, 120 + i); roof(a, w / 2, d, h, k); }); q.at(w / 4 + 1, 4, 0, (a) => { block(a, w / 2 - 2, d - 8, h * .62, '#f7f3ea', 140 + i); roof(a, w / 2 - 2, d - 8, h * .62, 0); }); }
    else { block(q, w, d, h, c, 120 + i, i % 4 === 0); roof(q, w, d, h, k); if (i % 5 === 0) q.at(w / 4, -d / 6, h, (a) => { block(a, w / 3, d / 2, 12, '#fbfaf4', 160 + i, true); roof(a, w / 3, d / 2, 12, 3); }); }
    q.lamp(0, d / 2 + 6, 6, 26);
  }));
  for (let x = -100; x < 660; x += 23) if (hash(x, 9) > .25) t(x, 489, (q) => P.tree(q, .66 + hash(x, 4) * .2, floor(hash(x, 7) * 4)));
  for (const y of [546, 618, 690]) for (let x = -60; x < 600; x += 46) if (hypot((x - FIELD.x) / 1.35, y - FIELD.y) > 60 && hypot((x - PARK.x) / 1.25, y - PARK.y) > 48) t(x, y - 4, (q) => P.lamp(q, 16));
}

/* ---------- le jardin des serres, à l'est ---------- */
const LAKE = { x: 640, y: 236, a: 62, b: 48 };
const TRAIL: [number, number][] = [[526, 330], [580, 316], [648, 318], [716, 270], [724, 200], [664, 158], [592, 160], [558, 220], [580, 316]];
const near = (x: number, y: number, pts: readonly (readonly [number, number])[]): number => { let best = 1e9; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1]!, [c, d] = pts[i]!, k = Math.min(1, max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); best = Math.min(best, hypot(x - a - k * (c - a), y - b - k * (d - b))); } return best; };
export { near };
export function gardens(x: number, y: number): number | undefined {
  if (x < 508 || y > 412 || y < 40) return undefined;
  if (x < 526) return x < 509.4 || x > 524.6 ? G.side : abs(x - 517) < .6 && mod(y, 9) < 5 ? G.white : G.road;
  const a = atan2(y - LAKE.y, x - LAKE.x), d = hypot((x - LAKE.x) / LAKE.a, (y - LAKE.y) / LAKE.b) - .06 * sin(a * 3 + 1) - .04 * sin(a * 5);
  if (d < 1) return d > .96 ? foam : d > .8 ? seas[0]! : hash(floor(x / 4), floor(y)) > .94 ? glint : seas[1]!;
  if (d < 1.08) return sandy;
  const w = near(x, y, TRAIL);
  return w < 4.4 ? (w > 3.4 ? S(sandy, -1) : sandy) : undefined;
}
/** arbre géant de métal : un tronc de lianes, une couronne qui s'illumine */
function giant(m: Model, h: number, R: number, c: string): void {
  const vine = M('#3f9d5e', { hl: 0, tex: (x, y, z) => { const k = hash(floor(atan2(y, x) * 4), floor(z / 3)); return k > .84 ? ramp('#ff9fb0') : k > .62 ? ramp('#63bf5f') : undefined; } });
  m.cyl('z', 0, 0, 3.4, 0, h * .8, vine); m.cyl('z', 0, 0, 4.6, 0, 3, C.white);
  for (let i = 0; i < 4; i++) { const k = i / 3, w = 4 + (R - 4) * k * k; m.cyl('z', 0, 0, w, h * .72 + i * h * .08, h * .72 + (i + .5) * h * .08, M('#f4f7f6', { glow: c, ns: 1, tex: (x, y, _z, _nx, _ny, nz) => nz > .9 && hypot(x, y) < w - 1.6 ? (mod(atan2(y, x) * 14 / PI, 2) < .5 ? undefined : ramp('#5cb85f')) : undefined })); }
  m.lamp(0, 0, h, R * 2.6, [255, 190, 235], .8);
}
/** serre : une demi-coque de verre nervurée sur un jardin */
function greenhouse(m: Model, a: number, b: number, h: number): void {
  const vein = (x: number, y: number) => mod(x + y * .2, 11) < 1.2;
  m.cyl('z', 0, 0, 1, 0, .1, C.white);
  m.ext('z', Array.from({ length: 20 }, (_, i): [number, number] => [cos(i * PI / 10) * a, sin(i * PI / 10) * b]), 0, 1.6, M('#f4f7f6', { tex: (x, y, _z, _nx, _ny, nz) => nz > .9 && hypot(x / a, y / b) < .94 ? (hash(floor(x / 2), floor(y / 2)) > .7 ? lawnL : lawn) : undefined }));
  for (const [x, y, v] of [[-a * .4, 0, 1], [a * .1, -b * .3, 3], [a * .5, b * .1, 0], [0, b * .4, 2]] as const) m.at(x, y, 1, (q) => (v === 0 ? palm(q, .7) : P.tree(q, .6, v)));
  m.dome(0, 0, 0, a, b, h, M('#bfeee6', { ns: 1, u: 1, o: 0, glow: '#8ff0cc', tex: (x, y, z) => vein(x, y) || z < 2 || mod(z, 13) < 1 ? r.white : undefined }), (x, y, z) => z > 0 && (x + y < 0 || vein(x, y) || z < 2 || mod(z, 13) < 1));
  m.lamp(0, 0, 10, a * 1.6, [170, 255, 215], .9);
}
export function park(m: Model): void {
  const t = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  t(600, 196, (q) => giant(q, 58, 17, '#ff8fd0')); t(566, 262, (q) => giant(q, 44, 14, '#8fd0ff')); t(690, 196, (q) => giant(q, 70, 20, '#c79bff')); t(706, 300, (q) => giant(q, 48, 15, '#ffd27a')); t(630, 330, (q) => giant(q, 40, 13, '#8ff0cc'));
  t(560, 110, (q) => greenhouse(q, 34, 26, 32)); t(664, 96, (q) => greenhouse(q, 46, 32, 40));
  const trees: [number, number, number][] = [[540, 300, 1], [544, 200, 0], [540, 160, 2], [606, 128, 3], [716, 120, 1], [740, 160, 0], [752, 220, 1], [748, 280, 3], [680, 350, 1], [600, 356, 0], [560, 360, 2], [540, 386, 1], [640, 376, 3], [720, 340, 0], [760, 330, 1], [600, 400, 1], [680, 398, 0], [740, 390, 2], [800, 260, 1], [800, 190, 3], [780, 120, 0], [720, 70, 2], [610, 60, 1], [560, 60, 0], [660, 300, 1], [574, 236, 3], [800, 330, 0], [790, 400, 1], [840, 380, 2], [850, 300, 0], [850, 220, 1], [830, 140, 1], [620, 20, 0], [680, 26, 1], [740, 20, 3], [790, 60, 1], [580, 16, 1], [830, 60, 0]];
  trees.forEach(([x, y, v], i) => t(x, y, (q) => (hash(i, 23) > .84 ? P.pine(q, 1.1) : P.tree(q, .8 + hash(i, 5) * .35, v))));
  for (const [x, y] of [[552, 322], [612, 317], [684, 296], [720, 236], [694, 178], [628, 159], [572, 188]] as const) t(x, y - 6, (q) => P.lamp(q, 14));
  t(646, 232, (q) => sailboat(q, '#ff6d57'));
}

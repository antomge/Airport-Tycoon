import { HUB } from '../src/scene/plans/hub.ts';
import { A, tone } from './decor.ts';
import { hash, M, Model, ramp, S, type Mat, type Tex } from './engine.ts';
import { C, mod, P, r } from './props.ts';

/** Architecture du grand hub : émeraude, blanc et cuivre ; le dôme-jardin, le viaduc du train et les passerelles de face. */
const { PI, abs, cos, sin, atan2, asin, hypot, floor, log, tan } = Math;
export const main = A('main', '#0c9a70'), jade = main.r, deep = tone('deep', '#0b5c52'), soft = tone('soft', '#a5e2c6'), softL = tone('floor', '#d6f2e5');
export const pane = tone('tint', '#b2ebd8', '#4fd3a2'), paneL = tone('tintL', '#dcf8ee', '#b4f7da'), seat = A('seat', '#ff9640');
export const copper = M('#df8a4c'), pearl = M('#f7faf8'), snow = pearl.r, gilt = ramp('#f0b45c', { glow: '#ffcf85' });
export const timber = ramp('#dda066'), timberD = ramp('#c5864e');
const bulb = M('#fff1c2', { glow: '#fff3c4', u: 1, ns: 1 });

/** point donné comme à l'écran : `u` de gauche à droite, `v` vers le bas (en pixels, au sol) */
export const at = (u: number, v: number): [number, number] => [v + u / 2, v - u / 2];
/** bloc de face : de u0 à u1 à l'écran, de v0 (au fond) à v1 (devant) */
export const face = (m: Model, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, mt: Mat): Model => m.ext('z', [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], z0, z1, mt);
/** texture d'une façade de face : (u, z) devant, et le dessus */
export const front = (f: (u: number, z: number) => number | undefined, top?: (u: number, v: number) => number | undefined): Tex => (x, y, z, nx, ny, nz) => nx + ny > 1.3 ? f(x - y, z) : nz > .9 ? top?.(x - y, (x + y) / 2) : undefined;

const water = ramp('#5cc3ee', { glow: '#3f9fe0' }), waterL = ramp('#8fdcf5', { glow: '#6cc0f0' }), foam = ramp('#ffffff', { glow: '#d9f4ff' });
export const WATER = { water, waterL, foam };

const fern = ['#3fa35d', '#5cbd60', '#8fd76f'].map((c) => ramp(c));
/** Le dôme : verre au fond, résille blanche devant. Une cascade tombe de l'oculus, les deux voies passent de part et d'autre. */
export function dome(m: Model): void {
  const { dome: { x: cx, y: cy, r: R, h: H }, rail } = HUB, top = H * .93, n = PI / 8;
  /** distance à la nervure la plus proche, en pixels */
  const rib = (x: number, y: number, z: number): number => {
    const a = atan2(y, x), e = asin(Math.min(1, z / H)), k = log(tan(PI / 4 + e / 2)) * .8, w = Math.max(1, hypot(x, y));
    return Math.min(...[a + k, a - k].map((q) => abs(mod(q + n / 2, n) - n / 2) * w * .8));
  };
  const lit = S(snow, 1), skin: Tex = (x, y, z) => {
    if (z < 2) return deep;
    if (z < 4 || z > top) return jade;
    if (rib(x, y, z) < .7) return lit;
    const shine = mod((x - y) * .5 + z * 1.1, 41);
    return shine < 5 || (shine > 8 && shine < 10) ? paneL : S(pane, 1);
  };
  const portal = (x: number, z: number) => abs(abs(x) - rail.gap) < 8.4 && z < 29;
  m.at(cx, cy, 0, (q) => {
    q.cyl('z', 0, 0, R + 3, 0, 1.4, M('#f7faf8', { tex: (x, y, _z, _nx, _ny, nz) => {
      if (nz < .9) return jade;
      const d = hypot(x, y), h = hash(floor(x / 1.8) + 7, floor(y / 1.8));
      if (d > R - .6) return snow;
      if (d < 16) return d > 14.4 ? snow : h > .8 ? waterL : water;
      if (d < 20.4) return mod(atan2(y, x) * 9, 2) < .3 ? timberD : timber;
      return h > .84 ? fern[2] : h < .14 ? fern[0] : fern[1];
    } }));
    // la cascade, et sa brume
    q.cyl('z', 0, 0, 5, 1.4, H * .97, M('#a8e6f8', { ns: 1, hl: 0, o: 0, glow: '#8fdcff', tex: (x, y, z, _nx, _ny, nz) => { if (nz > .9) return waterL; const k = floor((x - y) / 1.5), h = hash(k, floor((z + hash(k, 3) * 20) / 7)); return h > .55 ? foam : h < .16 ? water : undefined; } }));
    for (let i = 0; i < 10; i++) { const a = i * PI / 5; q.ell(cos(a) * 6.4, sin(a) * 6.4, 1.6, 3, 3, 2.2 + (i % 3) * .7, M('#ffffff', { o: 0, hl: 0, ns: 1, glow: '#d8f3ff' })); }
    // jungle : palmes, fougères et fleurs, loin des voies
    for (const [x, y, k] of [[30, 30, 0], [38, 12, 1], [8, 42, 2], [-8, 34, 1], [40, -14, 2], [34, -30, 0], [-34, -30, 1], [-42, -8, 0], [-38, 22, 2], [-10, -40, 0], [10, -34, 1], [-30, 36, 0]] as const) q.at(x, y, 1, (d) => (k === 0 ? P.tree(d, .62, 1) : P.bush(d, k)));
    for (const [x, y, c] of [[24, 42, 0], [44, 2, 1], [-2, 46, 2], [-44, 12, 1], [12, -44, 2], [44, -24, 0]] as const) q.at(x, y, 1, (d) => { d.ell(0, 0, 1.4, 3, 3, 2.4, C.leaf); d.ell(0, 0, 3, 2, 2, 1.8, [C.pink, C.yellow, C.coral][c]!); });
    q.lamp(0, 0, 16, 64, [165, 245, 225], .9);
  });
  m.at(cx, cy, 0, (q) => {
    q.dome(0, 0, 0, R, R, H, M('#b2ebd8', { ns: 1, u: 1, o: 0, tex: skin }), (x, y, z) => z >= 0 && z < H * .965 && !portal(x, z) && (x + y < 0 || z < 4 || z > top || rib(x, y, z) < .7));
    // encadrements des passages du train
    for (const s of [-1, 1]) for (const k of [-1, 1]) { const y = k * Math.sqrt(R * R - rail.gap * rail.gap) * .96, x = s * rail.gap; for (const o of [-9, 7.6]) q.box(x + o, y - 1, 0, x + o + 1.4, y + 1, 29, main); q.box(x - 9, y - 1.4, 28, x + 9, y + 1.4, 30.4, M('#0c9a70', { tex: (_x, _y, z) => z > 29.4 ? snow : jade })); }
    for (let i = 0; i < 20; i++) { const a = i * PI / 10, w = R * Math.sqrt(1 - .93 ** 2) + .6; q.ell(cos(a) * w, sin(a) * w, H * .965, .9, .9, .9, bulb); }
  });
}

/** Viaduc : deux tabliers fins sur piles, et le quai central à chaque bout */
export function viaduct(m: Model): void {
  const { rail, one } = HUB, z = rail.z;
  for (const s of [-1, 1]) {
    const x = rail.x + s * rail.gap;
    m.at(x, 0, 0, (q) => {
      q.box(-6.4, rail.t2, z - 4, 6.4, rail.t1, z, M('#f7faf8', { tex: (a, b, h, nx, _ny, nz) => nz > .9 ? (abs(abs(a) - 2.6) < .6 ? r.dark : abs(a) < 2 && mod(b, 4) < 1.4 ? S(r.steel, 1) : abs(a) > 5.4 ? jade : ramp('#dfe6e6')) : nx > .9 && h > z - 2.4 ? jade : undefined }));
      for (let y = rail.t2 + 14; y < one.y0 - 4; y += 24) if (abs(y - HUB.dome.y) > 20) { q.box(-2, y - 2, 0, 2, y + 2, z - 4, M('#e4eae8')); q.box(-4.6, y - 2.6, z - 6, 4.6, y + 2.6, z - 4, pearl); }
      for (const [y, d] of [[rail.t1, -1], [rail.t2, 1]] as const) { q.box(-4.4, y - .8, z, 4.4, y + .8, z + 5, M('#ffc93a', { tex: (a) => mod(a + 6, 4) < 2 ? r.ink : undefined })); void d; }
    });
  }
  // quais centraux et rampes
  const quay = M('#f7faf8', { tex: (x, y, h, nx, ny, nz) => nz > .9 ? (abs(abs(x) - 14.6) < .9 ? r.yellow : mod(x, 8) < .8 || mod(y, 8) < .8 ? softL : undefined) : h > z - 2 ? jade : (nx > .9 || ny > .9) && h > 3 && h < z - 3 && mod(nx > .9 ? y : x, 10) > 1.4 ? pane : undefined });
  m.at(rail.x, 0, 0, (q) => {
    q.box(-15.6, one.y0 - 12, 0, 15.6, rail.t1, z, quay); q.box(-15.6, rail.t2, 0, 15.6, 176, z, quay);
    const step = M('#59667f', { ns: 1, tex: (x, y, _z, nx, _ny, nz) => nx > .9 ? snow : nz > .3 ? (abs(x) < .8 || abs(x) > 7 ? r.steel : mod(y, 3) < 1 ? r.ink : undefined) : undefined });
    q.ext('x', [[rail.t1, 0], [rail.t1, z], [rail.foot1, 1], [rail.foot1, 0]], -8, 8, step); q.ext('x', [[rail.t2, 0], [rail.t2, z], [rail.foot2, 1], [rail.foot2, 0]], -8, 8, step);
    for (const s of [-1, 1]) for (const [a, b] of [[rail.t1, rail.foot1], [rail.t2, rail.foot2]] as const) q.ext('x', [[a, z], [a, z + 4], [b, 5], [b, 1]], s * 8.4 - .5, s * 8.4 + .5, M('#b2ebd8', { ns: 1, tex: (_x, y, h) => { const k = (y - b) / (a - b); return h > 1 + k * (z - 1) + 3 ? jade : pane; } }));
  });
}

/** Passerelle de face : du mur du terminal 2 (v = mid / 2) vers les portes d'un très gros-porteur. `s` : côté de l'avion à l'écran. */
export function jettyFace(m: Model, u: number, s: 1 | -1, from: number, arms: number[], reach: number): void {
  const side: Tex = (x, y, z, nx, ny, nz) => nz > .9 ? (mod(x + y, 20) < 1.8 ? jade : undefined) : z > 12.4 && z < 17.6 ? (mod(nx + ny > 1.3 ? x - y : x + y, 11) < 1.6 ? undefined : r.glass) : z < 11 ? jade : undefined;
  const skin = M('#f7faf8', { tex: side }), end = Math.min(...arms) - 5;
  face(m, u - 7, u + 7, end, from, 9.6, 19.6, skin);
  for (const v of arms) face(m, s > 0 ? u + 7 : u - reach, s > 0 ? u + reach : u - 7, v - 3.4, v + 3.4, 9.6, 19.4, skin);
  for (const v of [end + 5, from - 14]) { face(m, u - 2.4, u + 2.4, v - 1.6, v + 1.6, 0, 9.6, C.steel); face(m, u - 5, u + 5, v - 2.6, v + 2.6, 0, 1.6, C.dark); }
  const [x, y] = at(u, end + 10);
  m.lamp(x, y, 14, 30, [255, 224, 160], .8);
}

/** Tour de contrôle : une tige qui s'ouvre comme une fleur */
export function tower(m: Model, x: number, y: number): void {
  const oct = (R: number, n = 12) => Array.from({ length: n }, (_, i): [number, number] => [R * cos(PI / n + i * 2 * PI / n), R * sin(PI / n + i * 2 * PI / n)]);
  m.at(x, y, 0, (q) => {
    q.cyl('z', 0, 0, 13, 0, 10, M('#f7faf8', { tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? (hypot(a, b) > 11 ? jade : softL) : z > 3 && z < 8 && mod(atan2(b, a) * 13, 5) > 1.2 ? pane : z < 1.6 ? deep : undefined }));
    [[7.4, 10, 26], [6.2, 26, 44], [5.4, 44, 66], [6.2, 66, 74], [8, 74, 80]].forEach(([R, a, b]) => q.ext('z', oct(R!), a!, b!, M('#f7faf8', { tex: (p, t, z, _nx, _ny, nz) => nz > .9 ? undefined : mod(atan2(t, p) * 6 / PI + z * .11, 3) < .9 ? copper.r : undefined })));
    [[10, 80, 83], [13, 83, 86], [15.6, 86, 88.6]].forEach(([R, a, b], i) => q.cyl('z', 0, 0, R!, a!, b!, i & 1 ? main : pearl));
    q.cyl('z', 0, 0, 14, 88.6, 99, M('#a9def4', { glow: '#bfffe4', tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? undefined : z < 90 || mod(atan2(b, a) * 12 / PI, 2) < .24 ? r.white : z > 96 ? r.glassL : undefined }));
    q.cyl('z', 0, 0, 17, 99, 101.6, M('#f7faf8', { tex: (a, b, _z, _nx, _ny, nz) => nz < .9 ? jade : hypot(a, b) > 15.4 ? copper.r : mod(atan2(b, a) * 8 / PI, 2) < .5 ? softL : undefined }));
    q.ell(0, 0, 101.6, 8, 8, 5, main); q.box(-.6, -.6, 106, .6, .6, 124, M('#f8f6f1', { tex: (_a, _b, z) => mod(z, 6) < 3 ? r.coral : undefined })); q.ell(0, 0, 124.6, 1.6, 1.6, 1.6, C.red);
    q.lamp(0, 0, 94, 46, [150, 255, 220], .9); q.lamp(0, 0, 124, 14, [255, 90, 80], .9);
  });
}
/* ---------- lettres en relief ---------- */
const BIG: Record<string, string[]> = { T: ['######', '######', '..##..', '..##..', '..##..', '..##..', '..##..'], 1: ['.##', '###', '.##', '.##', '.##', '.##', '.##'], 2: ['.####.', '##..##', '....##', '...##.', '..##..', '.##...', '######'] };
/** texte en volume, centré, posé sur z = 0. `turn` : 0, face à +y ; 1, face à celui qui regarde. `k` : taille d'un point, en pixels d'écran */
export function title(m: Model, text: string, k: number, mt: Mat, turn: 0 | 1 = 0, deep = 2): void {
  const rows = [0, 1, 2, 3, 4, 5, 6].map((i) => [...text].map((c) => BIG[c]![i]!).join('..')), w = rows[0]!.length;
  rows.forEach((row, i) => { for (const { index, 0: { length } } of row.matchAll(/#+/g)) { const a = (index - w / 2) * k, b = a + length * k, z = (6 - i) * k; if (turn) face(m, a, b, -deep / 2, deep / 2, z, z + k, mt); else m.box(a, -deep / 2, z, b, deep / 2, z + k, mt); } });
}
/** guirlande d'ampoules */
export const beads = (m: Model, pts: [number, number, number][], R = 1): void => { for (const [x, y, z] of pts) m.ell(x, y, z, R, R, R, bulb); };
export const plantAt = (m: Model, x: number, y: number, z = 1): Model => m.at(x, y, z, P.plant);

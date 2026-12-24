/**
 * Moteur "3D vers pixels nets", repris de la preview validée.
 * Chaque objet est un assemblage de solides simples. Pour chaque pixel on lance un rayon, on choisit une teinte
 * dans une rampe de 5 tons, puis on ajoute ombres portées, liserés et lumières.
 * Ne tourne qu'à la fabrication des images (npm run art), jamais dans le jeu.
 */
const { abs, sqrt, min, max, floor, cbrt, sin, cos } = Math;

export type Rgb = [number, number, number];
type V3 = [number, number, number];
type V2 = [number, number];
type Box6 = [number, number, number, number, number, number];
/** texture : renvoie une rampe (voir S), ou rien pour garder la couleur de la matière */
export type Tex = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number | undefined;
export interface Mat { r: number; tex: Tex | undefined; o: number; ns: boolean; hl: number; u: boolean }
interface RampOpts { k?: number; glow?: string; sky?: string[]; slot?: string }
export interface MatOpts extends RampOpts { tex?: Tex; o?: number; ns?: number; hl?: number; u?: number }
interface Meta { m: Mat; id: number; ox: number; oy: number; oz: number; bb: Box6 }
type Shape =
  | { k: 0; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
  | { k: 1; a: number; b: number; c: number; r: number; h0: number; h1: number }
  | { k: 2; cx: number; cy: number; cz: number; rx: number; ry: number; rz: number }
  | { k: 3; pl: number[] }
  | { k: 4; cx: number; cy: number; cz: number; rx: number; ry: number; rz: number; keep: Keep }
  | { k: 5; a: number; b: number; c: number; r: number; h0: number; h1: number; keep: Keep };
/** coque sans épaisseur : ne garde que les points voulus. Par une ouverture, on voit l'intérieur de l'autre face. */
export type Keep = (x: number, y: number, z: number) => boolean;
type Solid = Shape & Meta;
export interface Cam { d: V3; o(sx: number, sy: number): V2; p(x: number, y: number, z: number): V2 }
interface RenderOpts { /** pixels à calculer ; les autres restent vides */ mask?: Uint8Array; /** rendu de la même scène avant l'ajout des derniers solides et des dernières lampes, et où s'y trouve notre coin : on ne calcule que ce qui change */ base?: { render: Render; x: number; y: number; solids: number; lights: number }; yaw?: number; pitch?: number; shadow?: boolean }
export interface Render {
  /** ce qu'il faut pour repartir de ce rendu */
  raw: { pi: Int32Array; nx: Float32Array; ny: Float32Array; nz: Float32Array; rp: Uint16Array; tn: Int8Array; lit: Int8Array; sh: Uint8Array; nc: Uint8Array }; w: number; h: number; cx: number; cy: number; z: Float32Array; code: Int32Array; sh: Uint8Array; L: Float32Array }
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;

/* ---------- couleurs (OKLab, ombres bleutées, lumières chaudes) ---------- */
const hex = (h: string): Rgb => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const s2l = (v: number) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
const l2s = (v: number) => { v = v <= .0031308 ? v * 12.92 : 1.055 * max(v, 0) ** (1 / 2.4) - .055; return clamp(v * 255, 0, 255); };
function toLab(h: string): V3 {
  const [r, g, b] = hex(h).map(s2l) as V3;
  const l = cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function toRgb([L, a, b]: V3): Rgb {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(l2s) as Rgb;
}
const DL = [-.27, -.15, -.062, 0, .05], DB = [.052, .036, .014, 0, -.016];
interface Ramp { cols: Rgb[]; glow: Rgb | null; sky: Rgb[] | null; slot: string }
const R: Ramp[] = [], memo: Record<string, number> = {};
export const rampCount = () => R.length;
/** rampes échangeables d'une famille : une décoration les remplace dans la table de couleurs */
export const slots = (kind: string) => R.flatMap(({ slot, glow }, r) => (slot.startsWith(kind) ? [{ r, name: slot.slice(kind.length), glow: !!glow }] : []));
/* ramp('#hex') -> identifiant. glow : couleur la nuit. sky : [jour, soir, nuit] fixes. a : opacité */
export function ramp(h: string, o: RampOpts = {}): number {
  const key = h + JSON.stringify(o);
  const known = memo[key];
  if (known !== undefined) return known;
  const c = toLab(h);
  const cols = DL.map((d, i) => toRgb([clamp(c[0] + d * (o.k || 1) * (.45 + .6 * c[0]), .05, 1), c[1] + DB[i]! * .18, c[2] - DB[i]!]));
  R.push({ cols, glow: o.glow ? hex(o.glow) : null, sky: o.sky ? o.sky.map(hex) : null, slot: o.slot ?? '' });
  return memo[key] = R.length - 1;
}
const AMB: Record<Ambience, { t: Rgb[]; glow: number; light: number }> = {
  day: { t: [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], glow: 0, light: 0 },
  dusk: { t: [[.68, .5, .74], [.78, .58, .82], [1, .74, .72], [1.1, .85, .68], [1.16, .95, .74]], glow: .75, light: .5 },
  night: { t: [[.27, .3, .56], [.31, .36, .66], [.37, .45, .78], [.42, .52, .88], [.5, .62, .98]], glow: 1, light: 1 }
};
export type Ambience = 'day' | 'dusk' | 'night';
export const ORDER: Ambience[] = ['day', 'dusk', 'night'];
/** couleurs de chaque rampe × 5 tons : résultat final, et part qui réagit à la lumière */
export function table(name: Ambience): { out: Float32Array; raw: Float32Array } {
  const A = AMB[name], k = ORDER.indexOf(name), out = new Float32Array(R.length * 15), raw = new Float32Array(R.length * 15);
  R.forEach((r, i) => r.cols.forEach((c, t) => {
    for (let q = 0; q < 3; q++) {
      let v = c[q]! * A.t[t]![q]!, w = c[q]!;
      if (r.sky) { v = r.sky[k]![q]!; w = 0; }
      else if (r.glow) { v = v * (1 - A.glow) + r.glow[q]! * (.74 + .08 * t) * A.glow; w *= 1 - A.glow; }
      out[(i * 5 + t) * 3 + q] = v; raw[(i * 5 + t) * 3 + q] = w * A.light;
    }
  }));
  return { out, raw };
}

/* ---------- caméras ---------- */
export const ISO: Cam = { d: [1, 1, 1], o: (sx, sy) => [sy + sx / 2, sy - sx / 2], p: (x, y, z) => [x - y, (x + y) / 2 - z] };

/* ---------- solides ---------- */
const MISS = -1e9;
let NX = 0, NY = 0, NZ = 0;
/** normale d'une coque, tournée vers celui qui la regarde */
function face(x: number, y: number, z: number, dx: number, dy: number, dz: number): void { const l = sqrt(x * x + y * y + z * z) * (x * dx + y * dy + z * dz < 0 ? -1 : 1); NX = x / l; NY = y / l; NZ = z / l; }
function hit(p: Shape, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  if (p.k === 0) {
    let hi = 1e9, lo = -1e9, n = 0, a, b;
    if (abs(dx) > 1e-9) { a = (p.x0 - ox) / dx; b = (p.x1 - ox) / dx; if (a > b) { if (a < hi) { hi = a; n = -1; } if (b > lo) lo = b; } else { if (b < hi) { hi = b; n = 1; } if (a > lo) lo = a; } } else if (ox < p.x0 || ox > p.x1) return MISS;
    if (abs(dy) > 1e-9) { a = (p.y0 - oy) / dy; b = (p.y1 - oy) / dy; if (a > b) { if (a < hi) { hi = a; n = -2; } if (b > lo) lo = b; } else { if (b < hi) { hi = b; n = 2; } if (a > lo) lo = a; } } else if (oy < p.y0 || oy > p.y1) return MISS;
    if (abs(dz) > 1e-9) { a = (p.z0 - oz) / dz; b = (p.z1 - oz) / dz; if (a > b) { if (a < hi) { hi = a; n = -3; } if (b > lo) lo = b; } else { if (b < hi) { hi = b; n = 3; } if (a > lo) lo = a; } } else if (oz < p.z0 || oz > p.z1) return MISS;
    if (lo >= hi) return MISS;
    NX = NY = NZ = 0;
    if (n === 1) NX = 1; else if (n === -1) NX = -1; else if (n === 2) NY = 1; else if (n === -2) NY = -1; else NZ = n > 0 ? 1 : -1;
    return hi;
  }
  if (p.k === 1) { /* cylindre, axe a */
    let oa, ob, oc, da, db, dc;
    if (p.a === 0) { oa = ox; ob = oy; oc = oz; da = dx; db = dy; dc = dz; } else if (p.a === 1) { oa = oy; ob = ox; oc = oz; da = dy; db = dx; dc = dz; } else { oa = oz; ob = ox; oc = oy; da = dz; db = dx; dc = dy; }
    const eb = ob - p.b, ec = oc - p.c, A = db * db + dc * dc;
    let hi = 1e9, lo = -1e9, cap = 0;
    if (A > 1e-12) { const B = eb * db + ec * dc, C = eb * eb + ec * ec - p.r * p.r, D = B * B - A * C; if (D <= 0) return MISS; const s = sqrt(D); hi = (-B + s) / A; lo = (-B - s) / A; } else if (eb * eb + ec * ec > p.r * p.r) return MISS;
    if (abs(da) > 1e-9) { let t1 = (p.h1 - oa) / da, t0 = (p.h0 - oa) / da, sg = 1; if (t0 > t1) { const q = t0; t0 = t1; t1 = q; sg = -1; } if (t1 < hi) { hi = t1; cap = sg; } if (t0 > lo) lo = t0; } else if (oa < p.h0 || oa > p.h1) return MISS;
    if (lo >= hi) return MISS;
    let na = 0, nb = 0, nc = 0;
    if (cap) na = cap; else { nb = (eb + hi * db) / p.r; nc = (ec + hi * dc) / p.r; }
    if (p.a === 0) { NX = na; NY = nb; NZ = nc; } else if (p.a === 1) { NY = na; NX = nb; NZ = nc; } else { NZ = na; NX = nb; NY = nc; }
    return hi;
  }
  if (p.k === 2) { /* ellipsoïde */
    const ax = (ox - p.cx) / p.rx, ay = (oy - p.cy) / p.ry, az = (oz - p.cz) / p.rz, bx = dx / p.rx, by = dy / p.ry, bz = dz / p.rz;
    const A = bx * bx + by * by + bz * bz, B = ax * bx + ay * by + az * bz, C = ax * ax + ay * ay + az * az - 1, D = B * B - A * C;
    if (D <= 0) return MISS;
    const t = (-B + sqrt(D)) / A;
    NX = (ax + t * bx) / p.rx; NY = (ay + t * by) / p.ry; NZ = (az + t * bz) / p.rz;
    const l = sqrt(NX * NX + NY * NY + NZ * NZ); NX /= l; NY /= l; NZ /= l;
    return t;
  }
  if (p.k === 4) {
    const ax = (ox - p.cx) / p.rx, ay = (oy - p.cy) / p.ry, az = (oz - p.cz) / p.rz, bx = dx / p.rx, by = dy / p.ry, bz = dz / p.rz;
    const A = bx * bx + by * by + bz * bz, B = ax * bx + ay * by + az * bz, D = B * B - A * (ax * ax + ay * ay + az * az - 1);
    if (D <= 0) return MISS;
    for (const t of [(-B + sqrt(D)) / A, (-B - sqrt(D)) / A]) {
      if (!p.keep(ox + t * dx, oy + t * dy, oz + t * dz)) continue;
      face((ax + t * bx) / p.rx, (ay + t * by) / p.ry, (az + t * bz) / p.rz, dx, dy, dz);
      return t;
    }
    return MISS;
  }
  if (p.k === 5) {
    const o = [ox, oy, oz], d = [dx, dy, dz], [i, j] = p.a === 0 ? [1, 2] as const : p.a === 1 ? [0, 2] as const : [0, 1] as const;
    const eb = o[i]! - p.b, ec = o[j]! - p.c, A = d[i]! ** 2 + d[j]! ** 2, B = eb * d[i]! + ec * d[j]!, D = B * B - A * (eb * eb + ec * ec - p.r * p.r);
    if (A < 1e-12 || D <= 0) return MISS;
    for (const t of [(-B + sqrt(D)) / A, (-B - sqrt(D)) / A]) {
      const h = o[p.a]! + t * d[p.a]!;
      if (h < p.h0 || h > p.h1 || !p.keep(ox + t * dx, oy + t * dy, oz + t * dz)) continue;
      const n = [0, 0, 0]; n[i] = eb + t * d[i]!; n[j] = ec + t * d[j]!;
      face(n[0]!, n[1]!, n[2]!, dx, dy, dz);
      return t;
    }
    return MISS;
  }
  /* convexe : liste de plans n.p <= d */
  let hi = 1e9, lo = -1e9, q = -1; const P = p.pl;
  for (let i = 0; i < P.length; i += 4) {
    const a = P[i]!, b = P[i + 1]!, c = P[i + 2]!, dn = a * dx + b * dy + c * dz, on = P[i + 3]! - (a * ox + b * oy + c * oz);
    if (abs(dn) < 1e-9) { if (on < 0) return MISS; } else { const t = on / dn; if (dn > 0) { if (t < hi) { hi = t; q = i; } } else if (t > lo) lo = t; }
  }
  if (lo >= hi) return MISS;
  NX = P[q]!; NY = P[q + 1]!; NZ = P[q + 2]!;
  return hi;
}

export type Axis = 'x' | 'y' | 'z';
/** axe, puis les deux autres */
const AXES: Record<Axis, [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2]> = { x: [0, 1, 2], y: [1, 0, 2], z: [2, 0, 1] };
type Light = [x: number, y: number, z: number, r: number, c: Rgb, s: number];
export class Model {
  p: Solid[] = [];
  lights: Light[] = [];
  id = 0; x = 0; y = 0; z = 0;
  at(x: number, y: number, z: number, f: (m: Model) => void) { const s: V3 = [this.x, this.y, this.z]; this.x += x; this.y += y; this.z += z; this.id++; f(this); [this.x, this.y, this.z] = s; return this; }
  /** recopie un solide d'un autre modèle, décalé (jamais tourné) */
  solid(p: Solid, x: number, y: number, z: number) {
    const X = x + this.x, Y = y + this.y, Z = z + this.z, b = p.bb, bb: Box6 = [b[0] + X, b[1] + Y, b[2] + Z, b[3] + X, b[4] + Y, b[5] + Z];
    let q: Shape;
    if (p.k === 0) q = { k: 0, x0: p.x0 + X, y0: p.y0 + Y, z0: p.z0 + Z, x1: p.x1 + X, y1: p.y1 + Y, z1: p.z1 + Z };
    else if (p.k === 1) { const o: V3 = [X, Y, Z], [i, j, k] = p.a === 0 ? [0, 1, 2] as const : p.a === 1 ? [1, 0, 2] as const : [2, 0, 1] as const; q = { k: 1, a: p.a, r: p.r, b: p.b + o[j], c: p.c + o[k], h0: p.h0 + o[i], h1: p.h1 + o[i] }; }
    else if (p.k === 2) q = { k: 2, cx: p.cx + X, cy: p.cy + Y, cz: p.cz + Z, rx: p.rx, ry: p.ry, rz: p.rz };
    else throw new Error('solide non pris en charge');
    this.p.push({ ...q, m: p.m, id: this.id, ox: p.ox + X, oy: p.oy + Y, oz: p.oz + Z, bb });
    return this;
  }
  private push(p: Shape, m: Mat, bb: Box6) { this.p.push({ ...p, m, id: this.id, ox: this.x, oy: this.y, oz: this.z, bb }); return this; }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: Mat) { const { x, y, z } = this; const q = { k: 0 as const, x0: x0 + x, y0: y0 + y, z0: z0 + z, x1: x1 + x, y1: y1 + y, z1: z1 + z }; return this.push(q, m, [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1]); }
  /* cylindre d'axe 'x'|'y'|'z' ; c1,c2 = centre sur les deux autres axes */
  cyl(ax: Axis, c1: number, c2: number, r: number, h0: number, h1: number, m: Mat) {
    const o: V3 = [this.x, this.y, this.z], [a, i, j] = AXES[ax];
    const q = { k: 1 as const, a, b: c1 + o[i], c: c2 + o[j], r, h0: h0 + o[a], h1: h1 + o[a] }, bb: Box6 = [0, 0, 0, 0, 0, 0];
    bb[a] = q.h0; bb[(a + 3) as 3] = q.h1; bb[i] = q.b - r; bb[(i + 3) as 3] = q.b + r; bb[j] = q.c - r; bb[(j + 3) as 3] = q.c + r;
    return this.push(q, m, bb);
  }
  ell(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, m: Mat) { cx += this.x; cy += this.y; cz += this.z; return this.push({ k: 2, cx, cy, cz, rx, ry, rz }, m, [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz]); }
  /* polygone convexe extrudé le long de l'axe ax ; pts dans le plan des deux autres axes */
  ext(ax: Axis, pts: V2[], h0: number, h1: number, m: Mat) {
    const o: V3 = [this.x, this.y, this.z], [a, i, j] = AXES[ax], pl: number[] = [];
    pts = pts.map((q): V2 => [q[0] + o[i], q[1] + o[j]]); h0 += o[a]; h1 += o[a];
    const gx = pts.reduce((s, q) => s + q[0], 0) / pts.length, gy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    pts.forEach((A, n) => { const B = pts[(n + 1) % pts.length]!; let nx = B[1] - A[1], ny = A[0] - B[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l; if ((gx - A[0]) * nx + (gy - A[1]) * ny > 0) { nx = -nx; ny = -ny; } const v: V3 = [0, 0, 0]; v[i] = nx; v[j] = ny; pl.push(...v, nx * A[0] + ny * A[1]); });
    const u: V3 = [0, 0, 0]; u[a] = 1; pl.push(...u, h1); u[a] = -1; pl.push(...u, -h0);
    const bb: Box6 = [0, 0, 0, 0, 0, 0], X = pts.map(q => q[0]), Y = pts.map(q => q[1]);
    bb[a] = h0; bb[(a + 3) as 3] = h1; bb[i] = min(...X); bb[(i + 3) as 3] = max(...X); bb[j] = min(...Y); bb[(j + 3) as 3] = max(...Y);
    return this.push({ k: 3, pl }, m, bb);
  }
  /** polygone convexe plan, d'orientation quelconque, épaissi le long de v */
  slab(pts: V3[], v: V3, m: Mat) {
    const o: V3 = [this.x, this.y, this.z], P = pts.map((q): V3 => [q[0] + o[0], q[1] + o[1], q[2] + o[2]]), all = P.flatMap((q): V3[] => [q, [q[0] + v[0], q[1] + v[1], q[2] + v[2]]]);
    const mid = [0, 1, 2].map((i) => all.reduce((s, q) => s + q[i]!, 0) / all.length) as V3, pl: number[] = [];
    const side = (n: V3, q: V3) => { const l = Math.hypot(...n), d = (n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) / l, c = (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2]) / l, s = c > d ? -l : l; pl.push(n[0] / s, n[1] / s, n[2] / s, c > d ? -d : d); };
    const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], to = (a: V3, b: V3): V3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    P.forEach((q, i) => side(cross(to(q, P[(i + 1) % P.length]!), v), q));
    const cap = cross(to(P[0]!, P[1]!), to(P[0]!, P[2]!));
    side(cap, P[0]!); side(cap, all[1]!);
    const lim = (f: (...n: number[]) => number) => [0, 1, 2].map((i) => f(...all.map((q) => q[i]!)));
    return this.push({ k: 3, pl }, m, [...lim(min), ...lim(max)] as Box6);
  }
  /** solide convexe donné par ses plans (n.p <= d), en coordonnées locales */
  planes(pl: number[], bb: Box6, m: Mat) { const { x, y, z } = this; return this.push({ k: 3, pl: pl.map((v, i) => (i % 4 === 3 ? v + pl[i - 3]! * x + pl[i - 2]! * y + pl[i - 1]! * z : v)) }, m, [bb[0] + x, bb[1] + y, bb[2] + z, bb[3] + x, bb[4] + y, bb[5] + z]); }
  private kept(keep: Keep): Keep { const { x, y, z } = this; return (a, b, c) => keep(a - x, b - y, c - z); }
  /** coque d'ellipsoïde ; `keep` reçoit les coordonnées locales, comme une texture */
  dome(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, m: Mat, keep: Keep) { cx += this.x; cy += this.y; cz += this.z; return this.push({ k: 4, cx, cy, cz, rx, ry, rz, keep: this.kept(keep) }, m, [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz]); }
  /** coque de cylindre, mêmes paramètres que cyl */
  tube(ax: Axis, c1: number, c2: number, r: number, h0: number, h1: number, m: Mat, keep: Keep) { this.cyl(ax, c1, c2, r, h0, h1, m); const p = this.p.pop()!; if (p.k === 1) this.p.push({ ...p, k: 5, keep: this.kept(keep) }); return this; }
  lamp(x: number, y: number, z: number, r: number, c?: Rgb, s?: number) { this.lights.push([x + this.x, y + this.y, z + this.z, r, c || [255, 190, 110], s || 1]); return this; }
}
/* matière : couleur + options {tex, o: liseré sombre, ns: n'émet pas d'ombre, glow, k} */
export const M = (h: string, o: MatOpts = {}): Mat => ({
  r: ramp(h, { ...(o.glow && { glow: o.glow }), ...(o.k && { k: o.k }), ...(o.sky && { sky: o.sky }), ...(o.slot && { slot: o.slot }) }),
  tex: o.tex, o: o.o ?? 1, ns: !!o.ns, hl: o.hl ?? 1, u: !!o.u,
});
export const S = (r: number, dt: number) => r | (dt + 8) << 12; /* code texture : rampe + décalage de ton */

const unit = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export const SUN = unit(-.46, .2, .87);
const LGT = unit(.06, .52, .85);

const NEAR: V2[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/* ---------- rendu ---------- */
export function render(model: Model, cam: Cam, w: number, h: number, cx: number, cy: number, o: RenderOpts = {}): Render {
  const P = model.p, { mask, base } = o, n = w * h, z = new Float32Array(n).fill(MISS), pi = new Int32Array(n).fill(-1);
  const nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n), first = base?.solids ?? 0, was = base?.render.raw;
  const there = (i: number) => (floor(i / w) + base!.y) * base!.render.w + i % w + base!.x;
  if (was) for (let i = 0; i < n; i++) if (!mask || mask[i]) { const j = there(i); z[i] = base!.render.z[j]!; pi[i] = was.pi[j]!; }
  const [DX, DY, DZ] = cam.d, yaw = o.yaw || 0, pit = o.pitch || 0, rot = yaw || pit;
  const cw = cos(yaw), sw = sin(yaw), cp = cos(pit), sp = sin(pit);
  /* local -> monde : tangage (autour de y) puis lacet */
  const fw = (x: number, y: number, q: number): V3 => { const x1 = x * cp - q * sp, z1 = x * sp + q * cp; return [x1 * cw - y * sw, x1 * sw + y * cw, z1]; };
  const bw = (x: number, y: number, q: number): V3 => { const x1 = x * cw + y * sw, y1 = -x * sw + y * cw; return [x1 * cp + q * sp, y1, -x1 * sp + q * cp]; };
  const ld: V3 = rot ? bw(DX, DY, DZ) : [DX, DY, DZ];
  P.forEach((p, k) => {
    if (k < first) return;
    const b = p.bb; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let c = 0; c < 8; c++) { let q: V3 = [b[c & 1 ? 3 : 0], b[c & 2 ? 4 : 1], b[c & 4 ? 5 : 2]]; if (rot) q = fw(...q); const [sx, sy] = cam.p(...q); a0 = min(a0, sx); a1 = max(a1, sx); b0 = min(b0, sy); b1 = max(b1, sy); }
    a0 = max(0, floor(a0 + cx) - 1); a1 = min(w - 1, floor(a1 + cx) + 1); b0 = max(0, floor(b0 + cy) - 1); b1 = min(h - 1, floor(b1 + cy) + 1);
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
      const i = y * w + x; if (mask && !mask[i]) continue; const g = cam.o(x + .5 - cx, y + .5 - cy); let t;
      if (rot) { const l = bw(g[0], g[1], 0); t = hit(p, l[0], l[1], l[2], ld[0], ld[1], ld[2]); } else t = hit(p, g[0], g[1], 0, DX, DY, DZ);
      if (t > z[i]!) { z[i] = t; pi[i] = k; nx[i] = NX; ny[i] = NY; nz[i] = NZ; }
    }
  });
  /* grille pour les ombres portées (projection au sol le long du soleil) */
  const CELL = 16, kx = SUN[0] / SUN[2], ky = SUN[1] / SUN[2], ls = rot ? bw(...SUN) : SUN;
  type Caster = { list: Solid[]; grid: Map<number, Solid[]> };
  const casters = (from: number): Caster => {
    const list = P.filter((p, k) => k >= from && !p.m.ns), grid = new Map<number, Solid[]>();
    if (!rot && o.shadow !== false) list.forEach(p => {
      const b = p.bb, xs = [b[0] - kx * b[2], b[0] - kx * b[5], b[3] - kx * b[2], b[3] - kx * b[5]], ys = [b[1] - ky * b[2], b[1] - ky * b[5], b[4] - ky * b[2], b[4] - ky * b[5]];
      for (let gx = floor(min(...xs) / CELL); gx <= floor(max(...xs) / CELL); gx++) for (let gy = floor(min(...ys) / CELL); gy <= floor(max(...ys) / CELL); gy++) { const key = gx * 4096 + gy; const cell = grid.get(key); if (cell) cell.push(p); else grid.set(key, [p]); }
    });
    return { list, grid };
  };
  const all = casters(0), added = was ? casters(first) : all;
  const shaded = (by: Caster, X: number, Y: number, Z: number, ax: number, ay: number, az: number): boolean => {
    const sx = X + ax * .06 + ls[0] * .06, sy = Y + ay * .06 + ls[1] * .06, sz = Z + az * .06 + ls[2] * .06;
    const list = rot ? by.list : by.grid.get(floor((sx - kx * sz) / CELL) * 4096 + floor((sy - ky * sz) / CELL));
    if (list) for (let q = 0; q < list.length; q++) if (hit(list[q]!, sx, sy, sz, ls[0], ls[1], ls[2]) > .05) return true;
    return false;
  };
  const dim = (T: number) => (T > 2 ? 1 : max(0, T - 1));
  const rp = new Uint16Array(n), tn = new Int8Array(n), lit = new Int8Array(n), sh = new Uint8Array(n), id = new Int32Array(n), nc = new Uint8Array(n), hl = new Uint8Array(n), ol = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const k = pi[i]!; if (k < 0) { id[i] = -1; continue; }
    const p = P[k]!, m = p.m, t = z[i]!, g = cam.o(i % w + .5 - cx, floor(i / w) + .5 - cy);
    let X = g[0] + t * DX, Y = g[1] + t * DY, Z = t * DZ;
    hl[i] = m.hl; ol[i] = m.o; id[i] = p.id;
    if (was && k < first) { // déjà là avant : tout est connu, il ne peut que passer à l'ombre
      const j = there(i);
      nx[i] = was.nx[j]!; ny[i] = was.ny[j]!; nz[i] = was.nz[j]!; rp[i] = was.rp[j]!; nc[i] = was.nc[j]!; lit[i] = was.lit[j]!; sh[i] = was.sh[j]!; tn[i] = was.tn[j]!;
      if (!sh[i] && !m.u && shaded(added, X, Y, Z, nx[i]!, ny[i]!, nz[i]!)) { sh[i] = 1; tn[i] = tn[i]! - lit[i]! + dim(lit[i]!); }
      continue;
    }
    const ax = nx[i]!, ay = ny[i]!, az = nz[i]!;
    if (rot) [X, Y, Z] = bw(X, Y, Z);
    const [wx, wy, wz] = rot ? fw(ax, ay, az) : [ax, ay, az];
    let r = m.r, dt = 0;
    if (m.tex) { const c = m.tex(X - p.ox, Y - p.oy, Z - p.oz, ax, ay, az); if (c !== undefined && c >= 0) { r = c & 4095; if (c >> 12) dt = (c >> 12) - 8; } }
    const s = wx * LGT[0] + wy * LGT[1] + wz * LGT[2];
    let T = s > .985 && p.k ? 4 : s > .74 ? 3 : s > .4 ? 2 : s > -.12 ? 1 : 0;
    if (m.u) T = 3;
    lit[i] = T;
    if (o.shadow !== false && !m.u && shaded(all, X, Y, Z, ax, ay, az)) { sh[i] = 1; T = dim(T); }
    rp[i] = r; tn[i] = T + dt;
    nc[i] = az > .9 ? 1 : abs(ay) > .9 ? 2 : abs(ax) > .9 ? 3 : 0;
  }
  /* liserés : bord clair sur les arêtes, contour teinté quand l'objet se détache */
  const T2 = Int8Array.from(tn);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (id[i]! < 0) continue;
    let far = 0;
    for (const [a, b] of NEAR) {
      const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) { continue; }
      const j = Y * w + X;
      if (id[j]! < 0) { if (!mask || mask[j]) far = 1; continue; }
      if (id[j] !== id[i] && z[i]! - z[j]! > 2.2) far = 1;
      if (hl[i] && nc[i] === 1 && nc[j]! > 1 && b >= 0 && id[j] === id[i] && abs(z[i]! - z[j]!) < 2 && !sh[i]) T2[i] = max(T2[i]!, min(4, tn[i]! + 1));
    }
    if (far && ol[i]) T2[i] = min(T2[i]!, max(0, tn[i]! - 2));
  }
  const code = new Int32Array(n);
  for (let i = 0; i < n; i++) code[i] = id[i]! < 0 ? -1 : rp[i]! * 5 + clamp(T2[i]!, 0, 4);
  /* éclairage nocturne, par paliers pour rester "pixel" */
  const L = new Float32Array(n * 3);
  if (was) for (let i = 0; i < n; i++) if (pi[i]! >= 0 && pi[i]! < first) { const j = there(i) * 3; for (let q = 0; q < 3; q++) L[i * 3 + q] = base!.render.L[j + q]!; }
  model.lights.forEach(([lx, ly, lz, r, c, s], light) => {
    const known = was && light < base!.lights ? first : 0; // déjà comptée sur les anciens solides
    const [px, py] = cam.p(lx, ly, lz), a0 = max(0, floor(px + cx - r * 1.5)), a1 = min(w - 1, floor(px + cx + r * 1.5)), b0 = max(0, floor(py + cy - r * 1.5)), b1 = min(h - 1, floor(py + cy + r * 1.5));
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
      const i = y * w + x; if (pi[i]! < known) continue; const t = z[i]!, g = cam.o(x + .5 - cx, y + .5 - cy);
      const d = Math.hypot(g[0] + t * DX - lx, g[1] + t * DY - ly, (t - lz) * .8) / r; if (d >= 1) continue;
      const v = floor((1 - d) ** 1.35 * 6 + .6) / 6 * s; for (let q = 0; q < 3; q++) L[i * 3 + q] = min(1.15, L[i * 3 + q]! + v * c[q]! / 255);
    }
  });
  return { w, h, cx, cy, z, code, sh, L, raw: { pi, nx, ny, nz, rp, tn, lit, sh, nc } };
}

export interface Sprite {
  /** x, y, z, code par pixel, relatifs au point d'ancrage */
  px: number[];
  /** x, y des pixels d'ombre au sol */
  shadow: number[];
}
export function sprite(model: Model, o: RenderOpts & { size: number }): Sprite {
  const s = o.size, r = render(model, ISO, s * 2, s * 2, s, s, o), px: number[] = [], shadow: number[] = [];
  for (let i = 0; i < r.code.length; i++) if (r.code[i]! >= 0) px.push(i % r.w - s, floor(i / r.w) - s, r.z[i]!, r.code[i]!);
  const yaw = o.yaw ?? 0, cw = cos(yaw), sw = sin(yaw), d: V3 = [SUN[0] * cw + SUN[1] * sw, -SUN[0] * sw + SUN[1] * cw, SUN[2]];
  for (let y = -s; y < s; y++) for (let x = -s; x < s; x++) {
    const g = ISO.o(x + .5, y + .5), X = g[0] * cw + g[1] * sw, Y = -g[0] * sw + g[1] * cw;
    if (model.p.some(p => hit(p, X, Y, 0, ...d) > .05)) shadow.push(x, y);
  }
  return { px, shadow };
}

export const rng = (s: number) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hash = (x: number, y: number) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };


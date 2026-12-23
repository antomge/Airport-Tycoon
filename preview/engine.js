/* Preview jetable : petit moteur "3D -> pixels nets".
   Chaque objet est un assemblage de solides simples. Pour chaque pixel on lance un rayon,
   on choisit une teinte dans une rampe de 5 tons, puis on ajoute ombres portées, liserés et lumières. */
(function (G) {
'use strict';
const { abs, sqrt, min, max, floor, round, cbrt, PI, sin, cos } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- couleurs (OKLab, ombres bleutées, lumières chaudes) ---------- */
const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const s2l = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
const l2s = v => { v = v <= .0031308 ? v * 12.92 : 1.055 * max(v, 0) ** (1 / 2.4) - .055; return clamp(v * 255, 0, 255); };
function toLab(h) {
  const [r, g, b] = hex(h).map(s2l);
  const l = cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function toRgb([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(l2s);
}
const DL = [-.27, -.15, -.062, 0, .05], DB = [.052, .036, .014, 0, -.016];
const R = [], memo = {};
/* ramp('#hex') -> identifiant. glow : couleur la nuit. sky : [jour, soir, nuit] fixes. a : opacité */
function ramp(h, o = {}) {
  const key = h + JSON.stringify(o);
  if (key in memo) return memo[key];
  const c = toLab(h);
  const cols = DL.map((d, i) => toRgb([clamp(c[0] + d * (o.k || 1) * (.45 + .6 * c[0]), .05, 1), c[1] + DB[i] * .18, c[2] - DB[i]]));
  R.push({ cols, glow: o.glow ? hex(o.glow) : null, sky: o.sky ? o.sky.map(hex) : null });
  return memo[key] = R.length - 1;
}
const AMB = {
  day: { t: [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], glow: 0, light: 0 },
  dusk: { t: [[.68, .5, .74], [.78, .58, .82], [1, .74, .72], [1.1, .85, .68], [1.16, .95, .74]], glow: .75, light: .5 },
  night: { t: [[.27, .3, .56], [.31, .36, .66], [.37, .45, .78], [.42, .52, .88], [.5, .62, .98]], glow: 1, light: 1 }
};
const ORDER = ['day', 'dusk', 'night'];
function table(name) {
  const A = AMB[name], k = ORDER.indexOf(name), out = new Float32Array(R.length * 15), raw = new Float32Array(R.length * 15);
  R.forEach((r, i) => r.cols.forEach((c, t) => {
    for (let q = 0; q < 3; q++) {
      let v = c[q] * A.t[t][q], w = c[q];
      if (r.sky) { v = r.sky[k][q]; w = 0; }
      else if (r.glow) { v = v * (1 - A.glow) + r.glow[q] * (.74 + .08 * t) * A.glow; w *= 1 - A.glow; }
      out[(i * 5 + t) * 3 + q] = v; raw[(i * 5 + t) * 3 + q] = w * A.light;
    }
  }));
  return { out, raw, n: R.length };
}

/* ---------- caméras ---------- */
const CAM = {
  iso: { d: [1, 1, 1], o: (sx, sy) => [sy + sx / 2, sy - sx / 2], p: (x, y, z) => [x - y, (x + y) / 2 - z], kz: 1 }
};
CAM.flat = (ky, kz) => ({ d: [0, kz / ky, 1], o: (sx, sy) => [sx, sy / ky], p: (x, y, z) => [x, y * ky - z * kz], kz });

/* ---------- solides ---------- */
const MISS = -1e9;
let NX = 0, NY = 0, NZ = 0;
function hit(p, ox, oy, oz, dx, dy, dz) {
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
  /* convexe : liste de plans n.p <= d */
  let hi = 1e9, lo = -1e9, q = -1; const P = p.pl;
  for (let i = 0; i < P.length; i += 4) {
    const dn = P[i] * dx + P[i + 1] * dy + P[i + 2] * dz, on = P[i + 3] - (P[i] * ox + P[i + 1] * oy + P[i + 2] * oz);
    if (abs(dn) < 1e-9) { if (on < 0) return MISS; } else { const t = on / dn; if (dn > 0) { if (t < hi) { hi = t; q = i; } } else if (t > lo) lo = t; }
  }
  if (lo >= hi) return MISS;
  NX = P[q]; NY = P[q + 1]; NZ = P[q + 2];
  return hi;
}

class Model {
  constructor() { this.p = []; this.lights = []; this.id = 0; this.x = this.y = this.z = 0; }
  at(x, y, z, f) { const s = [this.x, this.y, this.z]; this.x += x; this.y += y; this.z += z; this.id++; f(this); [this.x, this.y, this.z] = s; return this; }
  push(p, m, bb) { p.m = m; p.id = this.id; p.ox = this.x; p.oy = this.y; p.oz = this.z; p.bb = bb; this.p.push(p); return this; }
  box(x0, y0, z0, x1, y1, z1, m) { const { x, y, z } = this; const q = { k: 0, x0: x0 + x, y0: y0 + y, z0: z0 + z, x1: x1 + x, y1: y1 + y, z1: z1 + z }; return this.push(q, m, [q.x0, q.y0, q.z0, q.x1, q.y1, q.z1]); }
  /* cylindre d'axe 'x'|'y'|'z' ; c1,c2 = centre sur les deux autres axes */
  cyl(ax, c1, c2, r, h0, h1, m) {
    const o = [this.x, this.y, this.z], a = 'xyz'.indexOf(ax), [i, j] = a === 0 ? [1, 2] : a === 1 ? [0, 2] : [0, 1];
    const q = { k: 1, a, b: c1 + o[i], c: c2 + o[j], r, h0: h0 + o[a], h1: h1 + o[a] }, bb = [];
    bb[a] = q.h0; bb[a + 3] = q.h1; bb[i] = q.b - r; bb[i + 3] = q.b + r; bb[j] = q.c - r; bb[j + 3] = q.c + r;
    return this.push(q, m, bb);
  }
  ell(cx, cy, cz, rx, ry, rz, m) { cx += this.x; cy += this.y; cz += this.z; return this.push({ k: 2, cx, cy, cz, rx, ry, rz }, m, [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz]); }
  /* polygone convexe extrudé le long de l'axe ax ; pts dans le plan des deux autres axes */
  ext(ax, pts, h0, h1, m) {
    const o = [this.x, this.y, this.z], a = 'xyz'.indexOf(ax), [i, j] = a === 0 ? [1, 2] : a === 1 ? [0, 2] : [0, 1], pl = [];
    pts = pts.map(q => [q[0] + o[i], q[1] + o[j]]); h0 += o[a]; h1 += o[a];
    const gx = pts.reduce((s, q) => s + q[0], 0) / pts.length, gy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    pts.forEach((A, n) => { const B = pts[(n + 1) % pts.length]; let nx = B[1] - A[1], ny = A[0] - B[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l; if ((gx - A[0]) * nx + (gy - A[1]) * ny > 0) { nx = -nx; ny = -ny; } const v = [0, 0, 0]; v[i] = nx; v[j] = ny; pl.push(...v, nx * A[0] + ny * A[1]); });
    const u = [0, 0, 0]; u[a] = 1; pl.push(...u, h1); u[a] = -1; pl.push(...u, -h0);
    const bb = [], X = pts.map(q => q[0]), Y = pts.map(q => q[1]);
    bb[a] = h0; bb[a + 3] = h1; bb[i] = min(...X); bb[i + 3] = max(...X); bb[j] = min(...Y); bb[j + 3] = max(...Y);
    return this.push({ k: 3, pl }, m, bb);
  }
  lamp(x, y, z, r, c, s) { this.lights.push([x + this.x, y + this.y, z + this.z, r, c || [255, 190, 110], s || 1]); return this; }
}
/* matière : couleur + options {tex, o: liseré sombre, ns: n'émet pas d'ombre, glow, k} */
const M = (h, o = {}) => ({ r: ramp(h, { ...(o.glow && { glow: o.glow }), ...(o.k && { k: o.k }), ...(o.sky && { sky: o.sky }) }), tex: o.tex, o: o.o === undefined ? 1 : o.o, ns: o.ns, hl: o.hl === undefined ? 1 : o.hl, u: o.u });
const S = (r, dt) => r | (dt + 8) << 12; /* code texture : rampe + décalage de ton */

const SUN = (() => { const v = [-.46, .2, .87], l = Math.hypot(...v); return v.map(c => c / l); })();
const LGT = (() => { const v = [.06, .52, .85], l = Math.hypot(...v); return v.map(c => c / l); })();

/* ---------- rendu ---------- */
function render(model, cam, w, h, cx, cy, o = {}) {
  const P = model.p, n = w * h, z = new Float32Array(n).fill(MISS), pi = new Int32Array(n).fill(-1);
  const nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n);
  const [DX, DY, DZ] = cam.d, yaw = o.yaw || 0, pit = o.pitch || 0, rot = yaw || pit;
  const cw = cos(yaw), sw = sin(yaw), cp = cos(pit), sp = sin(pit);
  /* local -> monde : tangage (autour de y) puis lacet */
  const fw = (x, y, q) => { const x1 = x * cp - q * sp, z1 = x * sp + q * cp; return [x1 * cw - y * sw, x1 * sw + y * cw, z1]; };
  const bw = (x, y, q) => { const x1 = x * cw + y * sw, y1 = -x * sw + y * cw; return [x1 * cp + q * sp, y1, -x1 * sp + q * cp]; };
  const ld = rot ? bw(DX, DY, DZ) : [DX, DY, DZ];
  P.forEach((p, k) => {
    const b = p.bb; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let c = 0; c < 8; c++) { let q = [b[c & 1 ? 3 : 0], b[c & 2 ? 4 : 1], b[c & 4 ? 5 : 2]]; if (rot) q = fw(...q); const [sx, sy] = cam.p(...q); a0 = min(a0, sx); a1 = max(a1, sx); b0 = min(b0, sy); b1 = max(b1, sy); }
    a0 = max(0, floor(a0 + cx) - 1); a1 = min(w - 1, floor(a1 + cx) + 1); b0 = max(0, floor(b0 + cy) - 1); b1 = min(h - 1, floor(b1 + cy) + 1);
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
      const i = y * w + x, g = cam.o(x + .5 - cx, y + .5 - cy); let t;
      if (rot) { const l = bw(g[0], g[1], 0); t = hit(p, l[0], l[1], l[2], ld[0], ld[1], ld[2]); } else t = hit(p, g[0], g[1], 0, DX, DY, DZ);
      if (t > z[i]) { z[i] = t; pi[i] = k; nx[i] = NX; ny[i] = NY; nz[i] = NZ; }
    }
  });
  /* grille pour les ombres portées (projection au sol le long du soleil) */
  const cast = P.filter(p => !p.m.ns), CELL = 16, grid = new Map(), kx = SUN[0] / SUN[2], ky = SUN[1] / SUN[2];
  if (!rot && o.shadow !== false) cast.forEach(p => {
    const b = p.bb, xs = [b[0] - kx * b[2], b[0] - kx * b[5], b[3] - kx * b[2], b[3] - kx * b[5]], ys = [b[1] - ky * b[2], b[1] - ky * b[5], b[4] - ky * b[2], b[4] - ky * b[5]];
    for (let gx = floor(min(...xs) / CELL); gx <= floor(max(...xs) / CELL); gx++) for (let gy = floor(min(...ys) / CELL); gy <= floor(max(...ys) / CELL); gy++) { const key = gx * 4096 + gy; (grid.get(key) || grid.set(key, []).get(key)).push(p); }
  });
  const rp = new Uint16Array(n), tn = new Int8Array(n), sh = new Uint8Array(n), id = new Int32Array(n), nc = new Uint8Array(n), hl = new Uint8Array(n), ol = new Uint8Array(n);
  const ls = rot ? bw(...SUN) : SUN;
  for (let i = 0; i < n; i++) {
    const k = pi[i]; if (k < 0) { id[i] = -1; continue; }
    const p = P[k], m = p.m, t = z[i], g = cam.o(i % w + .5 - cx, floor(i / w) + .5 - cy);
    let X = g[0] + t * DX, Y = g[1] + t * DY, Z = t * DZ, ax = nx[i], ay = ny[i], az = nz[i];
    if (rot) [X, Y, Z] = bw(X, Y, Z);
    const [wx, wy, wz] = rot ? fw(ax, ay, az) : [ax, ay, az];
    let r = m.r, dt = 0;
    if (m.tex) { const c = m.tex(X - p.ox, Y - p.oy, Z - p.oz, ax, ay, az); if (c !== undefined && c >= 0) { r = c & 4095; if (c >> 12) dt = (c >> 12) - 8; } }
    const s = wx * LGT[0] + wy * LGT[1] + wz * LGT[2];
    let T = s > .985 && p.k ? 4 : s > .74 ? 3 : s > .4 ? 2 : s > -.12 ? 1 : 0;
    if (m.u) T = 3;
    if (o.shadow !== false && !m.u) {
      const sx = X + ax * .06 + ls[0] * .06, sy = Y + ay * .06 + ls[1] * .06, sz = Z + az * .06 + ls[2] * .06;
      let list = cast;
      if (!rot) list = grid.get(floor((sx - kx * sz) / CELL) * 4096 + floor((sy - ky * sz) / CELL)) || [];
      for (let q = 0; q < list.length; q++) if (hit(list[q], sx, sy, sz, ls[0], ls[1], ls[2]) > .05) { sh[i] = 1; T = T > 2 ? 1 : max(0, T - 1); break; }
    }
    rp[i] = r; tn[i] = T + dt; id[i] = p.id; hl[i] = m.hl; ol[i] = m.o;
    nc[i] = az > .9 ? 1 : abs(ay) > .9 ? 2 : abs(ax) > .9 ? 3 : 0;
  }
  /* liserés : bord clair sur les arêtes, contour teinté quand l'objet se détache */
  const T2 = Int8Array.from(tn);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (id[i] < 0) continue;
    let far = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) { continue; }
      const j = Y * w + X;
      if (id[j] < 0) { far = 1; continue; }
      if (id[j] !== id[i] && z[i] - z[j] > 2.2) far = 1;
      if (hl[i] && nc[i] === 1 && nc[j] > 1 && b >= 0 && id[j] === id[i] && abs(z[i] - z[j]) < 2 && !sh[i]) T2[i] = max(T2[i], min(4, tn[i] + 1));
    }
    if (far && ol[i]) T2[i] = min(T2[i], max(0, tn[i] - 2));
  }
  const code = new Int32Array(n);
  for (let i = 0; i < n; i++) code[i] = id[i] < 0 ? -1 : rp[i] * 5 + clamp(T2[i], 0, 4);
  /* éclairage nocturne, par paliers pour rester "pixel" */
  const L = new Float32Array(n * 3);
  if (model.lights.length) for (const [lx, ly, lz, r, c, s] of model.lights) {
    const [px, py] = cam.p(lx, ly, lz), a0 = max(0, floor(px + cx - r * 1.5)), a1 = min(w - 1, floor(px + cx + r * 1.5)), b0 = max(0, floor(py + cy - r * 1.5)), b1 = min(h - 1, floor(py + cy + r * 1.5));
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
      const i = y * w + x; if (pi[i] < 0) continue; const t = z[i], g = cam.o(x + .5 - cx, y + .5 - cy);
      const d = Math.hypot(g[0] + t * DX - lx, g[1] + t * DY - ly, (t - lz) * .8) / r; if (d >= 1) continue;
      const v = floor((1 - d) ** 1.35 * 6 + .6) / 6 * s; for (let q = 0; q < 3; q++) L[i * 3 + q] = min(1.15, L[i * 3 + q] + v * c[q] / 255);
    }
  }
  return { w, h, cx, cy, z, code, sh, L, cam };
}

/* sprite = liste compacte de pixels non vides, avec profondeur */
function sprite(model, cam, o = {}) {
  const s = o.size || 90, r = render(model, cam, s * 2, s * 2, s, s, { ...o, shadow: o.shadow === undefined ? true : o.shadow }), px = [];
  for (let i = 0; i < r.code.length; i++) if (r.code[i] >= 0) px.push(i % r.w - s, floor(i / r.w) - s, r.z[i], r.code[i]);
  const spr = { px: Float32Array.from(px), sh: null };
  if (o.ground !== false) { /* ombre au sol */
    const yaw = o.yaw || 0, cw = cos(yaw), sw = sin(yaw), out = [], d = [SUN[0] * cw + SUN[1] * sw, -SUN[0] * sw + SUN[1] * cw, SUN[2]];
    for (let y = -s; y < s; y++) for (let x = -s; x < s; x++) { const g = cam.o(x + .5, y + .5), X = g[0] * cw + g[1] * sw, Y = -g[0] * sw + g[1] * cw; for (const p of model.p) if (hit(p, X, Y, 0, ...d) > .05) { out.push(x, y); break; } }
    spr.sh = Int16Array.from(out);
  }
  return spr;
}

/* ---------- image finale ---------- */
class Stage {
  constructor(st) { this.st = st; this.n = st.w * st.h; this.rgb = new Uint8ClampedArray(this.n * 4); this.img = new Uint8ClampedArray(this.n * 4); this.z = new Float32Array(this.n); this.sd = new Uint8Array(this.n); }
  light(tab) {
    this.tab = tab; const { code, L } = this.st, { out, raw } = tab, o = this.rgb;
    for (let i = 0; i < this.n; i++) { const c = max(0, code[i]) * 3; o[i * 4] = out[c] + raw[c] * L[i * 3]; o[i * 4 + 1] = out[c + 1] + raw[c + 1] * L[i * 3 + 1]; o[i * 4 + 2] = out[c + 2] + raw[c + 2] * L[i * 3 + 2]; o[i * 4 + 3] = 255; }
  }
  begin() { this.img.set(this.rgb); this.z.set(this.st.z); this.sd.fill(0); }
  put(i, code, a) {
    const c = code * 3, { out, raw } = this.tab, L = this.st.L, g = this.img, j = i * 4;
    const r = out[c] + raw[c] * L[i * 3], q = out[c + 1] + raw[c + 1] * L[i * 3 + 1], b = out[c + 2] + raw[c + 2] * L[i * 3 + 2];
    if (a === undefined) { g[j] = r; g[j + 1] = q; g[j + 2] = b; } else { g[j] += (r - g[j]) * a; g[j + 1] += (q - g[j + 1]) * a; g[j + 2] += (b - g[j + 2]) * a; }
  }
  /* ombre d'un sprite posé (ou volant) au-dessus du sol de hauteur base */
  shadow(list, X, Y, Z, base = 0) {
    const { st } = this, [sx, sy] = st.cam.p(X - SUN[0] / SUN[2] * (Z - base), Y - SUN[1] / SUN[2] * (Z - base), base), ox = round(sx + st.cx), oy = round(sy + st.cy);
    for (let k = 0; k < list.length; k += 2) { const x = list[k] + ox, y = list[k + 1] + oy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue; const i = y * st.w + x; if (this.sd[i] || st.sh[i] || abs(st.z[i] - base) > 1.6) continue; this.sd[i] = 1; const c = st.code[i]; this.put(i, c - c % 5 + max(0, min(1, c % 5 - 1))); }
  }
  draw(spr, X, Y, Z, bias = 0) {
    const { st, z } = this, [sx, sy] = st.cam.p(X, Y, Z), ox = round(sx + st.cx), oy = round(sy + st.cy), p = spr.px;
    for (let k = 0; k < p.length; k += 4) { const x = p[k] + ox, y = p[k + 1] + oy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue; const i = y * st.w + x, d = p[k + 2] + Z + bias; if (d <= z[i]) continue; z[i] = d; this.put(i, p[k + 3]); }
  }
  /* pixels d'interface dans la scène (bulles, "+12") : toujours au-dessus */
  over(px, x0, y0, a) { const { st } = this; for (let k = 0; k < px.length; k += 3) { const x = px[k] + x0, y = px[k + 1] + y0; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue; const j = (y * st.w + x) * 4, c = px[k + 2]; const g = this.img; g[j] += ((c >> 16) - g[j]) * a; g[j + 1] += ((c >> 8 & 255) - g[j + 1]) * a; g[j + 2] += ((c & 255) - g[j + 2]) * a; } }
}

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

G.PX = { count: () => R.length, ramp, M, S, Model, CAM, render, sprite, Stage, table, rng, hash, clamp, SUN };
})(typeof window === 'undefined' ? globalThis : window);

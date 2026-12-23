/* Preview jetable : trois mises en scène du même aéroport régional. */
(function (G) {
'use strict';
const { M, S, ramp, Model, CAM, render, sprite, hash, rng } = G.PX;
const { C, r, P, SHOP, plane, PLANES, CAR, person, label, sign, shopWin, mod, foliage } = G.PROPS;
const { floor, abs, min, max, PI, round, hypot, atan2, sin } = Math;
const W = 180, H = 390;

/* ---------- textures de sol ---------- */
const g1 = ramp('#8fd273'), g2 = ramp('#84ca6c'), g3 = ramp('#a6dd7f'), fl = [ramp('#ffffff'), ramp('#ffe07a'), ramp('#ffb3bf')];
const grass = (x, y) => { const h = hash(floor(x), floor(y)), big = floor(mod(x, 48) / 24) ? g1 : g2; return h < .012 ? fl[floor(h * 250)] : h < .05 ? S(big, -1) : h > .965 ? g3 : big; };
const asph = ramp('#66738c'), asph2 = ramp('#5d6a83'), road = ramp('#58647c'), white = ramp('#fbfaf6'), yel = ramp('#ffcf4a'), conc = ramp('#ccd3dc'), conc2 = ramp('#c3cbd6'), side = ramp('#e6dfd2'), redl = ramp('#f2705f');
const slab = (x, y, s = 22) => mod(x, s) < 1 || mod(y, s) < 1 ? S(conc, -1) : (floor(x / s) + floor(y / s)) & 1 ? conc : conc2;
/* piste le long de x, v = distance à l'axe */
const runway = (x, v, half) => { const a = abs(v); if (a > half) return; if (a > half - 2 && a < half - 1) return white; if (a < .8 && mod(x, 24) < 14) return white; const h = hash(floor(x), floor(v)); return h < .03 ? asph : a > 3 && a < 8 && hash(floor(x / 26), 3) > .5 && mod(x, 26) < 18 && h < .7 ? S(asph2, -1) : asph2; };
const tileA = ramp('#f4ead8'), tileB = ramp('#ecdfc8'), tileT = ramp('#cfeae4'), tileT2 = ramp('#c1e2dc'), carp = ramp('#bcd3f2'), carp2 = ramp('#b0c9ec');
const tiles = (x, y, a = tileA, b = tileB, s = 7) => (floor(x / s) + floor(y / s)) & 1 ? a : b;

/* ---------- acteurs ---------- */
class Path { /* suite de points [x, y, z, pause] parcourue à vitesse constante */
  constructor(pts, v = 14) { this.s = []; let t = 0; pts.forEach((p, i) => { if (i) { const q = pts[i - 1], d = hypot(p[0] - q[0], p[1] - q[1], ((p[2] || 0) - (q[2] || 0)) * 1.2) / v; this.s.push({ t0: t, t1: t + d, a: q, b: p }); t += d; } if (p[3]) { this.s.push({ t0: t, t1: t + p[3], a: p, b: p, w: 1 }); t += p[3]; } }); this.T = t; }
  at(t) { for (const s of this.s) if (t < s.t1) { const k = (t - s.t0) / (s.t1 - s.t0 || 1); return { x: s.a[0] + (s.b[0] - s.a[0]) * k, y: s.a[1] + (s.b[1] - s.a[1]) * k, z: (s.a[2] || 0) + ((s.b[2] || 0) - (s.a[2] || 0)) * k, w: s.w, dx: s.b[0] - s.a[0], dy: s.b[1] - s.a[1] }; } return null; }
}
class Crowd { /* piétons qui empruntent un chemin à intervalle régulier */
  constructor(cast, path, every, o = {}) { Object.assign(this, { cast, path, every, o }); }
  draw(st, t) {
    const n = Math.ceil(this.path.T / this.every), cam = st.st.cam, k0 = floor(t / this.every);
    for (let i = 0; i <= n; i++) {
      const k = k0 - i, age = t - k * this.every, p = this.path.at(age); if (!p || (this.o.gate && !this.o.gate(k * this.every))) continue;
      const c = this.cast[mod(k * 7 + (this.o.s || 0), this.cast.length)], [sx, sy] = cam.p(p.dx, p.dy, 0), back = sy < -.01 && !p.w || (p.w && this.o.back), fr = p.w ? 0 : floor(age * 7) & 3;
      foot(st, p.x, p.y, p.z); st.draw((back ? c.back : c.front)[sx < 0 ? 1 : 0][fr], p.x, p.y, p.z, 1.2);
    }
  }
}
const FOOT = [-2, 0, -1, 0, 0, 0, 1, 0, 2, 0, 3, 0, -1, -1, 0, -1, 1, -1, 2, -1];
const foot = (st, x, y, z) => { const { st: s } = st, [a, b] = s.cam.p(x, y, z), ox = round(a + s.cx), oy = round(b + s.cy); for (let k = 0; k < FOOT.length; k += 2) { const X = FOOT[k] + ox, Y = FOOT[k + 1] + oy; if (X < 0 || Y < 0 || X >= s.w || Y >= s.h) continue; const i = Y * s.w + X, c = s.code[i]; if (st.sd[i] || abs(s.z[i] - z) > 1.5 || s.sh[i]) continue; st.sd[i] = 1; st.put(i, c - c % 5 + max(0, c % 5 - 1)); } };
class Pops { constructor() { this.l = []; } add(x, y, z, txt, t) { this.l.push({ x, y, z, t, px: label(txt) }); if (this.l.length > 12) this.l.shift(); } draw(st, t) { const s = st.st; this.l = this.l.filter(p => t - p.t < 1.5 && t >= p.t); for (const p of this.l) { const k = (t - p.t) / 1.5, [a, b] = s.cam.p(p.x, p.y, p.z); st.over(p.px, round(a + s.cx), round(b + s.cy - 16 * (1 - (1 - k) ** 3)), k > .7 ? (1 - k) / .3 : 1); } } }
const every = (t0, t1, p, o = 0) => floor((t1 - o) / p) > floor((t0 - o) / p);
const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);

/* sprites d'avion pré-rendus sous plusieurs caps, à la demande */
class Air {
  constructor(spec, cam, size) { this.spec = spec; this.cam = cam; this.size = size; this.m = {}; }
  get(yaw, pitch = 0, f = 0) { const N = 48, y = mod(round(yaw / (2 * PI) * N), N), p = round(pitch * 16), k = y + '|' + p + '|' + f; return this.m[k] || (this.m[k] = sprite(plane({ ...this.spec, prop: f * PI / 4 }), this.cam, { yaw: y * 2 * PI / N, pitch: p / 16, size: this.size, shadow: false })); }
  draw(st, x, y, z, yaw, pitch, t, spin, base = 0) { const s = this.get(yaw, pitch, spin ? floor(t * 24) & 1 : 0); st.shadow(s.sh, x, y, z, base); st.draw(s, x, y, z); }
}
/* cycle complet : approche, roulage, embarquement, repoussage, décollage */
function flight(t, k) { /* k : {ry: axe piste, sx, sy: stand, far, dir} -> position + cap + phase */
  const { ry, sx, sy, far = 260, rad = 16, x0 = sx } = k, turn = x0 - rad, D = k.D;
  if (t < 4) { const q = t / 4; return { x: turn - far * (1 - q) ** 1.35, y: ry, z: max(0, 88 * (1 - q * 1.45)), yaw: 0, pitch: q < .69 ? .12 : .12 * max(0, 1 - (q - .69) * 8), spin: 1, ph: 'land' }; }
  if (t < 5.6) { const a = ease((t - 4) / 1.6) * PI / 2; return { x: turn + rad * Math.sin(a), y: ry + rad * (1 - Math.cos(a)), z: 0, yaw: a, pitch: 0, spin: 1, ph: 'taxi' }; }
  if (t < 7.4) { const q = ease((t - 5.6) / 1.8); return { x: x0, y: ry + rad + (sy - ry - rad) * q, z: 0, yaw: PI / 2, pitch: 0, spin: 1, ph: 'taxi' }; }
  if (t < D) return { x: x0, y: sy, z: 0, yaw: PI / 2, pitch: 0, spin: 0, ph: 'park' };
  if (t < D + 2.4) { const q = ease((t - D) / 2.4); return { x: x0, y: sy + (ry + rad - sy) * q, z: 0, yaw: PI / 2, pitch: 0, spin: 1, ph: 'push' }; }
  if (t < D + 4.2) { const a = PI / 2 * (1 - ease((t - D - 2.4) / 1.8)); return { x: turn + rad * Math.sin(a), y: ry + rad * (1 - Math.cos(a)), z: 0, yaw: a, pitch: 0, spin: 1, ph: 'push' }; }
  const q = (t - D - 4.2) / 4.2; if (q > 1) return null;
  const run = q * q * 340; return { x: turn + run, y: ry, z: max(0, run - 95) * .42, yaw: 0, pitch: run > 80 ? .2 : 0, spin: 1, ph: 'off' };
}

/* =====================================================================
   A. MAQUETTE : vue isométrique, toit ouvert
   ===================================================================== */
function sceneA() {
  const cam = CAM.iso, m = new Model(), RY = -94, SX = 0, x0 = -40, x1 = 60, y1 = 54;
  m.box(-420, -420, -6, 420, 420, 0, M('#8fd273', {
    ns: 1, o: 0, hl: 0, tex: (x, y) => {
      const q = runway(x, y - RY, 19); if (q !== undefined) return q; if (abs(y - RY) < 21.5) return S(conc, -1);
      const tw = x > SX - 11 && x < SX + 11; if (tw && y > RY && y < -64) return abs(x - SX) < .8 ? yel : asph;
      if (y > -64 && y < 0 && x > -104 && x < 84) { if (y < -62 || x < -102 || x > 82) return S(conc, -1); if (abs(x - SX) < .8 && y < -16) return yel; if (abs(y + 15) < .8 && abs(x - SX) < 7) return yel; if ((abs(abs(x - SX) - 31) < .7 && y > -58) && mod(y, 6) < 4) return redl; return slab(x, y); }
      if (y > 54 && y < 66 && x > -200) return mod(x, 9) < 1 || mod(y - 54, 6) < 1 ? S(side, -1) : side;
      if (y > 66 && y < 96) { if (x > 14 && x < 30) return mod(y, 6) < 3 ? white : road; if (abs(y - 81) < .8 && mod(x, 14) < 8) return white; return abs(y - 67) < .7 || abs(y - 95) < .7 ? S(conc, 0) : road; }
      if (y > 96 && y < 108) return mod(x, 9) < 1 ? S(side, -1) : side;
      if (x > 66 && x < 122 && y > 4 && y < 50) return x < 68 || y < 6 || y > 48 ? S(conc, -1) : mod(x - 68, 14) < 1 && (y < 22 || y > 32) ? white : asph;
      return grass(x, y);
    }
  }));
  /* sol et murs du terminal (toit retiré) */
  m.at(0, 0, 0, () => m.box(x0, 0, 0, x1, y1, 1, M('#f4ead8', { ns: 1, tex: (x, y, z, nx, ny) => { if (nx > .9 || ny > .9) return S(conc, -1); if (x < -8 && y < 44) return tiles(x, y, tileT, tileT2); if (x > 30 && y < 46) return mod(x + y * 0, 5) < 1 ? S(C.wood.r, -1) : C.wood.r; if (y < 19 && x > -4) return tiles(x, y, carp, carp2); return tiles(x, y); } })));
  const win = (a, b, z0, z1) => (x, y, z, nx, ny) => { const u = ny > .9 ? x : y; if (u < a || u > b || z < z0 || z > z1) return z < 4 ? S(r.coral, 0) : undefined; return mod(u - a, 11) < 1.4 ? undefined : mod(u + z, 17) < 3 ? r.glassL : r.glass; };
  m.at(0, 0, 0, () => { /* mur du fond avec porte d'embarquement */
    const wm = M('#f8f6f1', { tex: (x, y, z, nx, ny) => nx > .9 ? undefined : win(x0 + 3, x1 - 2, 6, 20)(x, y, z, nx, ny) });
    m.box(x0, 0, 0, 7, 3, 25, wm); m.box(21, 0, 0, x1, 3, 25, wm); m.box(7, 0, 17, 21, 3, 25, C.coral); m.box(x0 - 1, -1, 25, x1 + 1, 4, 27, C.coral);
    m.box(x0, 3, 0, x0 + 3, y1, 25, M('#f8f6f1', { tex: (x, y, z, nx, ny) => nx > .9 && ny < .5 ? win(8, 50, 7, 19)(x, y, z, 0, 0) : undefined })); m.box(x0 - 1, 4, 25, x0 + 4, y1 + 1, 27, C.coral);
  });
  m.at(0, 0, 0, () => { const lo = M('#f8f6f1', { tex: (x, y, z) => z > 2 && z < 6 ? r.glassL : undefined }); m.box(x0 + 3, y1 - 2, 0, 12, y1, 7, lo); m.box(30, y1 - 2, 0, x1, y1, 7, lo); m.box(x1 - 2, 3, 0, x1, y1 - 2, 7, lo); m.box(12, y1 - 3, 0, 14, y1 + 1, 20, C.coral); m.box(28, y1 - 3, 0, 30, y1 + 1, 20, C.coral); m.box(12, y1 - 3, 20, 30, y1 + 1, 24, M('#ff6d57', { tex: (x, y, z, nx, ny) => ny > .9 && z > 21 && z < 23 && x > 15 && x < 27 && mod(x, 3) < 2 ? r.white : undefined })); });
  m.at(9, 2.2, 18, () => m.box(0, 0, 0, 10, 1.4, 6, M('#ffc93a', { glow: '#ffd76a', tex: (x, y, z, nx, ny) => { if (ny < .9) return; const g = ['.##..#.', '#..#.##', '####..#', '#..#..#'][floor(5 - z)]; return g && g[floor(x - 1.5)] === '#' ? r.ink : undefined; } })));
  /* mobilier */
  m.at(-4, 23, 1, q => P.desk(q, 13)); m.at(-10, 4, 14, q => P.board(q, 14, 9));
  m.at(15.5, 24, 1, P.arch); m.at(-1, 6, 1, q => P.seats(q, 1)); m.at(24, 5, 1, q => P.vending(q)); m.at(22, 16, 1, P.plant);
  m.at(-35, 8, 1, q => P.carousel(q, 22, 28)); m.at(-34, 46, 1, P.plant);
  m.at(37, 4, 1, q => { q.box(0, 0, 0, 20, 2, 21, C.cream); q.box(5, 2, 9, 16, 3, 19, sign('#35435f', '#ffd89a', 'cup', 5, 9, 11, 10)); q.box(0, 6, 0, 20, 11, 8, M('#e0a468', { tex: (x, y, z, nx, ny) => ny > .9 && z < 7 && mod(x, 4) < 1 ? S(C.wood.r, -1) : undefined })); q.box(-.6, 5.4, 8, 20.6, 11.6, 9.2, C.white); q.box(1, 6.5, 9.2, 6, 9.5, 14, C.steel); q.box(14, 7, 9.2, 18, 10, 12, C.coral); q.ext('x', [[2, 24], [12, 19], [12, 20.6], [2, 26]], -1, 21, G.PROPS.stripes('#ff6d57', '#f8f6f1', 3.7)); q.lamp(10, 12, 12, 34); });
  for (const [x, y, c] of [[38, 26, C.white], [50, 24, C.white], [44, 38, C.white]]) m.at(x, y, 1, q => P.table(q, c)); for (const [x, y, c] of [[38, 32, C.coral], [44, 24, C.teal], [50, 38, C.yellow], [55, 28, C.coral]]) m.at(x, y, 1, q => P.stool(q, c));
  m.at(55, 46, 1, P.plant); m.lamp(5, 30, 18, 42); m.lamp(-24, 26, 18, 40); m.lamp(14, 10, 16, 30); m.lamp(20, 58, 16, 30);
  /* tour de contrôle */
  m.at(-62, 0, 0, q => { const oc = (R, a = PI / 8) => Array.from({ length: 8 }, (_, i) => [R * Math.cos(a + i * PI / 4), R * Math.sin(a + i * PI / 4)]); q.box(-11, -10, 0, 11, 10, 12, M('#f8f6f1', { tex: (x, y, z, nx, ny) => ny > .9 || nx > .9 ? (z > 4 && z < 9 && mod(ny > .9 ? x : y, 7) > 2 ? r.glass : z < 2 ? r.coral : undefined) : undefined })); q.ext('z', oc(6.5), 12, 54, M('#f8f6f1', { tex: (x, y, z, nx, ny, nz) => nz < .9 && ((z > 40 && z < 45) || (z > 48 && z < 50)) ? r.coral : undefined })); q.ext('z', oc(10), 54, 57, C.steel); q.ext('z', oc(9), 57, 66, M('#a9def4', { glow: '#bfe6ff', tex: (x, y, z) => z < 58.4 ? r.white : mod(atan2(y, x) * 8 / PI + .5, 2) < .28 ? r.white : z > 63 ? r.glassL : undefined })); q.ext('z', oc(10.5), 66, 68.4, C.coral); q.box(-.5, -.5, 68, .5, .5, 78, C.dark); q.cyl('z', 4, 0, 2, 68, 71, C.steel); q.lamp(0, 0, 60, 30, [150, 200, 255], .8); });
  /* hangar, arbres, manche à air, voitures */
  m.at(-86, -150, 0, q => { q.cyl('x', 0, 4, 24, -22, 22, M('#22a99e', { tex: (x, y, z, nx) => nx > .9 ? (abs(y) < 16 && z < 19 ? (mod(y, 8) < 1 ? S(r.steel, -1) : r.steel) : r.white) : mod(x, 6) < 1 ? S(C.teal.r, -1) : undefined })); });
  const T = [[-14, -128], [4, -134, 1], [20, -126, 0], [40, -130, 2], [58, -124, 1], [-40, -170, 1], [-20, -155], [2, -160, 2], [30, -152, 1], [55, -150], [78, -135], [-120, -122, 1], [-150, -56], [-132, -30, 2], [-116, 6, 0], [-84, 22, 1], [-72, 36], [-92, 44, 2], [-60, 46, 3], [-110, 20, 0], [92, 62, 3], [70, 58, 0], [130, 28, 1], [104, 60, 1], [128, 8], [98, -8, 2], [116, -14, 0], [104, -28, 1], [128, -40, 2], [20, 120], [44, 118, 1], [-20, 122, 2], [64, 114, 3]];
  T.forEach(([x, y, v = 0], i) => m.at(x, y, 0, q => P.tree(q, .8 + hash(i, 5) * .35, v))); [[-52, 20], [-52, 30, 1], [-54, 48], [66, 60, 1], [80, 61], [96, -20, 1], [44, 60, 0], [52, 60, 1], [-10, 60], [-20, 60, 1]].forEach(([x, y, v = 0]) => m.at(x, y, 0, q => P.bush(q, v)));
  m.at(-30, -68, 0, q => { q.box(-.6, -.6, 0, .6, .6, 17, C.dark); q.cyl('x', 0, 16, 2.4, .6, 4.6, C.coral); q.cyl('x', 0, 16, 2, 4.6, 8, C.white); q.cyl('x', 0, 16, 1.6, 8, 11, C.coral); });
  for (let i = -13; i < 12; i++) for (const s of [-1, 1]) m.at(i * 18, RY + s * 20.5, 0, q => { q.box(-.7, -.7, 0, .7, .7, 1.6, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  [[34, 62], [-30, 62], [-34, 98], [60, 100], [70, -58], [-100, -58]].forEach(([x, y]) => m.at(x, y, 0, q => P.lamp(q)));
  [[75, 14, '#4b93e6'], [89, 13, '#f8f6f1'], [103, 14, '#ffc93a'], [75, 41, '#1fb3a7'], [103, 40, '#ff6d57'], [89, 41, '#8c5bb5']].forEach(([x, y, c]) => { const k = CAR.car(c); m.at(x, y, 0, q => k.p.forEach(p => {})); });
  const st = render(m, cam, W, H, 88, 180);
  const cast = Array.from({ length: 10 }, (_, i) => person(i + 1, 1)), crew = person(3, 1, { cap: '#ffc93a', top: '#ff8a4d', bag: false, vest: 1 }), staff = [person(21, 1, { bag: false, top: '#1fb3a7' }), person(24, 1, { bag: false, top: '#35435f', cap: '#35435f' }), person(27, 1, { bag: false, top: '#f8f6f1' })];
  const turbo = new Air(PLANES.turbo, cam, 64), ces = new Air(PLANES.cessna, cam, 44), k = { ry: RY, sx: SX, sy: -43, D: 24 }, LOOP = 36;
  const parked = [[75, 14, '#4b93e6'], [89, 13, '#f8f6f1'], [103, 14, '#ffc93a'], [75, 41, '#1fb3a7'], [103, 40, '#ff6d57']].map(([x, y, c], i) => [sprite(CAR.car(c), cam, { yaw: i > 2 ? -PI / 2 : PI / 2, size: 24 }), x, y]);
  const tug = [0, PI / 2, PI, -PI / 2].map(a => sprite(CAR.tug(), cam, { yaw: a, size: 20 })), carts = [0, 1].map(i => [0, PI / 2, PI, -PI / 2].map(a => sprite(CAR.cart(i), cam, { yaw: a, size: 20 }))), bus = sprite(CAR.bus(), cam, { yaw: 0, size: 40 }), cars = ['#ff6d57', '#f8f6f1', '#4b93e6'].map((c, i) => sprite(CAR.car(c), cam, { yaw: i & 1 ? PI : 0, size: 24 }));
  const bags = ['#ff6d57', '#4b93e6', '#ffc93a', '#8c5bb5', '#ad7446', '#1fb3a7'].map(c => { const b = new Model(); P.suitcase(b, M(c)); return sprite(b, cam, { size: 12 }); });
  const fuel = sprite(CAR.fuel(), cam, { yaw: 0, size: 34 });
  const plAt = t => flight(mod(t, LOOP), k), isPark = t => { const q = mod(t, LOOP); return q > 8 && q < 21; };
  const crowds = [
    new Crowd(cast, new Path([[40, 60], [21, 60], [21, 48, 1], [6, 36, 1, 1.7], [21, 32, 1], [21, 14, 1], [14, 9, 1]], 13), 2.6, { back: 1 }),
    new Crowd(cast, new Path([[14, 9, 1], [14, -5], [16, -14], [13, -26], [7, -30, 4]], 13), 1.5, { gate: t => { const q = mod(t, LOOP); return q > 13 && q < 20; }, s: 3 }),
    new Crowd(cast, new Path([[7, -30, 4], [16, -24], [18, -12], [16, -4], [10, 3, 1], [3, 12, 1], [-9, 20, 1, 1.6], [-8, 42, 1], [18, 48, 1], [18, 62], [-60, 62]], 13), 1.3, { gate: t => { const q = mod(t, LOOP); return q > 8 && q < 13; }, s: 6 }),
    new Crowd(cast, new Path([[-90, 101], [130, 101]], 11), 5.5, { s: 2 }), new Crowd(cast, new Path([[100, 60], [40, 60], [28, 50, 1], [44, 32, 1, 3], [30, 46, 1], [22, 60], [22, 101], [90, 101]], 12), 6.3, { s: 5 })
  ];
  const loop = new Path([[-31, 11], [-15, 11], [-15, 33], [-31, 33], [-31, 11]], 8), train = new Path([[-44, -10], [-20, -10], [-20, -52, 0, 2.5], [-20, -10], [-44, -10, 0, 3]], 20), pops = new Pops();
  /* route de service : navette bagages en boucle rectangulaire */
  const svc = new Path([[-56, -12], [-36, -12], [-36, -54], [-56, -54], [-56, -12]], 17);
  let last = 0;
  return {
    st, draw(s, t) {
      parked.forEach(([q, x, y]) => { s.shadow(q.sh, x, y, 0); s.draw(q, x, y, 0); });
      ces.draw(s, -84, -36, 0, .5, 0, t, 0);
      const p = plAt(t); if (p) turbo.draw(s, p.x, p.y, p.z, p.yaw, p.pitch, t, p.spin);
      if (isPark(t)) { s.shadow(fuel.sh, 44, -44, 0); s.draw(fuel, 44, -44, 0); s.draw(crew.front[0][0], 27, -34, 0, 1); }
      crowds.forEach(c => c.draw(s, t));
      s.draw(staff[0].front[0][0], 2, 21, 1, .5); s.draw(staff[1].front[0][0], 31, 29, 1, .5); s.draw(staff[2].front[0][0], 47, 8.5, 1, .5); cast.slice(0, 3).forEach((c, i) => s.draw(c.sit, [38, 50, 55][i], [32.5, 38.5, 28.5][i], 3.5, 1));
      for (let i = 0; i < 6; i++) { const b = loop.at(mod(t + i * loop.T / 6, loop.T)); if (b) s.draw(bags[i], b.x, b.y, 5, .3); }
      const tr = [tug, ...carts]; tr.forEach((q, i) => { const b = svc.at(mod(t - i * .82, svc.T)); if (!b) return; const d = abs(b.dx) > abs(b.dy) ? (b.dx > 0 ? 0 : 2) : b.dy > 0 ? 1 : 3; s.shadow(q[d].sh, b.x, b.y, 0); s.draw(q[d], b.x, b.y, 0); });
      const bx = mod(t, 17), X = bx < 5 ? -230 + 190 * ease(bx / 5) * 1.16 : bx < 11 ? -9.6 : -9.6 + 260 * ((bx - 11) / 6) ** 2; s.shadow(bus.sh, X, 74, 0); s.draw(bus, X, 74, 0);
      for (let i = 0; i < 3; i++) { const v = mod(t * 34 + i * 170, 520) - 250, x = i & 1 ? -v : v, y = 88; if (!(i & 1)) continue; s.shadow(cars[i].sh, x, y, 0); s.draw(cars[i], x, y, 0); }
      if (every(last, t, 2.6, 1.7)) pops.add(4, 28, 16, '+12$', t); if (every(last, t, 6.3, 5.4)) pops.add(47, 12, 26, '+35$', t); if (every(last, t, 7.1, 2)) pops.add(29, 8, 22, '+5$', t); if (every(last, t, LOOP, 7.6)) pops.add(SX, -40, 26, '+480$', t);
      pops.draw(s, t); last = t;
    }
  };
}

/* =====================================================================
   B. MAISON DE POUPÉE : coupe de face, étages empilés
   ===================================================================== */
function sceneB() {
  const cam = CAM.flat(.3, 1), m = new Model(), D = 24, F = 37, sky = (a, b, c) => ramp(a, { sky: [a, b, c] });
  const bands = [['#7cc8f2', '#6a6fb5', '#141b42'], ['#8dd1f5', '#8a7cc0', '#19224e'], ['#a0daf7', '#b98cc0', '#1f2b5c'], ['#b5e4f9', '#e79fae', '#27366b'], ['#cbedfb', '#f8b99a', '#30427a'], ['#def5fc', '#ffd79c', '#3b508a']].map(a => sky(...a));
  const cl = [sky('#ffffff', '#ffe3cf', '#33457c'), sky('#e3f3fc', '#f3b9b9', '#293a6e')], hill = [sky('#a8dcc9', '#a98bb4', '#22325f'), sky('#86cdaa', '#8a749f', '#1c2b52'), sky('#c5e6ee', '#c79bbd', '#2a3b6c')], star = [['#7cc8f2', '#6a6fb5'], ['#8dd1f5', '#8a7cc0'], ['#a0daf7', '#b98cc0'], ['#b5e4f9', '#e79fae'], ['#cbedfb', '#f8b99a'], ['#def5fc', '#ffd79c']].map(a => sky(...a, '#dfe9ff'));
  const puffs = [[20, 136, 12], [34, 139, 15], [50, 136, 9], [136, 112, 12], [151, 116, 17], [168, 112, 11], [78, 158, 8], [89, 160, 12], [102, 158, 7]];
  m.box(-20, -400, -300, 220, -390, 500, M('#8dd1f5', { ns: 1, o: 0, hl: 0, u: 1, tex: (x, y, z) => { const q = z + 99; const h1 = 20 + 9 * sin(x * .045) + 4 * sin(x * .13 + 1), h2 = 11 + 6 * sin(x * .06 + 2) + 3 * sin(x * .17); if (q < h2) return hill[1]; if (q < h1) return hill[0]; const bl = x > 96 && x < 172 && q < 18 + floor(hash(floor(x / 9), 4) * 26); if (bl) return hill[2]; for (const [a, b, c] of puffs) { if (q > b - 4 && (x - a) ** 2 + ((q - b) * 1.35) ** 2 < c * c) return q < b - 1 ? cl[1] : cl[0]; } const n = max(0, min(5, 5 - floor((q - 20) / 30))); return q > 60 && hash(floor(x), floor(q)) > .994 ? star[n] : bands[n]; } }));
  /* sol extérieur, sous-sol */
  m.box(-20, -60, -4, 220, 40, 0, M('#ccd3dc', { ns: 1, o: 0, tex: (x, y, z, nx, ny, nz) => { if (nz < .9) return S(conc, 0); if (y < -30) return grass(x, y); return slab(x, y, 18); } }));
  const earth = ramp('#a9745a'), earth2 = ramp('#8f5f50'), stone = ramp('#c08c6c');
  const dirt = M('#a9745a', { ns: 1, o: 0, tex: (x, y, z, nx, ny) => { const h = hash(floor(x / 3), floor(z / 2)), l = floor((-z + 3 * sin(x * .08)) / 15) & 1; return h > .965 ? stone : h < .05 ? S(l ? earth : earth2, -1) : l ? earth : earth2; } }); m.box(-20, -10, -300, 220, 38, -44, dirt); m.box(-20, -10, -44, 5, 38, -4, dirt); m.box(175, -10, -44, 220, 38, -4, dirt);
  const room = (x0, x1, z, h, wall, floorM, tx) => m.at(0, 0, 0, () => { m.box(x0, 0, z, x1, 2, z + h, M(wall, { ns: 1, o: 0, tex: tx })); m.box(x0, 0, z - 2, x1, D, z, floorM); });
  const bl = 6, br = 118, slabM = M('#f8f6f1', { tex: (x, y, z, nx, ny, nz) => nz > .9 ? tiles(x, y * 1, tileA, tileB, 8) : ny > .9 ? undefined : undefined }), woodF = M('#e0a468', { tex: (x, y, z, nx, ny, nz) => nz > .9 ? (mod(x, 7) < 1 ? S(C.wood.r, -1) : C.wood.r) : r.white }), carpF = M('#bcd3f2', { tex: (x, y, z, nx, ny, nz) => nz > .9 ? carp : r.white });
  const bay = (z0, a = 10, b = 26, st = 22) => (x, y, z) => { const v = z - z0; if (v < 3) return S(r.white, -1); if (v > a && v < b) { const u = mod(x - bl, st); if (u > 4 && u < st - 3) return abs(u - st / 2) < .7 || abs(v - (a + b) / 2) < .5 ? r.white : mod(u + v, 13) < 2.4 ? r.glassL : r.glass; } };
  room(bl, br, 0, F - 2, '#ffe2bd', slabM, bay(0, 14, 27, 28)); room(bl, br, F, F - 2, '#cfe6f7', carpF, bay(F, 9, 28, 22)); room(bl, br, 2 * F, F - 2, '#f9c7b2', woodF, bay(2 * F, 12, 27, 28));
  /* murs, toit, tour */
  m.at(0, 0, 0, () => { for (const x of [bl - 3, br]) for (let k = 0; k < 3; k++) if (!(x === br && k < 2)) m.box(x, 0, k * F - (k ? 2 : 0), x + 3, D, k * F + F - 2, C.white); m.box(br, 0, 26, br + 3, D, F, C.white); m.box(br, 0, F + 26, br + 3, D, 2 * F, C.white); m.box(bl - 5, -2, 3 * F - 2, br + 5, D + 1, 3 * F + 2, C.coral); });
  m.at(0, 0, 3 * F + 2, () => { m.box(12, 4, 0, 46, 5, 11, sign('#ffc93a', '#35435f', 'plane', 12, 0, 12, 11)); m.box(24, 4.4, 0, 46, 5.2, 11, M('#ffc93a', { glow: '#ffd76a', tex: (x, y, z, nx, ny) => { const g = ['.#..###.##.', '#.#..#..#.#', '###..#..##.', '#.#..#..#.#', '#.#.###.#.#'][floor(8 - z)]; return ny > .9 && g && g[floor((x - 26) / 1.6)] === '#' ? r.ink : undefined; } })); for (const x of [56, 66]) m.box(x, 6, 0, x + 7, 14, 5, C.steel); });
  m.at(98, 12, 3 * F + 2, q => { q.box(-6, -5, 0, 6, 5, 26, M('#f8f6f1', { tex: (x, y, z) => z > 16 && z < 20 ? r.coral : undefined })); q.box(-10, -8, 26, 10, 8, 28, C.steel); q.box(-9, -7, 28, 9, 7, 38, M('#a9def4', { glow: '#bfe6ff', tex: (x, y, z) => mod(x + 9, 6) < 1 ? r.white : z > 34 ? r.glassL : undefined })); q.box(-11, -9, 38, 11, 9, 41, C.coral); q.box(-.6, 0, 41, .6, 1, 52, C.dark); q.box(4, 0, 41, 7, 2, 45, C.steel); q.lamp(0, 7, 33, 26, [150, 200, 255], .8); });
  /* RDC : enregistrement, distributeur, bagages */
  m.at(12, 5, 0, q => P.vending(q)); m.at(30, 10, 0, q => P.desk(q, 13)); m.at(54, 10, 0, q => P.desk(q, 13)); m.at(34, 2, 20, q => P.board(q, 30, 11)); m.at(80, 4, 0, q => q.box(0, 0, 0, 28, 14, 4, M('#cfd7e2', { tex: (x, y, z, nx, ny, nz) => nz > .9 && y > 2 && y < 12 ? ramp('#454f66') : undefined }))); m.at(87, 2, 13, q => q.box(0, 0, 0, 14, 1.6, 12, sign('#ffc93a', '#35435f', 'bag', 0, 0, 14, 12)));
  /* 1er : salle d'embarquement */
  m.at(12, 6, F, q => P.seats(q, 4)); m.at(42, 6, F, q => P.seats(q, 3, C.coral)); m.at(66, 4, F, P.plant); m.at(76, 4, F, P.arch); m.at(74, 2, F + 22, q => q.box(0, 0, 0, 17, 1.6, 9, M('#ffc93a', { glow: '#ffd76a', tex: (x, y, z, nx, ny) => { const g = ['.##..#.', '#..#.##', '####..#', '#..#..#', '#..#.###'][floor(7 - z)]; return ny > .9 && g && g[floor(x - 5)] === '#' ? r.ink : undefined; } })));
  /* 2e : café-restaurant */
  m.at(10, 3, 2 * F, q => { q.box(0, 0, 0, 34, 1, 9, C.woodD); q.box(0, 5, 0, 34, 10, 9, M('#1fb3a7', { tex: (x, y, z, nx, ny) => ny > .9 && z < 8 && mod(x, 5) < 1 ? S(C.teal.r, -1) : undefined })); q.box(-1, 4, 9, 35, 11, 10.4, C.white); q.box(3, 5, 10.4, 10, 8, 17, C.steel); q.box(25, 6, 10.4, 30, 9, 14, C.coral); q.box(12, 0, 15, 24, 1.2, 26, sign('#35435f', '#ffd89a', 'cup', 12, 15, 12, 11)); q.box(-2, 6, 29, 36, 12, 32, G.PROPS.stripes('#ff6d57', '#f8f6f1', 3.8)); });
  for (const x of [58, 80, 102]) { m.at(x, 12, 2 * F, q => P.table(q)); m.at(x - 7, 13, 2 * F, q => P.stool(q)); m.at(x + 7, 13, 2 * F, q => P.stool(q, C.teal)); m.at(x, 8, 2 * F + 25, q => { q.box(-.4, 0, 3, .4, .8, 10, C.dark); q.box(-3, -2, 0, 3, 3, 3, C.lampOn); q.lamp(0, 6, -6, 22, [255, 196, 120], 1); }); }
  m.at(69, 4, 2 * F, P.plant); m.at(112, 4, 2 * F, P.plant);
  for (const x of [24, 60, 96]) { m.lamp(x, 12, 24, 32, [255, 214, 150], .9); m.lamp(x, 12, F + 24, 32, [255, 224, 175], .9); }
  /* sous-sol : tri des bagages */
  m.at(0, 0, 0, () => { m.box(8, 8, -42, 172, 10, -8, M('#8b98b2', { ns: 1, o: 0, tex: (x, y, z) => z < -36 ? S(C.dark.r, 0) : mod(x, 20) < 1.4 ? S(ramp('#8b98b2'), -1) : z > -12 && mod(x, 10) < 5 ? r.yellow : undefined })); m.box(8, 8, -44, 172, 38, -42, C.dark); m.box(5, 8, -44, 8, 38, -4, C.steel); m.box(172, 8, -44, 175, 38, -4, C.steel); });
  m.at(0, 14, -34, q => { q.box(14, 0, 0, 150, 9, 3, M('#5a6784', { tex: (x, y, z, nx, ny, nz) => nz > .9 ? undefined : S(r.yellow, 0) })); for (let x = 20; x < 150; x += 22) q.box(x, 2, -8, x + 2, 7, 0, C.steel); q.box(60, -1, 0, 82, 10, 16, M('#1fb3a7', { tex: (x, y, z, nx, ny) => ny > .9 && z > 11 && z < 13.5 && mod(x, 4) < 2 ? ramp('#7dffa0', { glow: '#7dffa0' }) : undefined })); q.lamp(40, 8, 14, 40, [180, 215, 255], .9); q.lamp(120, 8, 14, 44, [180, 215, 255], .9); });
  /* passerelle et arbres */
  m.at(br + 3, 4, F, q => { q.ext('y', [[0, -2], [22, -13], [22, -11], [0, 0]], 0, 12, C.steel); q.ext('y', [[0, 0], [22, -11], [22, 7], [0, 18]], 0, 1.5, M('#a9def4', { glow: '#ffd68c', tex: (x) => mod(x, 7) < 1 ? r.white : undefined })); q.ext('y', [[0, 18], [23, 6.5], [23, 9.5], [0, 21]], 0, 13, C.white); q.box(9, 4, -F, 12, 7, -6, C.steel); q.lamp(10, 8, 8, 24); });
  m.at(2, -20, 0, q => P.tree(q, 1.1, 1)); m.at(158, -34, 0, q => P.tree(q, .8, 0)); m.at(172, -38, 0, q => P.tree(q, .9, 1));
  const st = render(m, cam, W, H, 0, 216);
  const cast = Array.from({ length: 10 }, (_, i) => person(i + 1, 1)), st1 = person(21, 1, { bag: false, top: '#1fb3a7' }), st2 = person(24, 1, { bag: false, top: '#35435f' }), st3 = person(27, 1, { bag: false, top: '#f8f6f1' }), crew = person(3, 1, { cap: '#ffc93a', top: '#ff8a4d', bag: false, vest: 1 });
  const jet = new Air({ ...PLANES.jet, L: 150, R: 14, g: 7, span: 70, er: 6, eng: [16], chord: 26, ws: 2 }, cam, 130), far = new Air({ ...PLANES.turbo, L: 34, R: 3.2, span: 30, g: 2, chord: 7, eng: [7] }, cam, 40), LOOP = 30;
  const bags = ['#ff6d57', '#4b93e6', '#ffc93a', '#8c5bb5', '#ad7446', '#1fb3a7'].map(c => { const b = new Model(); P.suitcase(b, M(c)); return sprite(b, cam, { size: 12 }); }), tug = sprite(CAR.tug(), cam, { yaw: PI, size: 20 }), cart = [0, 1].map(i => sprite(CAR.cart(i), cam, { yaw: PI, size: 20 }));
  const dock = t => mod(t, LOOP) > 5 && mod(t, LOOP) < 21, pops = new Pops();
  const crowds = [
    new Crowd(cast, new Path([[-14, 20], [36, 20, 0, 1.8], [72, 20], [72, 15]], 13), 3, { back: 1 }), new Crowd(cast, new Path([[-14, 20], [60, 21, 0, 1.8], [72, 20], [72, 15]], 13), 4.4, { back: 1, s: 4 }),
    new Crowd(cast, new Path([[70, 15, F], [70, 18, F, 1], [82, 16, F], [121, 10, F], [142, 10, F - 10]], 13), 2.2, { gate: t => mod(t, LOOP) > 7 && mod(t, LOOP) < 17, s: 2 }),
    new Crowd(cast, new Path([[72, 20], [96, 21, 0, 2], [72, 21], [-14, 21.5]], 13), 4.1, { s: 6, back: 1 }), new Crowd(cast, new Path([[70, 18, 2 * F], [30, 17, 2 * F, 2.4], [92, 18, 2 * F], [92, 8, 2 * F]], 13), 5.2, { s: 1, back: 1 })
  ];
  /* ascenseur vitré entre les étages */
  let last = 0;
  return {
    st, draw(s, t) {
      const f = mod(t, 21) / 21, fx = -40 + 260 * f; far.draw(s, fx, -200, 92 + 60 * f + 60, 0, .12, t, 1, -999);
      const q = mod(t, LOOP), jx = 209 + (q < 5 ? 130 * (1 - ease(q / 5)) : q > 22 ? 150 * ease((q - 22) / 5) : 0); jet.draw(s, jx, 12, 0, PI, 0, t, 0);
      if (dock(t)) { s.draw(crew.front[1][0], 128, 34, 0, 2); }
      const tx = 176 - mod(t * 16, 260); [tug, ...cart].forEach((c, i) => { const x = tx + i * 14.5; if (x > 124) { s.shadow(c.sh, x, 32, 0); s.draw(c, x, 32, 0); } });
      crowds.forEach(c => c.draw(s, t)); s.draw(st1.front[0][0], 35, 8.5, 0, .2); s.draw(st1.front[1][0], 59, 8.5, 0, .2); s.draw(st2.front[0][0], 94, 8, F, .5); s.draw(st3.front[0][0], 27, 6, 2 * F, .1);
      cast.slice(0, 6).forEach((c, i) => s.draw(c.sit, [15, 25.5, 45, 56, 51, 65][i], 11 + (i > 3 ? 3 : 0), (i > 3 ? 2 * F + 2.4 : F + 2), 2)); s.draw(cast[7].sit, 87, 14, 2 * F + 2.4, 2);
      for (let i = 0; i < 9; i++) { const x = 16 + mod(t * 11 + i * 15.5, 134); s.draw(bags[i % 6], x, 18.5, -31, .2); } for (let i = 0; i < 4; i++) s.draw(bags[(i + 2) % 6], 84 + mod(t * 7 + i * 7, 22), 11, 4, .2);
      if (every(last, t, 3, 2.9)) pops.add(36, 14, 18, '+12$', t); if (every(last, t, 5.2, 3.6)) pops.add(32, 12, 2 * F + 20, '+35$', t); if (every(last, t, 7.1, 2)) pops.add(17, 8, 21, '+5$', t); if (every(last, t, LOOP, 5.4)) pops.add(152, 20, 52, '+480$', t); pops.draw(s, t); last = t;
    }
  };
}

/* =====================================================================
   C. VUE DU CIEL : plan 3/4, tout l'écran utilisé
   ===================================================================== */
function sceneC() {
  const kz = .72, cam = CAM.flat(.8, kz), m = new Model(), RY = 34, x0 = 8, x1 = 172, y0 = 154, y1 = 262;
  m.box(-60, -200, -8, 260, 520, 0, M('#8fd273', {
    ns: 1, o: 0, hl: 0, tex: (x, y) => {
      const q = runway(x, y - RY, 20); if (q !== undefined) return q; if (abs(y - RY) < 22.5) return S(conc, -1);
      if (y > RY && y < 78) { for (const c of [48, 132]) if (abs(x - c) < 11) return abs(x - c) < .8 ? yel : asph; return grass(x, y); }
      if (y >= 78 && y < y0) { for (const c of [48, 132]) { if (abs(x - c) < .8 && y < 136) return yel; if (abs(y - 137) < .8 && abs(x - c) < 7) return yel; } if (abs(x - 90) < .7 && mod(y, 6) < 4) return redl; return slab(x, y, 20); }
      if (y > y1 && y < y1 + 14) return mod(x, 10) < 1 || mod(y, 7) < 1 ? S(side, -1) : side;
      if (y > y1 + 14 && y < y1 + 50) { if (x > 80 && x < 100) return mod(y, 7) < 3.5 ? white : road; return abs(y - y1 - 32) < .8 && mod(x, 16) < 9 ? white : road; }
      if (y >= y1 + 50 && y < y1 + 60) return mod(x, 10) < 1 ? S(side, -1) : side; return grass(x, y);
    }
  }));
  m.at(0, 0, 0, () => m.box(x0, y0, 0, x1, y1, 1, M('#f4ead8', { ns: 1, tex: (x, y, z, nx, ny, nz) => { if (nz < .9) return S(conc, -1); if (y < y0 + 34) return tiles(x, y, carp, carp2, 8); if (x < 56) return tiles(x, y, tileT, tileT2, 8); if (x > 122) return mod(x, 6) < 1 ? S(C.wood.r, -1) : C.wood.r; return tiles(x, y, tileA, tileB, 8); } })));
  const wt = (a, z0 = 7, z1 = 20) => (x, y, z, nx, ny) => ny < .9 || z < z0 || z > z1 ? (z < 4 && ny > .9 ? r.coral : undefined) : mod(x - a, 13) < 1.6 ? undefined : mod(x + z, 17) < 3 ? r.glassL : r.glass;
  m.at(0, 0, 0, () => { /* murs */
    const wm = M('#f8f6f1', { tex: wt(x0) }); for (const [a, b] of [[x0, 40], [56, 124], [140, x1]]) m.box(a, y0, 0, b, y0 + 4, 24, wm); for (const c of [48, 132]) { m.box(c - 8, y0, 17, c + 8, y0 + 4, 24, C.coral); m.box(c - 5, y0 + 4, 17.5, c + 5, y0 + 5, 23.5, M('#ffc93a', { glow: '#ffd76a', tex: (x, y, z, nx, ny) => { const g = [['.#..#', '#.#.#', '###.#', '#.#.#'], ['.#..##', '#.#..#', '###.#.', '#.#.##']][c > 90 ? 1 : 0][floor((22.8 - z) * .95)]; return ny > .9 && g && g[floor(x - c + 3)] === '#' ? r.ink : undefined; } })); }
    m.box(x0 - 3, y0, 0, x0, y1, 24, C.white); m.box(x1, y0, 0, x1 + 3, y1, 24, C.white); m.box(x0 - 4, y0 - 1, 24, x1 + 4, y0 + 4.6, 26, C.coral); m.box(x0 - 4, y0, 24, x0 + .6, y1, 26, C.coral); m.box(x1 - .6, y0, 24, x1 + 4, y1, 26, C.coral);
    const lo = M('#f8f6f1', { tex: (x, y, z, nx, ny) => ny > .9 && z > 2 && z < 7 ? r.glass : undefined }); for (const [a, b] of [[x0, 78], [102, x1]]) m.box(a, y1 - 3, 0, b, y1, 9, lo); for (const x of [76, 101]) m.box(x, y1 - 4, 0, x + 3, y1 + 1, 21, C.coral); m.box(76, y1 - 4, 21, 104, y1 + 1, 25, C.coral);
    const mid = M('#f8f6f1', { tex: (x, y, z, nx, ny) => ny > .9 && z > 3 && z < 8 ? r.glassL : undefined }); m.box(x0, y0 + 34, 0, 70, y0 + 36, 10, mid); m.box(110, y0 + 34, 0, x1, y0 + 36, 10, mid); m.box(56, y0 + 40, 0, 58, y1 - 20, 9, C.white); m.box(121, y0 + 40, 0, 123, y1 - 20, 9, C.white);
  });
  /* mobilier */
  m.at(14, y0 + 12, 1, q => P.seats(q, 4)); m.at(14, y0 + 22, 1, q => P.seats(q, 4, C.coral)); m.at(62, y0 + 12, 1, q => P.seats(q, 5)); m.at(62, y0 + 22, 1, q => P.seats(q, 5, C.yellow)); m.at(146, y0 + 14, 1, q => P.seats(q, 4, C.coral)); m.at(98, y0 + 5, 1, P.vending); m.at(113, y0 + 9, 1, P.plant); m.at(166, y0 + 28, 1, P.plant);
  m.at(74, y0 + 33, 1, P.arch); m.at(94, y0 + 33, 1, P.arch); m.at(87, y0 + 26, 1, q => q.box(0, 0, 0, 6, 18, 5, M('#59667f', { tex: (x, y, z, nx, ny, nz) => nz > .9 && x > 1 && x < 5 ? S(ramp('#39445c'), mod(y, 3) < 1 ? 1 : 0) : undefined })));
  m.at(13, y0 + 46, 1, q => P.carousel(q, 38, 34)); m.at(62, y0 + 58, 1, q => P.desk(q, 13)); m.at(92, y0 + 58, 1, q => P.desk(q, 13)); m.at(78, y0 + 55, 14, q => P.board(q, 26, 12)); m.at(52, y1 - 10, 1, P.plant); m.at(14, y1 - 10, 1, P.plant);
  m.at(130, y0 + 39, 1, q => { q.box(0, 0, 0, 34, 2, 24, C.cream); q.box(11, 2, 11, 23, 3, 22, sign('#35435f', '#ffd89a', 'cup', 11, 11, 12, 11)); q.box(0, 9, 0, 34, 15, 8, M('#1fb3a7', { tex: (x, y, z, nx, ny) => ny > .9 && z < 7 && mod(x, 5) < 1 ? S(C.teal.r, -1) : undefined })); q.box(-1, 8, 8, 35, 16, 9.4, C.white); q.box(3, 10, 9.4, 10, 13, 15, C.steel); q.box(25, 10, 9.4, 30, 14, 12.6, C.coral); q.lamp(17, 14, 14, 40); });
  for (const [x, y, c] of [[136, 72], [158, 74], [146, 90]]) { m.at(x, y0 + y, 1, q => P.table(q)); m.at(x - 7, y0 + y + 1, 1, q => P.stool(q)); m.at(x + 7, y0 + y + 1, 1, q => P.stool(q, C.teal)); }
  m.lamp(32, y0 + 60, 18, 40); m.lamp(88, y0 + 66, 18, 46); m.lamp(40, y0 + 18, 16, 36); m.lamp(90, y0 + 16, 16, 36); m.lamp(146, y0 + 16, 16, 34); m.lamp(148, y0 + 78, 16, 34); m.lamp(90, y1 + 8, 14, 30);
  /* extérieur */
  [[14, -14, 1], [34, -22], [52, -12, 2], [74, -20, 1], [96, -13], [118, -22, 2], [140, -12, 1], [164, -20], [8, -44], [28, -52, 2], [48, -42, 1], [88, -48], [110, -56, 1], [130, -44], [156, -50, 2], [174, -42, 1], [8, 68, 1], [173, 68, 0], [16, 336, 1], [40, 332], [64, 338, 3], [120, 334, 0], [150, 338, 1], [172, 332, 2]].forEach(([x, y, v = 0], i) => m.at(x, y, 0, q => P.tree(q, .85 + hash(i, 5) * .3, v)));
  [[24, 66], [70, 70, 1], [108, 68], [158, 68, 1], [60, y1 + 5], [120, y1 + 5, 1], [30, y1 + 5, 1], [150, y1 + 5]].forEach(([x, y, v = 0]) => m.at(x, y, 0, q => P.bush(q, v)));
  for (let i = -1; i < 11; i++) for (const s of [-1, 1]) m.at(i * 20, RY + s * 21.5, 0, q => { q.box(-.8, -.8, 0, .8, .8, 1.8, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  [[4, 84], [90, 84], [176, 84], [44, y1 + 8], [136, y1 + 8]].forEach(([x, y]) => m.at(x, y, 0, q => P.lamp(q, 22)));
  const st = render(m, cam, W, H, 0, 44);
  const cast = Array.from({ length: 10 }, (_, i) => person(i + 1, kz)), st1 = person(21, kz, { bag: false, top: '#1fb3a7' }), st2 = person(24, kz, { bag: false, top: '#35435f' }), st3 = person(27, kz, { bag: false, top: '#f8f6f1' }), crew = person(3, kz, { cap: '#ffc93a', top: '#ff8a4d', bag: false, vest: 1 });
  const jet = new Air(PLANES.jet, cam, 64), turbo = new Air(PLANES.turbo, cam, 60), LOOP = 40, kj = { ry: RY, sx: 48, sy: 96, D: 28, far: 200 }, kt = { ry: RY, sx: 132, sy: 103, D: 28, far: 280 };
  const bags = ['#ff6d57', '#4b93e6', '#ffc93a', '#8c5bb5', '#ad7446', '#1fb3a7'].map(c => { const b = new Model(); P.suitcase(b, M(c)); return sprite(b, cam, { size: 12 }); });
  const yaws = [0, PI / 2, PI, -PI / 2], tug = yaws.map(a => sprite(CAR.tug(), cam, { yaw: a, size: 20 })), carts = [0, 1].map(i => yaws.map(a => sprite(CAR.cart(i), cam, { yaw: a, size: 20 }))), bus = sprite(CAR.bus(), cam, { yaw: 0, size: 40 }), cars = ['#ff6d57', '#f8f6f1', '#4b93e6'].map(c => sprite(CAR.car(c), cam, { yaw: PI, size: 24 }));
  const parkT = (t, o) => { const q = mod(t + o, LOOP); return q > 8 && q < 24; }, O = [22, 2], pops = new Pops();
  const crowds = [
    new Crowd(cast, new Path([[90, y1 + 30], [90, y1 - 8, 1], [68, y0 + 74, 1, 1.7], [80, y0 + 52, 1], [80, y0 + 28, 1], [48, y0 + 26, 1], [48, y0 + 8, 1]], 16), 2.8, { back: 1 }), new Crowd(cast, new Path([[110, y1 + 8], [90, y1 + 6], [90, y1 - 8, 1], [98, y0 + 74, 1, 1.7], [100, y0 + 52, 1], [100, y0 + 28, 1], [132, y0 + 26, 1], [132, y0 + 8, 1]], 16), 3.4, { back: 1, s: 4 }),
    new Crowd(cast, new Path([[48, y0 + 6, 1], [48, y0 - 8], [60, y0 - 16], [56, y0 - 36]], 14), 1.5, { gate: t => parkT(t, O[0]), s: 2 }), new Crowd(cast, new Path([[132, y0 + 6, 1], [132, y0 - 8], [143, y0 - 16], [139, y0 - 34]], 14), 1.7, { gate: t => parkT(t, O[1]), s: 7 }),
    new Crowd(cast, new Path([[62, y0 + 44, 1], [58.8, y0 + 86, 1], [40, y0 + 88, 1, 2], [84, y1 - 10, 1], [86, y1 + 8], [-14, y1 + 8]], 15), 3.7, { s: 5 }), new Crowd(cast, new Path([[190, y1 + 8], [98, y1 + 8], [98, y1 - 9, 1], [126, y1 - 14, 1], [142, y0 + 62, 1, 2.6], [128, y1 - 12, 1], [94, y1 - 8, 1], [94, y1 + 9], [-14, y1 + 10]], 15), 5.6, { s: 1, back: 1 })
  ];
  const loop = new Path([[16, y0 + 50], [48, y0 + 50], [48, y0 + 77], [16, y0 + 77], [16, y0 + 50]], 9), svc = new Path([[84, 146], [84, 86], [96, 86], [96, 146], [84, 146]], 18); let last = 0;
  return {
    st, draw(s, t) {
      for (const [a, k, o] of [[jet, kj, O[0]], [turbo, kt, O[1]]]) { const p = flight(mod(t + o, LOOP), k); if (p) a.draw(s, p.x, p.y, p.z, p.yaw, p.pitch, t, p.spin); }
      crowds.forEach(c => c.draw(s, t)); s.draw(st1.front[0][0], 67, y0 + 57, 1, .3); s.draw(st1.front[1][0], 97, y0 + 57, 1, .3); s.draw(st2.front[0][0], 109, y0 + 40, 1, .5); s.draw(st3.front[0][0], 148, y0 + 47, 1, .3);
      if (parkT(t, O[1])) s.draw(crew.front[1][0], 112, 140, 0, 1); if (parkT(t, O[0])) s.draw(crew.front[0][0], 24, 140, 0, 1);
      [[17, 17], [28, 17], [65, 17], [81, 17], [22, 27], [76, 27], [149, 19], [160, 19]].forEach(([x, y], i) => s.draw(cast[i].sit, x, y0 + y, 3.4, 1.5)); [[129, 74], [165, 76], [153, 92]].forEach(([x, y], i) => s.draw(cast[i + 4].sit, x, y0 + y, 4, 1.5));
      for (let i = 0; i < 7; i++) { const b = loop.at(mod(t + i * loop.T / 7, loop.T)); if (b) s.draw(bags[i % 6], b.x, b.y, 5, .3); }
      [tug, ...carts].forEach((q, i) => { const b = svc.at(mod(t - i * .78, svc.T)); if (!b) return; const d = abs(b.dx) > abs(b.dy) ? (b.dx > 0 ? 0 : 2) : b.dy > 0 ? 1 : 3; s.shadow(q[d].sh, b.x, b.y, 0); s.draw(q[d], b.x, b.y, 0); });
      const bx = mod(t, 16), X = bx < 5 ? -60 + 96 * ease(bx / 5) : bx < 10 ? 36 : 36 + 200 * ((bx - 10) / 6) ** 2; s.shadow(bus.sh, X, y1 + 23, 0); s.draw(bus, X, y1 + 23, 0); cars.forEach((c, i) => { const x = 220 - mod(t * 36 + i * 95, 290); s.shadow(c.sh, x, y1 + 41, 0); s.draw(c, x, y1 + 41, 0); });
      if (every(last, t, 2.8, 2.4)) pops.add(68, y0 + 64, 16, '+12$', t); if (every(last, t, 5.6, 1.2)) pops.add(147, y0 + 52, 26, '+35$', t); if (every(last, t, 7.1, 2)) pops.add(103, y0 + 10, 24, '+5$', t); if (every(last, t, LOOP, 7.4 - O[1] + LOOP)) pops.add(132, 110, 24, '+480$', t); if (every(last, t, LOOP, 7.4 - O[0] + LOOP)) pops.add(48, 104, 26, '+950$', t); pops.draw(s, t); last = t;
    }
  };
}

G.Air = Air; G.SCENES = { iso: sceneA, coupe: sceneB, ciel: sceneC, W, H };
})(typeof window === 'undefined' ? globalThis : window);

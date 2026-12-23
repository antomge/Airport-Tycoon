/* Preview jetable : bibliothèque d'objets (avions, boutiques, mobilier, personnages). */
(function (G) {
'use strict';
const { M, S, ramp, Model, hash, sprite } = G.PX, { floor, max, min, PI, sin, cos, abs } = Math;
const mod = (a, b) => ((a % b) + b) % b;

const warm = '#ffd489';
const C = {
  white: M('#f8f6f1'), cream: M('#f3e7d0'), coral: M('#ff6d57'), coralD: M('#d94f49'), teal: M('#1fb3a7'), tealD: M('#15878a'), yellow: M('#ffc93a'), ink: M('#35435f'), steel: M('#b3bece'), dark: M('#4c5873'),
  wood: M('#e0a468'), woodD: M('#ad7446'), leaf: M('#5cb85f'), leafD: M('#3f9d5e'), pot: M('#ea8c60'), rubber: M('#39425a'), blue: M('#4b93e6'), navy: M('#2d4f86'), plum: M('#8c5bb5'), pink: M('#ff9fa8'), sand: M('#ecd9b4'),
  glass: M('#a9def4', { glow: '#ffd68c' }), lampOn: M('#ffe9a8', { glow: '#fff0b8', u: 1, ns: 1 }), screen: M('#2c4a78', { glow: '#3f78b8' }), red: M('#f04f4f', { glow: '#ff6a5e' }), green: M('#4cc26a', { glow: '#7dffa0' })
};
const r = { glass: ramp('#a9def4', { glow: '#ffd68c' }), glassL: ramp('#d5f1fb', { glow: '#ffe6ad' }), dglass: ramp('#33507c', { glow: '#7fb4e6' }), white: C.white.r, coral: C.coral.r, ink: C.ink.r, yellow: C.yellow.r, teal: C.teal.r, steel: C.steel.r, dark: C.dark.r, txt: ramp('#bfe9ff', { glow: '#c9f0ff' }), scr: C.screen.r, amber: ramp('#ffd257', { glow: '#ffdf70' }) };

/* ---------- pictogrammes ---------- */
const PIC = {
  plane: ['....#....', '....#....', '...###...', '.#######.', '#########', '....#....', '....#....', '...###...', '..#...#..'],
  cup: ['..#.#....', '...#.#...', '.........', '#######..', '#########', '#######.#', '#########', '.#####...', '.........'],
  bag: ['...###...', '...#.#...', '.#######.', '.#######.', '.##.#.##.', '.#######.', '.#######.', '.#######.', '.........'],
  fork: ['#.#.#..##', '#.#.#..##', '#.#.#..##', '.###...##', '..#.....#', '..#.....#', '..#.....#', '..#.....#', '.........']
};
/* panneau : face avant (+y) ou côté (+x) avec pictogramme centré */
const sign = (bg, fg, pic, x0, z0, w, h) => { const f = ramp(fg, { glow: fg }); return M(bg, { glow: bg, tex: (x, y, z, nx, ny) => { if (ny < .9) return; const c = floor(x - x0 - (w - 9) / 2), q = floor((h + 9) / 2 - z + z0); return PIC[pic][q] && PIC[pic][q][c] === '#' ? f : undefined; } }); };

/* ---------- petits objets ---------- */
const leafTex = (a, b) => (x, y, z) => { const h = hash(floor(x / 1.7) + 91, floor(z / 1.5) * 31 + floor(y / 1.7)); return h < .15 ? S(a, 1) : h > .86 ? S(a, -1) : h > .8 ? b : undefined; };
const foliage = [['#63bf5f', '#8fd46a'], ['#43a866', '#6cc36c'], ['#8cc755', '#b3dc68']].map(([a, b]) => M(a, { tex: leafTex(ramp(a), ramp(b)), hl: 0 }));
const blossom = M('#ff9fb0', { tex: leafTex(ramp('#ff9fb0'), ramp('#ffd0d2')), hl: 0 });
const P = {
  tree(m, s = 1, v = 0) { const f = v === 3 ? blossom : foliage[v]; m.cyl('z', 0, 0, 1.3 * s, 0, 9 * s, C.woodD); m.ell(0, 0, 14 * s, 7.5 * s, 7.5 * s, 7 * s, f); m.ell(-3 * s, 2.5 * s, 11 * s, 5 * s, 5 * s, 4.5 * s, f); m.ell(2 * s, -1 * s, 19 * s, 5 * s, 5 * s, 4.8 * s, f); },
  pine(m, s = 1) { m.cyl('z', 0, 0, 1.2, 0, 5, C.woodD); for (let i = 0; i < 3; i++) m.ell(0, 0, (7 + i * 5.5) * s, (6.5 - i * 1.7) * s, (6.5 - i * 1.7) * s, (5.5 - i * .5) * s, foliage[1]); },
  bush(m, v = 0) { m.ell(0, 0, 2.4, 4.4, 3.6, 3.6, foliage[v]); m.ell(3.6, .6, 1.8, 3, 2.8, 2.7, foliage[v]); },
  plant(m) { m.cyl('z', 0, 0, 2.3, 0, 4, C.pot); m.ell(0, 0, 8.4, 3.4, 3.4, 4.6, foliage[1]); m.ell(1.4, 1, 6.4, 2.6, 2.6, 2.8, foliage[0]); },
  lamp(m, h = 20) { m.box(-.7, -.7, 0, .7, .7, h, C.dark); m.box(-2, -2, h, 2, 2, h + 2, C.lampOn); m.lamp(0, 0, h - 4, 34, [255, 205, 130], .95); },
  vending(m) {
    const cans = ['#ff6d57', '#ffc93a', '#4b93e6', '#5cb85f', '#f8f6f1'].map(c => ramp(c, { glow: c }));
    m.box(0, 0, 0, 10, 7, 18, M('#e8483f', { tex: (x, y, z, nx, ny) => { if (ny < .9) return z > 15.5 && nx > .9 ? S(r.white, -1) : undefined; if (x > 1 && x < 7 && z > 5 && z < 16) return mod(z, 3.6) < 1 ? r.steel : mod(x, 2) < 1 ? cans[floor(z / 3.6) * 3 + floor(x / 2) & 3] : r.glassL; if (x > 1 && x < 9 && z > 1.4 && z < 3.6) return r.ink; if (x > 7.6 && x < 9.2 && z > 9 && z < 14) return r.txt; } }));
    m.lamp(5, 12, 9, 20, [150, 215, 255], .8);
  },
  desk(m, w = 16) { /* comptoir d'enregistrement : la face client regarde +y */
    m.box(0, 0, 0, w, 6, 7, M('#f8f6f1', { tex: (x, y, z, nx, ny) => ny > .9 && z < 5 ? r.teal : ny > .9 && z < 5.8 ? S(r.teal, 1) : undefined }));
    m.box(-.6, -.6, 7, w + .6, 6.6, 8.2, C.wood); m.box(w - 6, 1.5, 8.2, w - 1.5, 2.6, 12, C.ink);
    m.box(w, 0, 0, w + 7, 6, 2.4, M('#59667f', { tex: (x, y, z, nx, ny, nz) => nz > .9 && y > 1 && y < 5 ? S(ramp('#414c63'), mod(x, 3) < 1 ? 1 : 0) : undefined }));
  },
  board(m, w = 22, h = 11) { /* écran des vols */
    m.box(0, 0, 0, w, 1.6, h, M('#26395c', { glow: '#2d4a78', tex: (x, y, z, nx, ny) => { if (ny < .9 || x < 1 || x > w - 1) return; const l = floor((h - z - 1) / 2.4), q = mod(h - z - 1, 2.4); if (l < 0 || q > 1.2 || z < 1.2) return; if (l === 0) return x < w * .6 ? r.amber : undefined; const k = hash(floor(x / 1.2), l * 7); if (x > w - 5) return l % 3 === 1 ? ramp('#ff8a70', { glow: '#ff8a70' }) : ramp('#7ee29a', { glow: '#7ee29a' }); return k > .3 && x < w - 7 ? r.txt : undefined; } }));
  },
  scanner(m) { m.box(0, 0, 0, 7, 22, 4, M('#59667f', { tex: (x, y, z, nx, ny, nz) => nz > .9 && x > 1 && x < 6 ? S(ramp('#39445c'), mod(y, 3) < 1 ? 1 : 0) : undefined })); m.box(-.8, 6, 0, 7.8, 16, 12, M('#dfe6ee', { tex: (x, y, z, nx, ny) => ny > .9 && z > 4 && z < 9.5 && x > .8 && x < 6.2 ? S(r.ink, -1) : nx > .9 && z > 7 && z < 10 && y > 2 && y < 7 ? r.dglass : undefined })); },
  arch(m) { m.box(0, 0, 0, 2, 4, 16, C.steel); m.box(10, 0, 0, 12, 4, 16, C.steel); m.box(0, 0, 16, 12, 4, 19, M('#b3bece', { tex: (x, y, z, nx, ny) => ny > .9 && z > 17 && z < 18.4 && x > 3 && x < 9 ? ramp('#6fe08d', { glow: '#7dffa0' }) : undefined })); },
  seats(m, n = 4, c = C.teal) { m.box(0, 1.6, 2, n * 5.4, 2.6, 3, C.dark); for (let i = 0; i < n; i++) { m.box(i * 5.4 + .4, 0, 3, i * 5.4 + 4.8, 4.8, 4.4, c); m.box(i * 5.4 + .4, 0, 4.4, i * 5.4 + 4.8, 1.2, 9, c); } },
  seatsX(m, n = 3, c = C.teal) { for (let i = 0; i < n; i++) { m.box(0, i * 5.4 + .4, 2.4, 4.8, i * 5.4 + 4.8, 4, c); m.box(0, i * 5.4 + .4, 4, 1.2, i * 5.4 + 4.8, 8.6, c); } },
  carousel(m, w = 40, d = 20) {
    const belt = ramp('#454f66'), t = (x, y, z, nx, ny, nz) => nz < .9 ? undefined : S(belt, mod(x + y, 4) < 1 ? 1 : 0);
    m.box(0, 0, 0, w, d, 4, M('#cfd7e2', { tex: (x, y, z, nx, ny, nz) => nz > .9 && x > 1.4 && x < w - 1.4 && y > 1.4 && y < d - 1.4 ? t(x, y, z, nx, ny, nz) : undefined }));
    m.box(8, 7.5, 4, w - 8, d - 7.5, 8, C.steel); m.box(w / 2 - 6, d / 2 - 1.4, 8, w / 2 + 6, d / 2 + .2, 19, sign('#ffc93a', '#35435f', 'bag', w / 2 - 6, 8, 12, 11));
  },
  table(m, c = C.white) { m.cyl('z', 0, 0, .9, 0, 5, C.dark); m.cyl('z', 0, 0, 4, 5, 6.2, c); m.box(-1.6, -1, 6.2, -.2, .4, 8, C.white); m.box(.8, .2, 6.2, 2, 1.4, 7.6, C.coral); },
  stool(m, c = C.coral) { m.cyl('z', 0, 0, .6, 0, 3.4, C.dark); m.cyl('z', 0, 0, 1.9, 3.4, 4.6, c); },
  parasol(m, a = '#ff6d57') { const w = r.white; m.cyl('z', 0, 0, .6, 0, 16, C.dark); m.ell(0, 0, 13, 9.5, 9.5, 5, M(a, { hl: 0, tex: (x, y, z) => z < 13.2 ? S(ramp(a), -1) : mod(Math.atan2(y, x) / PI * 4, 2) < 1 ? w : undefined })); },
  suitcase(m, c = C.coral) { m.box(-2.6, -1.4, 0, 2.6, 1.4, 5, c); m.box(-1, -.6, 5, 1, .6, 6, C.dark); },
  cone(m) { m.box(-1.6, -1.6, 0, 1.6, 1.6, .8, C.coral); m.cyl('z', 0, 0, 1, .8, 4.6, M('#ff6d57', { tex: (x, y, z) => z > 2 && z < 3.2 ? r.white : undefined })); }
};

/* ---------- boutiques, de plus en plus grandes ---------- */
const stripes = (a, b, s = 4, ax = 0) => M(a, { tex: (x, y) => mod(ax ? y : x, s * 2) < s ? ramp(b) : undefined });
const shopWin = (w, z0, z1) => (x, y, z, nx, ny) => { const u = ny > .9 ? x : nx > .9 ? y : -1; if (u < 0 || z < z0 || z > z1 || u < 2 || u > w - 2) return; const q = mod(u - 2, 9); return q < 1 ? r.white : mod(u + z, 16) < 3 ? r.glassL : r.glass; };
const SHOP = {
  vending(m) { P.vending(m); m.at(15, 4, 0, P.plant); },
  kiosk(m) {
    m.box(0, 6, 0, 24, 14, 9, M('#e0a468', { tex: (x, y, z, nx, ny) => (ny > .9 || nx > .9) && z < 8 && mod(ny > .9 ? x : y, 4) < 1 ? S(C.wood.r, -1) : undefined })); m.box(-1, 5, 9, 25, 15, 10.4, C.white);
    m.box(0, 0, 0, 24, 2, 26, C.cream); m.box(2, 2, 10.4, 9, 5, 16, C.steel); m.box(11, 2, 11, 22, 3, 21, sign('#35435f', '#ffd89a', 'cup', 11, 11, 11, 10));
    m.box(0, 13, 0, 1.4, 14.4, 24, C.woodD); m.box(22.6, 13, 0, 24, 14.4, 24, C.woodD);
    m.ext('x', [[0, 28], [17, 22], [17, 24], [0, 30]], -1.5, 25.5, stripes('#ff6d57', '#f8f6f1', 4.5)); m.box(16, 9, 10.4, 18, 11, 13, C.coral); m.box(19, 10, 10.4, 21, 12, 13, C.white); m.lamp(12, 10, 18, 34);
  },
  cafe(m) {
    m.box(0, 0, 0, 40, 22, 26, M('#f3e7d0', { tex: (x, y, z, nx, ny) => { if (ny > .9 && x > 28 && x < 36 && z < 17) return x < 29 || x > 35 || z > 16 ? r.white : S(ramp('#1f8f88'), z > 8 && x > 30 && x < 34 ? 2 : 0); if (z < 5) return S(C.wood.r, 0); const u = ny > .9 ? x : y, w = ny > .9 ? 27 : 22; return shopWin(w, 7, 18)(u, u, z, ny > .9 ? 0 : 1, ny > .9 ? 1 : 0); } }));
    m.box(-1, -1, 26, 41, 23, 29, C.tealD); m.ext('x', [[22, 23], [31, 17], [31, 18.6], [22, 25]], 0, 27.5, stripes('#1fb3a7', '#f8f6f1', 4.5)); m.box(12, 21.4, 28, 25, 23.4, 41, sign('#ffc93a', '#35435f', 'cup', 12, 28, 13, 13)); m.at(8, 34, 0, q => P.table(q)); m.at(22, 35, 0, q => P.table(q)); m.at(2, 35, 0, q => P.stool(q)); m.at(14.5, 36, 0, q => P.stool(q, C.yellow)); m.at(28, 36, 0, q => P.stool(q)); m.at(38, 28, 0, P.plant); m.lamp(16, 28, 12, 40);
  },
  resto(m) {
    const f1 = (x, y, z, nx, ny) => { const u = ny > .9 ? x : y, w = ny > .9 ? 62 : 34; if (ny > .9 && x > 26 && x < 36 && z < 18) return x < 27 || x > 35 || z > 17 || abs(x - 31) < .6 ? r.yellow : r.glass; if (z < 3) return r.ink; return shopWin(w, 4, 19)(u, u, z, ny > .9 ? 0 : 1, ny > .9 ? 1 : 0); };
    m.box(0, 0, 0, 62, 34, 23, M('#f8f6f1', { tex: f1 })); m.box(-1, -1, 23, 63, 35, 25, C.coralD);
    m.box(8, 0, 25, 54, 24, 43, M('#f8f6f1', { tex: (x, y, z, nx, ny) => { const u = ny > .9 ? x : y, w = ny > .9 ? 46 : 24; return shopWin(w, 3, 14)(u, u, z, ny > .9 ? 0 : 1, ny > .9 ? 1 : 0); } })); m.box(7, -1, 43, 55, 25, 46, C.coralD);
    m.box(24, 23, 45, 39, 25.4, 60, sign('#ff6d57', '#fff6e8', 'fork', 24, 45, 15, 15)); m.box(24, 34, 19, 38, 42, 21, C.coral); m.box(-.5, 24, 25, 62.5, 25, 26, C.steel);
    for (const x of [6, 18, 46, 57]) m.at(x, 30, 25, q => P.table(q)); m.at(12, 44, 0, q => { P.table(q); P.parasol(q); }); m.at(50, 44, 0, q => { P.table(q); P.parasol(q, '#1fb3a7'); }); m.at(22, 40, 0, P.plant); m.at(41, 40, 0, P.plant); m.lamp(31, 40, 14, 60); m.lamp(31, 30, 32, 40);
  }
};

/* ---------- avions (nez vers +x, roues à z=0) ---------- */
function plane(o) {
  const m = new Model(), { L, R: q, span, g = 3, hi, sweep = 0, eng = [], top = '#f8f6f1', bel = '#ff6d57', fin = bel, chord = 11, jumbo, prop = 0, ws = 1 } = o;
  const cz = g + q, wR = ramp(top), bR = ramp(bel), hx = L * .27, dg = r.dglass;
  const skin = (x, y, z) => {
    const v = z - cz;
    if (x > hx + L * .085 && x < hx + L * .165 && v > q * .16 && v < q * .74) return dg;
    if (v > q * .2 && v < q * .2 + 1.5 * ws && x < hx + L * .05 && x > -hx - L * .08 && mod(x, 3 * ws) < 1.6 * ws) return r.glass;
    if (jumbo && v > q * .62 && v < q * .62 + 1.4 && x > 0 && x < hx + 2 && mod(x, 3) < 1.6) return r.glass;
    if (v < -q * .3) return bR; if (v < -q * .12) return r.yellow === bR ? wR : r.yellow;
    if (x < -hx - L * .1) return ramp(fin);
  };
  const B = M(top, { tex: skin }), W = M('#e9edf2'), W2 = M('#d5dce6');
  m.cyl('x', 0, cz, q, -hx, hx, B); m.ell(hx, 0, cz, L * .2, q, q, B); m.ell(-hx, 0, cz + q * .16, L * .25, q * .97, q * .84, B);
  if (jumbo) m.ell(hx * .55, 0, cz + q * .55, L * .24, q * .78, q * .85, B);
  const wz = hi ? cz + q * .78 : cz - q * .5, x0 = chord * .55, tip = chord * .42;
  for (const s of [1, -1]) {
    m.ext('z', [[x0, 0], [x0 - chord, 0], [x0 - sweep - tip - chord * .15, s * span / 2], [x0 - sweep - chord * .1, s * span / 2]], wz, wz + 1.5, W);
    if (sweep) m.ext('y', [[x0 - sweep - chord * .15, wz], [x0 - sweep - tip - chord * .15, wz], [x0 - sweep - tip - 3, wz + 5], [x0 - sweep - tip * .6 - 1.6, wz + 5]], s * span / 2 - .6, s * span / 2 + .6, M(fin));
    const tx = -L * .4, tz = hi ? cz + q + L * .15 : cz + q * .35;
    m.ext('z', [[tx + 4, 0], [tx - 3.4, 0], [tx - 6 - sweep * .2, s * span * .2], [tx - 2 - sweep * .2, s * span * .2]], tz, tz + 1.2, W2);
    eng.forEach(e => { const y = s * e, k = e / (span / 2), ex = x0 - sweep * k; if (hi) { m.cyl('x', y, wz - .4, 2.1, ex - 7, ex + 3.4, M(top)); m.ell(ex + 3.4, y, wz - .4, 2.2, 1.4, 1.4, C.ink); blades(m, ex + 4, y, wz - .4, 5.6, prop); } else { const er = o.er || 2.9; m.cyl('x', y, wz - er * .75, er, ex - er * 1.6, ex + er * 1.4, M(fin, { tex: (x, a, z, nx) => nx > .9 ? C.rubber.r : x > ex + er * .9 ? r.steel : undefined })); } });
    m.cyl('y', -1, 1.7, 1.7, s * q * .75 - .9, s * q * .75 + .9, C.rubber); m.box(-1.6, s * q * .75 - .5, 1.6, -.4, s * q * .75 + .5, cz - q * .4, C.steel);
  }
  if (o.nose) { m.ell(hx + L * .2, 0, cz, 2, 1.4, 1.4, C.ink); blades(m, hx + L * .2 + .6, 0, cz, 5.4, prop); }
  m.ext('y', [[-L * .3, cz + q * .5], [-L * .46, cz + q * .5], [-L * .5, cz + q + L * .17], [-L * .42, cz + q + L * .17]], -.9, .9, M(fin, { tex: (x, y, z) => { const h = (z - cz - q) / (L * .17); return h > .3 && h < .5 ? r.yellow : h >= .5 && h < .62 ? wR : undefined; } }));
  m.cyl('y', hx + L * .06, 1.5, 1.5, -.9, .9, C.rubber); m.box(hx + L * .06 - .6, -.5, 1.4, hx + L * .06 + .6, .5, cz - q * .5, C.steel);
  return m;
}
function blades(m, x, y, z, R, a) { for (let i = 0; i < 2; i++) { const t = a + i * PI / 2, c = cos(t), s = sin(t), w = .75; m.ext('x', [[y + c * R - s * w, z + s * R + c * w], [y - c * R - s * w, z - s * R + c * w], [y - c * R + s * w, z - s * R - c * w], [y + c * R + s * w, z + s * R - c * w]], x, x + .7, M('#6c7890', { hl: 0, o: 0 })); } }
const PLANES = {
  cessna: { L: 30, R: 3.3, span: 38, g: 2.6, hi: 1, chord: 7, nose: 1, bel: '#1fb3a7', fin: '#1fb3a7' },
  turbo: { L: 54, R: 5, span: 56, g: 3, hi: 1, chord: 9, eng: [11] },
  jet: { L: 68, R: 5.8, span: 62, g: 4, sweep: 13, chord: 15, eng: [13], bel: '#4b93e6', fin: '#2d6fd0' },
  jumbo: { L: 96, R: 8, span: 88, g: 5, sweep: 21, chord: 21, eng: [16, 29], er: 3.6, jumbo: 1, bel: '#8c5bb5', fin: '#7646a6' }
};

/* ---------- véhicules (avant vers +x) ---------- */
const CAR = {
  car(c = '#ff6d57') { const m = new Model(), b = M(c); m.box(-9, -4.4, 1.6, 9, 4.4, 5.4, M(c, { tex: (x, y, z, nx) => nx > .9 && z > 3 && z < 4.6 && abs(y) > 2.4 ? r.amber : nx < -.9 && z > 3 && z < 4.6 && abs(y) > 2.4 ? C.red.r : undefined })); m.box(-6, -3.8, 5.4, 4, 3.8, 9, M(c, { tex: (x, y, z, nx, ny, nz) => nz < .9 && z < 8.2 ? (abs(x + 1) < .6 ? undefined : r.dglass) : undefined })); for (const x of [-5.5, 5.5]) for (const s of [-1, 1]) m.cyl('y', x, 1.8, 1.9, s * 4.4 - .5, s * 4.4 + .5, C.rubber); return m; },
  bus() { const m = new Model(); m.box(-17, -5, 2, 17, 5, 15, M('#ffc93a', { tex: (x, y, z, nx, ny, nz) => { if (nz > .9) return r.white; if (z > 7 && z < 12.6) return abs(nx) > .9 ? r.dglass : mod(x + 17, 7) < 1 ? undefined : r.glass; if (z < 4) return r.ink; if (nx > .9 && z > 4.5 && z < 6 && abs(y) > 3) return r.amber; } })); for (const x of [-10, 10]) for (const s of [-1, 1]) m.cyl('y', x, 2.4, 2.4, s * 5 - .5, s * 5 + .5, C.rubber); return m; },
  tug() { const m = new Model(); m.box(-6, -3.6, 1.4, 6, 3.6, 5, C.yellow); m.box(-5, -3.2, 5, 0, 3.2, 10, M('#ffc93a', { tex: (x, y, z, nx, ny, nz) => nz < .9 && z < 9 ? r.dglass : undefined })); m.box(-3.4, -.8, 10, -1.8, .8, 11.4, C.lampOn); for (const x of [-3.6, 3.6]) for (const s of [-1, 1]) m.cyl('y', x, 1.7, 1.7, s * 3.6 - .5, s * 3.6 + .5, C.rubber); return m; },
  cart(k = 0) { const m = new Model(), c = [C.coral, C.blue, C.plum, C.woodD, C.teal, C.yellow]; m.box(-6, -3.6, 1.6, 6, 3.6, 3, C.steel); for (let i = 0; i < 3; i++) m.box(-5 + i * 3.6, -3, 3, -2 + i * 3.6, 3, 6.4 + (i * 7 + k * 3) % 3, c[(i + k * 2) % 6]); for (const x of [-4, 4]) for (const s of [-1, 1]) m.cyl('y', x, 1.3, 1.3, s * 3.6 - .4, s * 3.6 + .4, C.rubber); return m; },
  fuel() { const m = new Model(); m.box(-15, -4.4, 2, 7, 4.4, 4, C.dark); m.cyl('x', 0, 8.6, 4.6, -15, 5, M('#f8f6f1', { tex: (x) => x > -7 && x < -3 ? r.coral : undefined })); m.box(7, -4.4, 1.8, 14, 4.4, 11, M('#1fb3a7', { tex: (x, y, z, nx, ny, nz) => nz < .9 && z > 6 && z < 10 ? r.dglass : undefined })); for (const x of [-10, -5, 10]) for (const s of [-1, 1]) m.cyl('y', x, 2, 2, s * 4.4 - .5, s * 4.4 + .5, C.rubber); return m; }
};

/* ---------- personnages : pixels posés à la main ---------- */
const SKIN = ['#ffd6b0', '#f2b98a', '#c98a5b', '#8d5a3b'], HAIR = ['#4a3428', '#2b2a3a', '#c9803f', '#f0cf77', '#8c4a35', '#b9b4c4'];
const TOPS = ['#ff6d57', '#1fb3a7', '#4b93e6', '#ffc93a', '#8c5bb5', '#f8f6f1', '#ff9fa8', '#5cb85f'], PANTS = ['#3d4f78', '#5b4a63', '#6f7d94', '#394257', '#a77f58'];
const BODY = ['..HHH..', '.HHHHH.', '.HSSSh.', '.SESEs.', '..SSs..', '.TTTTt.', 'STTTTts', 'STTTTts', '.TTTTt.', '.PPPPp.'];
const LEGS = [['.PP.Pp.', '.PP.Pp.', '.KK.Kk.'], ['.PP.Pp.', '.PP.Kk.', '.KK....'], ['.PP.Pp.', '.PP.Pp.', '.KK.Kk.'], ['.PP.Pp.', '.KK.Pp.', '....Kk.']];
const SIT = ['..HHH..', '.HHHHH.', '.HSSSh.', '.SESEs.', '..SSs..', '.TTTTt.', 'STTTTts', '.PPPPp.', '.PP.Pp.', '.KK.Kk.'];
function person(seed, kz, o = {}) {
  const h = k => hash(seed * 13 + 5, k * 71), pick = (a, k) => a[floor(h(k) * a.length)];
  const hair = ramp(o.cap || pick(HAIR, 1)), col = { H: hair, S: ramp(o.skin || pick(SKIN, 2)), T: ramp(o.top || pick(TOPS, 3)), P: ramp(o.pants || pick(PANTS, 4)), K: ramp('#39425a'), E: ramp('#2b2f45') };
  const long = !o.cap && h(5) > .55, bag = o.bag === undefined ? h(6) > .35 : o.bag, bagC = ramp(pick(TOPS, 7)), out = { front: [], back: [], sit: null };
  const make = (rows, back, flip, bob, sit) => {
    const px = [], H = rows.length, put = (x, y, rp, t) => px.push((flip ? -x : x), y, (-y + (x > 90 ? 0 : .5)) / kz, rp * 5 + t);
    rows.forEach((row, j) => { for (let i = 0; i < 7; i++) { let c = row[i]; if (c === '.') continue; if (back && 'SEs'.includes(c) && j < 5 && j > 1) c = j === 4 ? 'S' : 'H'; if (long && j === 3 && (i === 1 || i === 5)) c = 'H'; const up = c.toUpperCase(), y = j - H + (j < H - 3 ? bob : 0); put(i - 3, y, col[up], c !== up || (back && up === 'H' && j > 2) ? 2 : up === 'E' ? 2 : j === 0 ? 4 : 3); } });
    if (long) { put(-3, -H + 4 + bob, col.H, 2); put(3, -H + 4 + bob, col.H, 1); }
    if (o.vest) for (const i of [-1, 1]) for (const j of [5, 6, 7]) put(i, j - H + bob, ramp('#fff3b0', { glow: '#fff3b0' }), 3);
    if (bag && !sit) { for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) put(-7 + x, -5 + y, bagC, x === 3 || y === 4 ? 1 : y === 0 ? 4 : 3); put(-5, -6, ramp('#4c5873'), 2); put(-4, -7, ramp('#4c5873'), 2); }
    return { px: Float32Array.from(px) };
  };
  for (const flip of [0, 1]) { out.front.push(LEGS.map((l, i) => make([...BODY, ...l], 0, flip, i & 1 ? 1 : 0))); out.back.push(LEGS.map((l, i) => make([...BODY, ...l], 1, flip, i & 1 ? 1 : 0))); }
  out.sit = make(SIT, 0, 0, 0, 1);
  return out;
}

/* ---------- chiffres "+12" ---------- */
const DIG = { 0: '757', 1: '262', 2: '617', 3: '717', 4: '571', 5: '747', 6: '747', 7: '711', 8: '777', 9: '771' };
const GL = { '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['###', '..#', '###', '#..', '###'], '3': ['###', '..#', '.##', '..#', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '###', '..#', '###'], '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'], '8': ['###', '#.#', '###', '#.#', '###'], '9': ['###', '#.#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'], '$': ['###', '##.', '###', '.##', '###'] };
function label(txt, fg = 0xffe27a, bg = 0x2b3553) {
  const on = new Set(), px = []; let x = 0;
  for (const c of txt) { GL[c].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') on.add((x + i) + ',' + j); }); x += 4; }
  const w = x - 1, dark = new Set();
  on.forEach(k => { const [a, b] = k.split(',').map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = (a + i) + ',' + (b + j); if (!on.has(q)) dark.add(q); } });
  dark.forEach(k => { const [a, b] = k.split(',').map(Number); px.push(a - (w >> 1), b, bg); }); on.forEach(k => { const [a, b] = k.split(',').map(Number); px.push(a - (w >> 1), b, fg); });
  return px;
}

G.PROPS = { C, r, P, SHOP, plane, PLANES, CAR, person, label, sign, stripes, shopWin, mod, foliage };
})(typeof window === 'undefined' ? globalThis : window);

import { A, tone, type Role } from './decor.ts';
import { hash, M, Model, ramp, S, type Mat, type Tex } from './engine.ts';

const { floor, PI, abs } = Math;
export const mod = (a: number, b: number) => ((a % b) + b) % b;

export const C = {
  white: M('#f8f6f1'), cream: M('#f3e7d0'), coral: M('#ff6d57'), coralD: M('#d94f49'), teal: M('#1fb3a7'), tealD: M('#15878a'), yellow: M('#ffc93a'), ink: M('#35435f'), steel: M('#b3bece'), dark: M('#4c5873'),
  wood: M('#e0a468'), woodD: M('#ad7446'), leaf: M('#5cb85f'), leafD: M('#3f9d5e'), pot: M('#ea8c60'), rubber: M('#39425a'), blue: M('#4b93e6'), navy: M('#2d4f86'), plum: M('#8c5bb5'), pink: M('#ff9fa8'), sand: M('#ecd9b4'),
  glass: M('#a9def4', { glow: '#ffd68c' }), lampOn: M('#ffe9a8', { glow: '#fff0b8', u: 1, ns: 1 }), screen: M('#2c4a78', { glow: '#3f78b8' }), red: M('#f04f4f', { glow: '#ff6a5e' }), green: M('#4cc26a', { glow: '#7dffa0' })
};
/** rampes utilisées dans les textures */
export const r = { glass: ramp('#a9def4', { glow: '#ffd68c' }), glassL: ramp('#d5f1fb', { glow: '#ffe6ad' }), dglass: ramp('#33507c', { glow: '#7fb4e6' }), white: C.white.r, coral: C.coral.r, ink: C.ink.r, yellow: C.yellow.r, teal: C.teal.r, steel: C.steel.r, dark: C.dark.r, txt: ramp('#bfe9ff', { glow: '#c9f0ff' }), scr: C.screen.r, amber: ramp('#ffd257', { glow: '#ffdf70' }) };

/* ---------- pictogrammes ---------- */
const PIC = {
  plane: ['....#....', '....#....', '...###...', '.#######.', '#########', '....#....', '....#....', '...###...', '..#...#..'],
  cup: ['..#.#....', '...#.#...', '.........', '#######..', '#########', '#######.#', '#########', '.#####...', '.........'],
  bag: ['...###...', '...#.#...', '.#######.', '.#######.', '.##.#.##.', '.#######.', '.#######.', '.#######.', '.........'],
  fork: ['#.#.#..##', '#.#.#..##', '#.#.#..##', '.###...##', '..#.....#', '..#.....#', '..#.....#', '..#.....#', '.........']
};
/** couleur ordinaire, ou couleur du terminal que le style du joueur remplace */
const paint = (h: string, role: Role | undefined, o: Parameters<typeof M>[1]): Mat => (role ? A(role, h, o) : M(h, o));
/* panneau : face avant (+y) ou côté (+x) avec pictogramme centré */
export const sign = (bg: string, fg: string, pic: keyof typeof PIC, x0: number, z0: number, w: number, h: number, role?: Role): Mat => { const f = ramp(fg, { glow: fg }); return paint(bg, role, { glow: bg, tex: (x, y, z, nx, ny) => { if (ny < .9) return; const c = floor(x - x0 - (w - 9) / 2), q = floor((h + 9) / 2 - z + z0); return PIC[pic][q]?.[c] === '#' ? f : undefined; } }); };

/* ---------- petits objets ---------- */
/** turquoise du mobilier, que le style du joueur remplace */
const own = tone('main', '#1fb3a7'), chair = A('seat', '#1fb3a7');
const leafTex = (a: number, b: number): Tex => (x, y, z) => { const h = hash(floor(x / 1.7) + 91, floor(z / 1.5) * 31 + floor(y / 1.7)); return h < .15 ? S(a, 1) : h > .86 ? S(a, -1) : h > .8 ? b : undefined; };
const foliage = [['#63bf5f', '#8fd46a'], ['#43a866', '#6cc36c'], ['#8cc755', '#b3dc68']].map(([a, b]) => M(a!, { tex: leafTex(ramp(a!), ramp(b!)), hl: 0 }));
const blossom = M('#ff9fb0', { tex: leafTex(ramp('#ff9fb0'), ramp('#ffd0d2')), hl: 0 });
export const P = {
  tree(m: Model, s = 1, v = 0) { const f = v === 3 ? blossom : foliage[v]!; m.cyl('z', 0, 0, 1.3 * s, 0, 9 * s, C.woodD); m.ell(0, 0, 14 * s, 7.5 * s, 7.5 * s, 7 * s, f); m.ell(-3 * s, 2.5 * s, 11 * s, 5 * s, 5 * s, 4.5 * s, f); m.ell(2 * s, -1 * s, 19 * s, 5 * s, 5 * s, 4.8 * s, f); },
  pine(m: Model, s = 1) { m.cyl('z', 0, 0, 1.2, 0, 5, C.woodD); for (let i = 0; i < 3; i++) m.ell(0, 0, (7 + i * 5.5) * s, (6.5 - i * 1.7) * s, (6.5 - i * 1.7) * s, (5.5 - i * .5) * s, foliage[1]!); },
  bush(m: Model, v = 0) { m.ell(0, 0, 2.4, 4.4, 3.6, 3.6, foliage[v]!); m.ell(3.6, .6, 1.8, 3, 2.8, 2.7, foliage[v]!); },
  plant(m: Model) { m.cyl('z', 0, 0, 2.3, 0, 4, C.pot); m.ell(0, 0, 8.4, 3.4, 3.4, 4.6, foliage[1]!); m.ell(1.4, 1, 6.4, 2.6, 2.6, 2.8, foliage[0]!); },
  lamp(m: Model, h = 20) { m.box(-.7, -.7, 0, .7, .7, h, C.dark); m.box(-2, -2, h, 2, 2, h + 2, C.lampOn); m.lamp(0, 0, h - 4, 34, [255, 205, 130], .95); },
  vending(m: Model) {
    const cans = ['#ff6d57', '#ffc93a', '#4b93e6', '#5cb85f', '#f8f6f1'].map(c => ramp(c, { glow: c }));
    m.box(0, 0, 0, 10, 7, 18, M('#e8483f', { tex: (x, y, z, nx, ny) => { if (ny < .9) return z > 15.5 && nx > .9 ? S(r.white, -1) : undefined; if (x > 1 && x < 7 && z > 5 && z < 16) return mod(z, 3.6) < 1 ? r.steel : mod(x, 2) < 1 ? cans[floor(z / 3.6) * 3 + floor(x / 2) & 3] : r.glassL; if (x > 1 && x < 9 && z > 1.4 && z < 3.6) return r.ink; if (x > 7.6 && x < 9.2 && z > 9 && z < 14) return r.txt; } }));
    m.lamp(5, 12, 9, 20, [150, 215, 255], .8);
  },
  desk(m: Model, w = 16) { /* comptoir d'enregistrement : la face client regarde +y */
    m.box(0, 0, 0, w, 6, 7, M('#f8f6f1', { tex: (x, y, z, nx, ny) => ny > .9 && z < 5 ? own : ny > .9 && z < 5.8 ? S(own, 1) : undefined }));
    m.box(-.6, -.6, 7, w + .6, 6.6, 8.2, C.wood); m.box(w - 6, 1.5, 8.2, w - 1.5, 2.6, 12, C.ink);
    m.box(w, 0, 0, w + 7, 6, 2.4, M('#59667f', { tex: (x, y, z, nx, ny, nz) => nz > .9 && y > 1 && y < 5 ? S(ramp('#414c63'), mod(x, 3) < 1 ? 1 : 0) : undefined }));
  },
  board(m: Model, w = 22, h = 11) { /* écran des vols */
    m.box(0, 0, 0, w, 1.6, h, M('#26395c', { glow: '#2d4a78', tex: (x, y, z, nx, ny) => { if (ny < .9 || x < 1 || x > w - 1) return; const l = floor((h - z - 1) / 2.4), q = mod(h - z - 1, 2.4); if (l < 0 || q > 1.2 || z < 1.2) return; if (l === 0) return x < w * .6 ? r.amber : undefined; const k = hash(floor(x / 1.2), l * 7); if (x > w - 5) return l % 3 === 1 ? ramp('#ff8a70', { glow: '#ff8a70' }) : ramp('#7ee29a', { glow: '#7ee29a' }); return k > .3 && x < w - 7 ? r.txt : undefined; } }));
  },
  scanner(m: Model) { m.box(0, 0, 0, 7, 22, 4, M('#59667f', { tex: (x, y, z, nx, ny, nz) => nz > .9 && x > 1 && x < 6 ? S(ramp('#39445c'), mod(y, 3) < 1 ? 1 : 0) : undefined })); m.box(-.8, 6, 0, 7.8, 16, 12, M('#dfe6ee', { tex: (x, y, z, nx, ny) => ny > .9 && z > 4 && z < 9.5 && x > .8 && x < 6.2 ? S(r.ink, -1) : nx > .9 && z > 7 && z < 10 && y > 2 && y < 7 ? r.dglass : undefined })); },
  arch(m: Model) { m.box(0, 0, 0, 2, 4, 16, C.steel); m.box(10, 0, 0, 12, 4, 16, C.steel); m.box(0, 0, 16, 12, 4, 19, M('#b3bece', { tex: (x, y, z, nx, ny) => ny > .9 && z > 17 && z < 18.4 && x > 3 && x < 9 ? ramp('#6fe08d', { glow: '#7dffa0' }) : undefined })); },
  seats(m: Model, n = 4, c = chair) { m.box(0, 1.6, 2, n * 5.4, 2.6, 3, C.dark); for (let i = 0; i < n; i++) { m.box(i * 5.4 + .4, 0, 3, i * 5.4 + 4.8, 4.8, 4.4, c); m.box(i * 5.4 + .4, 0, 4.4, i * 5.4 + 4.8, 1.2, 9, c); } },
  seatsX(m: Model, n = 3, c = chair) { for (let i = 0; i < n; i++) { m.box(0, i * 5.4 + .4, 2.4, 4.8, i * 5.4 + 4.8, 4, c); m.box(0, i * 5.4 + .4, 4, 1.2, i * 5.4 + 4.8, 8.6, c); } },
  carousel(m: Model, w = 40, d = 20) {
    const belt = ramp('#454f66'), t: Tex = (x, y, z, nx, ny, nz) => nz < .9 ? undefined : S(belt, mod(x + y, 4) < 1 ? 1 : 0);
    m.box(0, 0, 0, w, d, 4, M('#cfd7e2', { tex: (x, y, z, nx, ny, nz) => nz > .9 && x > 1.4 && x < w - 1.4 && y > 1.4 && y < d - 1.4 ? t(x, y, z, nx, ny, nz) : undefined }));
    m.box(8, 7.5, 4, w - 8, d - 7.5, 8, C.steel); m.box(w / 2 - 6, d / 2 - 1.4, 8, w / 2 + 6, d / 2 + .2, 19, sign('#ffc93a', '#35435f', 'bag', w / 2 - 6, 8, 12, 11));
  },
  table(m: Model, c = C.white) { m.cyl('z', 0, 0, .9, 0, 5, C.dark); m.cyl('z', 0, 0, 4, 5, 6.2, c); m.box(-1.6, -1, 6.2, -.2, .4, 8, C.white); m.box(.8, .2, 6.2, 2, 1.4, 7.6, C.coral); },
  stool(m: Model, c = C.coral) { m.cyl('z', 0, 0, .6, 0, 3.4, C.dark); m.cyl('z', 0, 0, 1.9, 3.4, 4.6, c); },
  parasol(m: Model, a = '#ff6d57') { const w = r.white; m.cyl('z', 0, 0, .6, 0, 16, C.dark); m.ell(0, 0, 13, 9.5, 9.5, 5, M(a, { hl: 0, tex: (x, y, z) => z < 13.2 ? S(ramp(a), -1) : mod(Math.atan2(y, x) / PI * 4, 2) < 1 ? w : undefined })); },
  suitcase(m: Model, c = C.coral) { m.box(-2.6, -1.4, 0, 2.6, 1.4, 5, c); m.box(-1, -.6, 5, 1, .6, 6, C.dark); },
  cone(m: Model) { m.box(-1.6, -1.6, 0, 1.6, 1.6, .8, C.coral); m.cyl('z', 0, 0, 1, .8, 4.6, M('#ff6d57', { tex: (x, y, z) => z > 2 && z < 3.2 ? r.white : undefined })); }
};

/* ---------- boutiques, de plus en plus grandes ---------- */
export const stripes = (a: string, b: string, s = 4, ax = 0, role?: Role): Mat => paint(a, role, { tex: (x, y) => mod(ax ? y : x, s * 2) < s ? ramp(b) : undefined });
export const shopWin = (w: number, z0: number, z1: number): Tex => (x, y, z, nx, ny) => { const u = ny > .9 ? x : nx > .9 ? y : -1; if (u < 0 || z < z0 || z > z1 || u < 2 || u > w - 2) return; const q = mod(u - 2, 9); return q < 1 ? r.white : mod(u + z, 16) < 3 ? r.glassL : r.glass; };
export const SHOP = {
  vending(m: Model) { P.vending(m); m.at(15, 4, 0, P.plant); },
  kiosk(m: Model) {
    m.box(0, 6, 0, 24, 14, 9, M('#e0a468', { tex: (x, y, z, nx, ny) => (ny > .9 || nx > .9) && z < 8 && mod(ny > .9 ? x : y, 4) < 1 ? S(C.wood.r, -1) : undefined })); m.box(-1, 5, 9, 25, 15, 10.4, C.white);
    m.box(0, 0, 0, 24, 2, 26, C.cream); m.box(2, 2, 10.4, 9, 5, 16, C.steel); m.box(11, 2, 11, 22, 3, 21, sign('#35435f', '#ffd89a', 'cup', 11, 11, 11, 10));
    m.box(0, 13, 0, 1.4, 14.4, 24, C.woodD); m.box(22.6, 13, 0, 24, 14.4, 24, C.woodD);
    m.ext('x', [[0, 28], [17, 22], [17, 24], [0, 30]], -1.5, 25.5, stripes('#ff6d57', '#f8f6f1', 4.5)); m.box(16, 9, 10.4, 18, 11, 13, C.coral); m.box(19, 10, 10.4, 21, 12, 13, C.white); m.lamp(12, 10, 18, 34);
  },
  cafe(m: Model) {
    m.box(0, 0, 0, 40, 22, 26, M('#f3e7d0', { tex: (x, y, z, nx, ny) => { if (ny > .9 && x > 28 && x < 36 && z < 17) return x < 29 || x > 35 || z > 16 ? r.white : S(ramp('#1f8f88'), z > 8 && x > 30 && x < 34 ? 2 : 0); if (z < 5) return S(C.wood.r, 0); const u = ny > .9 ? x : y, w = ny > .9 ? 27 : 22; return shopWin(w, 7, 18)(u, u, z, ny > .9 ? 0 : 1, ny > .9 ? 1 : 0, 0); } }));
    m.box(-1, -1, 26, 41, 23, 29, C.tealD); m.ext('x', [[22, 23], [31, 17], [31, 18.6], [22, 25]], 0, 27.5, stripes('#1fb3a7', '#f8f6f1', 4.5)); m.box(12, 21.4, 28, 25, 23.4, 41, sign('#ffc93a', '#35435f', 'cup', 12, 28, 13, 13)); m.at(8, 34, 0, q => P.table(q)); m.at(22, 35, 0, q => P.table(q)); m.at(2, 35, 0, q => P.stool(q)); m.at(14.5, 36, 0, q => P.stool(q, C.yellow)); m.at(28, 36, 0, q => P.stool(q)); m.at(38, 28, 0, P.plant); m.lamp(16, 28, 12, 40);
  },
  resto(m: Model) {
    const f1: Tex = (x, y, z, nx, ny) => { const u = ny > .9 ? x : y, w = ny > .9 ? 62 : 34; if (ny > .9 && x > 26 && x < 36 && z < 18) return x < 27 || x > 35 || z > 17 || abs(x - 31) < .6 ? r.yellow : r.glass; if (z < 3) return r.ink; return shopWin(w, 4, 19)(u, u, z, ny > .9 ? 0 : 1, ny > .9 ? 1 : 0, 0); };
    m.box(0, 0, 0, 62, 34, 23, M('#f8f6f1', { tex: f1 })); m.box(-1, -1, 23, 63, 35, 25, C.coralD);
    m.box(8, 0, 25, 54, 24, 43, M('#f8f6f1', { tex: (x, y, z, nx, ny) => { const u = ny > .9 ? x : y, w = ny > .9 ? 46 : 24; return shopWin(w, 3, 14)(u, u, z, ny > .9 ? 0 : 1, ny > .9 ? 1 : 0, 0); } })); m.box(7, -1, 43, 55, 25, 46, C.coralD);
    m.box(24, 23, 45, 39, 25.4, 60, sign('#ff6d57', '#fff6e8', 'fork', 24, 45, 15, 15)); m.box(24, 34, 19, 38, 42, 21, C.coral); m.box(-.5, 24, 25, 62.5, 25, 26, C.steel);
    for (const x of [6, 18, 46, 57]) m.at(x, 30, 25, q => P.table(q)); m.at(12, 44, 0, q => { P.table(q); P.parasol(q); }); m.at(50, 44, 0, q => { P.table(q); P.parasol(q, '#1fb3a7'); }); m.at(22, 40, 0, P.plant); m.at(41, 40, 0, P.plant); m.lamp(31, 40, 14, 60); m.lamp(31, 30, 32, 40);
  }
};

/* ---------- véhicules (avant vers +x) ---------- */
export const CAR = {
  car(c = '#ff6d57') { const m = new Model(); m.box(-9, -4.4, 1.6, 9, 4.4, 5.4, M(c, { tex: (x, y, z, nx) => nx > .9 && z > 3 && z < 4.6 && abs(y) > 2.4 ? r.amber : nx < -.9 && z > 3 && z < 4.6 && abs(y) > 2.4 ? C.red.r : undefined })); m.box(-6, -3.8, 5.4, 4, 3.8, 9, M(c, { tex: (x, y, z, nx, ny, nz) => nz < .9 && z < 8.2 ? (abs(x + 1) < .6 ? undefined : r.dglass) : undefined })); for (const x of [-5.5, 5.5]) for (const s of [-1, 1]) m.cyl('y', x, 1.8, 1.9, s * 4.4 - .5, s * 4.4 + .5, C.rubber); return m; },
  bus() { const m = new Model(); m.box(-17, -5, 2, 17, 5, 15, M('#ffc93a', { tex: (x, y, z, nx, ny, nz) => { if (nz > .9) return r.white; if (z > 7 && z < 12.6) return abs(nx) > .9 ? r.dglass : mod(x + 17, 7) < 1 ? undefined : r.glass; if (z < 4) return r.ink; if (nx > .9 && z > 4.5 && z < 6 && abs(y) > 3) return r.amber; } })); for (const x of [-10, 10]) for (const s of [-1, 1]) m.cyl('y', x, 2.4, 2.4, s * 5 - .5, s * 5 + .5, C.rubber); return m; },
  /** navette du parking : courte et bleue, puis longue */
  shuttle(long = true) { const m = new Model(), a = long ? 18 : 12, h = long ? 15.6 : 13.4; m.box(-a, -5, 2, a, 5, h, M('#f4f7fb', { tex: (x, y, z, nx, _ny, nz) => { if (nz > .9) return Math.abs(y) < 2.4 && mod(x, 12) < 7 ? S(r.steel, 1) : undefined; if (z < 3.4) return r.ink; if (z > 6.6 && z < h - 2.4) return Math.abs(nx) > .9 ? r.dglass : mod(x + a, 6) < 1 ? undefined : r.glass; if (z < 6) return C.blue.r; if (z > h - 1.2) return C.blue.r; if (nx > .9 && Math.abs(y) > 3) return r.amber; } })); for (const x of [-a * .6, a * .6]) for (const s of [-1, 1]) m.cyl('y', x, 2.3, 2.3, s * 5 - .5, s * 5 + .5, C.rubber); return m; },
  /** car de touristes : haut, rouge corail et jaune, avec ses valises sur le toit */
  coach() { const m = new Model(), red = M('#ff5f6d', { tex: (x, y, z, nx, _ny, nz) => { if (nz > .9) return Math.abs(y) < 3 && mod(x, 14) < 9 ? r.white : undefined; if (z < 3.6) return r.ink; if (nx > .9) return z > 8 && z < 17 ? (z > 15.4 ? r.amber : r.dglass) : z > 4.6 && z < 6.2 && Math.abs(y) > 3 ? r.amber : undefined; if (z > 10 && z < 17) return mod(x + 22, 7.2) < 1 ? r.white : mod(x + z, 18) < 3 ? r.glassL : r.glass; const v = z - 5.6 - Math.sin(x * .16) * 1.6; return v > 0 && v < 1.8 ? r.yellow : v >= 1.8 && v < 3 ? r.white : undefined; } }); m.box(-21, -5.4, 2, 21, 5.4, 18.6, red); m.box(-15, -3.4, 18.6, 3, 3.4, 19.4, C.dark); [C.yellow, C.teal, C.plum, C.blue].forEach((c, i) => m.box(-14 + i * 4.2, -2.8, 19.4, -10.6 + i * 4.2, 2.8, 22 + i % 2 * 1.4, c)); m.box(19.6, 5.4, 11, 21.4, 7, 15, C.dark); for (const x of [-13.5, 12.5]) for (const s of [-1, 1]) m.cyl('y', x, 2.7, 2.7, s * 5.4 - .5, s * 5.4 + .5, C.rubber); return m; },
  tug() { const m = new Model(); m.box(-6, -3.6, 1.4, 6, 3.6, 5, C.yellow); m.box(-5, -3.2, 5, 0, 3.2, 10, M('#ffc93a', { tex: (x, y, z, nx, ny, nz) => nz < .9 && z < 9 ? r.dglass : undefined })); m.box(-3.4, -.8, 10, -1.8, .8, 11.4, C.lampOn); for (const x of [-3.6, 3.6]) for (const s of [-1, 1]) m.cyl('y', x, 1.7, 1.7, s * 3.6 - .5, s * 3.6 + .5, C.rubber); return m; },
  cart(k = 0) { const m = new Model(), c = [C.coral, C.blue, C.plum, C.woodD, C.teal, C.yellow]; m.box(-6, -3.6, 1.6, 6, 3.6, 3, C.steel); for (let i = 0; i < 3; i++) m.box(-5 + i * 3.6, -3, 3, -2 + i * 3.6, 3, 6.4 + (i * 7 + k * 3) % 3, c[(i + k * 2) % 6]!); for (const x of [-4, 4]) for (const s of [-1, 1]) m.cyl('y', x, 1.3, 1.3, s * 3.6 - .4, s * 3.6 + .4, C.rubber); return m; },
  fuel() { const m = new Model(); m.box(-15, -4.4, 2, 7, 4.4, 4, C.dark); m.cyl('x', 0, 8.6, 4.6, -15, 5, M('#f8f6f1', { tex: (x) => x > -7 && x < -3 ? r.coral : undefined })); m.box(7, -4.4, 1.8, 14, 4.4, 11, M('#1fb3a7', { tex: (x, y, z, nx, ny, nz) => nz < .9 && z > 6 && z < 10 ? r.dglass : undefined })); for (const x of [-10, -5, 10]) for (const s of [-1, 1]) m.cyl('y', x, 2, 2, s * 4.4 - .5, s * 4.4 + .5, C.rubber); return m; }
};


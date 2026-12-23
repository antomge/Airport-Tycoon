import { PLANS } from '../src/scene/routes.ts';
import { VEE } from '../src/scene/plans/international.ts';
import type { ElementId } from '../src/sim/types.ts';
import { A, tone } from './decor.ts';
import { hash, M, Model, ramp, S, type Mat, type Tex } from './engine.ts';
import { belts, lamp, mast, mat, rope, turned, vending, type Stage } from './kit.ts';
import { C, mod, P, r, sign } from './props.ts';
import { cafeShop, coffeeShop, deck, flag, glassWall, jetGear, neon, pressShop, row, small, souvenirsShop, tank, tourismGear, trolley, turbopropGear, type Tint } from './stages-national.ts';

/** Décors de l'international : améthyste, blanc et or, et l'orange du soleil levant. */
const { floor, abs, PI, cos, sin, atan2, hypot, SQRT1_2 } = Math;
const main = A('main', '#7a5cf0'), violet = main.r, V: Tint = { mat: main, hex: '#7a5cf0', role: 'main' }, sun = A('seat', '#ffab4a'), gold = M('#f7c245'), pearl = M('#f8f6fd');
const gilt = ramp('#f0c463', { glow: '#ffd98a' }), go = ramp('#4cc26a', { glow: '#7dffa0' }), flash = M('#fff3c4', { glow: '#fff6d8', u: 1, ns: 1 });

/* ---------- lettres lumineuses ---------- */
const FONT: Record<string, string[]> = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'], B: ['###.', '#..#', '###.', '#..#', '###.'], D: ['###.', '#..#', '#..#', '#..#', '###.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'], G: ['.###', '#...', '#.##', '#..#', '.###'], I: ['#', '#', '#', '#', '#'], K: ['#..#', '#.#.', '##..', '#.#.', '#..#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'], P: ['###.', '#..#', '###.', '#...', '#...'], R: ['###.', '#..#', '###.', '#.#.', '#..#'], S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#..#', '#..#', '#..#', '#..#', '.##.'], Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], H: ['#..#', '#..#', '####', '#..#', '#..#'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'], L: ['#..', '#..', '#..', '#..', '###'], 1: ['.#', '##', '.#', '.#', '.#'], ' ': ['.', '.', '.', '.', '.'],
};
const letters = (text: string): string[] => [0, 1, 2, 3, 4].map((k) => [...text].map((c) => FONT[c]![k]!).join('.'));
export const wide = (text: string): number => letters(text)[0]!.length;
/** `k` : pixels par point ; `u` : position le long de la façade, en pixels d'écran */
export const text = (t: string, u0: number, z0: number, c: number, k = 1) => { const rows = letters(t); return (u: number, z: number): number | undefined => rows[floor(5 - (z - z0) / k)]?.[floor((u - u0) / k)] === '#' ? c : undefined; };

/* ---------- mobilier de face ---------- */
/** bloc tourné de 45°, face à celui qui regarde : `u` va de gauche à droite en pixels d'écran, `w` vers l'avant en unités */
const face = (m: Model, u0: number, u1: number, w0: number, w1: number, z0: number, z1: number, mt: Mat) => { const p = (u: number, w: number): [number, number] => [u / 2 + w * SQRT1_2, -u / 2 + w * SQRT1_2]; return m.ext('z', [p(u0, w0), p(u1, w0), p(u1, w1), p(u0, w1)], z0, z1, mt); };
/** texture d'une façade de face : reçoit (u, z), et seulement devant */
const front = (f: (u: number, z: number) => number | undefined, top?: (u: number) => number | undefined): Tex => (x, y, z, nx, ny, nz) => nx + ny > 1.3 ? f(x - y, z) : nz > .9 ? top?.(x - y) : undefined;

const screen = M('#26395c', { glow: '#2d4a78' });
/** tableau des vols de face */
const flights = (m: Model, w: number, h: number, z: number) => {
  for (const u of [-w / 2 + 2, w / 2 - 3]) face(m, u, u + 1.4, -.6, .6, 0, z, C.steel);
  face(m, -w / 2, w / 2, -.8, .8, z, z + h, { ...screen, tex: front((u, k) => { const x = u + w / 2, l = floor((z + h - k - 1.4) / 2.4), q = mod(z + h - k - 1.4, 2.4); if (l < 0 || q > 1.2 || k < z + 1.4 || x < 1.6 || x > w - 1.6) return undefined; if (l === 0) return x < w * .5 ? r.amber : undefined; return x > w - 6 ? (l % 3 === 1 ? ramp('#ff8a70', { glow: '#ff8a70' }) : ramp('#7ee29a', { glow: '#7ee29a' })) : hash(floor(x / 1.4), l * 7) > .3 && x < w - 8 ? r.txt : undefined; }) });
};

/** conteneur à bagages d'avion : une caisse au pan coupé */
export const crate = (m: Model, x: number, y: number, c: Mat) => m.at(x, y, 0, (q) => { q.ext('x', [[-4, 1.4], [4, 1.4], [4, 9], [-1.4, 9], [-4, 6]], -4, 4, M('#dfe3ee', { tex: (a, _b, z, nx, _ny, nz) => nz > .9 ? undefined : z > 3.4 && z < 5.4 ? c.r : nx > .9 ? undefined : mod(a, 4) < .7 ? r.steel : undefined })); q.box(-4.6, -4.6, .4, 4.6, 4.6, 1.4, C.dark); });

/* ---------- duty free ---------- */
export const BOTTLES = ['#ff8fb8', '#ffd257', '#b79bff', '#7fe3d8', '#ff9d6b', '#f4f0ff'].map((c) => ramp(c, { glow: c }));
/** étagère rétroéclairée, garnie de flacons */
export const shelves = (w: number, h: number): Mat => M('#fff6e0', { glow: '#ffe9b8', tex: (x, _y, z, _nx, ny) => {
  if (ny < .9 || x < 1 || x > w - 1 || z < 2.4) return gilt;
  const k = mod(z - 2.4, 6), q = floor(x / 3.4), tall = 2.2 + hash(q, floor((z - 2.4) / 6)) * 2.4;
  return k < .9 ? gilt : mod(x, 3.4) > .9 && k < .9 + tall ? BOTTLES[floor(hash(q + 3, floor((z - 2.4) / 6) * 5) * 6)] : z > h - 1 ? gilt : undefined;
} });
/** flacon géant, bouchon doré */
export const perfume = (m: Model, c: string, s = 1) => { m.box(-3.4 * s, -2.2 * s, 0, 3.4 * s, 2.2 * s, 8 * s, M(c, { glow: c, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 2.4 * s && z < 5.4 * s && abs(x) < 2 * s ? r.white : z > 6.8 * s ? S(ramp(c, { glow: c }), 1) : undefined })); m.box(-1.2 * s, -1.2 * s, 8 * s, 1.2 * s, 1.2 * s, 9.6 * s, C.white); m.box(-1.8 * s, -1.8 * s, 9.6 * s, 1.8 * s, 1.8 * s, 12.4 * s, gold); };
/** présentoir rond : plateau blanc, flacons et lumière */
const island = (m: Model, x: number, y: number, k: number) => m.at(x, y, 0, (q) => { q.cyl('z', 0, 0, 4.4, 0, 5, M('#fffaf0', { tex: (_x, _y, z) => z < 1.2 ? violet : undefined })); q.cyl('z', 0, 0, 5, 5, 6, M('#f7c245')); for (let i = 0; i < 5; i++) { const a = i * 1.257 + k; q.box(cos(a) * 3 - .9, sin(a) * 3 - .9, 6, cos(a) * 3 + .9, sin(a) * 3 + .9, 8.4 + (i + k) % 3, M(['#ff8fb8', '#ffd257', '#b79bff', '#7fe3d8', '#ff9d6b'][(i + k) % 5]!, { glow: ['#ff8fb8', '#ffd257', '#b79bff', '#7fe3d8', '#ff9d6b'][(i + k) % 5]! })); } });
/** lustre : des anneaux de lumière */
export const chandelier = (m: Model, z: number, s = 1) => { m.cyl('z', 0, 0, 5 * s, z, z + 1.2, M('#f7c245', { tex: (x, y) => mod(atan2(y, x) * 3, 1) < .5 ? flash.r : undefined })); m.ell(0, 0, z - .8, 2.4 * s, 2.4 * s, 2.4 * s, flash); };

/* ---------- parking ---------- */
/** rampe en colimaçon : la bande sombre monte en spirale */
export const helix = (m: Model, h: number, R = 13, hue = violet) => {
  m.cyl('z', 0, 0, R, 0, h, M('#f8f6fd', { tex: (x, y, _z, _nx, _ny, nz) => nz < .9 ? undefined : hypot(x, y) > R - 1.6 ? undefined : hypot(x, y) < 4 ? hue : ramp('#7c879c') }));
  const p = m.p.at(-1)!, turn: Tex = (x, y, z, _nx, _ny, nz) => { if (nz > .9) return hypot(x, y) > R - 1.6 ? undefined : hypot(x, y) < 4 ? hue : mod(atan2(y, x) * 4, 2) < .5 ? r.yellow : ramp('#7c879c'); const k = mod(z - (atan2(y, x) + PI) / PI * 12, 12); return k < 4 ? (mod(atan2(y, x) * 8, 4) < .8 ? r.steel : S(r.dark, -1)) : k < 5.4 ? hue : undefined; };
  p.m = { ...p.m, tex: turn };
};

/** voyageurs du monde entier : la mappemonde lumineuse au-dessus de la douane */
const WORLD = ['..###...##.######...', '.####..#############', '..##...###.######.#.', '..#....####..##..#..', '...##...##....#.....', '...##...##.......##.', '...#.....#.......##.'];

const wideStands = PLANS.international.stands.filter((s) => s.plane === 'widebody');
const stand = (p: string) => PLANS.international.stands.filter((s) => s.plane === p);

export const international: Partial<Record<ElementId, Stage>> = {
  // Parking à étages, au sud-est, et gare routière le long du boulevard
  parking: (m, st) => {
    m.at(146, 209, 0, (q) => { // abri de la navette, derrière la file
      if (st === 1) { q.box(2, 2, 0, 3, 3, 14, C.dark); q.box(-1, 1.6, 13, 6, 3.4, 20, { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && x > .4 && x < 4.6 && z > 14.6 && z < 18.4 ? r.white : undefined }); q.box(12, 2, 2.2, 26, 5, 3.4, C.wood); for (const x of [13, 24]) q.box(x, 2.4, 0, x + 1, 4.6, 2.2, C.dark); return; }
      const w = st >= 4 ? 52 : 40;
      q.box(1, 0, 0, w - 1, 1, 13, glassWall(10)); q.box(6, 1.6, 2.4, 24, 4, 3.6, C.wood); q.lamp(20, 8, 11, 36);
      if (st < 4) q.box(-1, -1, 13, w + 1, 7, 14.8, main); else for (let i = 0; i < 4; i++) q.ext('y', Array.from({ length: 7 }, (_, k): [number, number] => [i * 13 + 6.5 + 6.6 * cos(PI * k / 6), 13 + 4.6 * sin(PI * k / 6)]), -1, 7, M('#fbfaff', { tex: (x, _y, z, _nx, ny) => ny > .9 && hypot((x - i * 13 - 6.5) / 6.6, (z - 13) / 4.6) > .62 ? violet : ny > .9 ? r.glassL : undefined }));
      for (const x of [1, w - 2]) q.box(x, 5, 0, x + 1, 6, 13, C.steel);
      if (st >= 3) q.at(28, 1, 4, (d) => P.board(d, 10, 8));
      if (st >= 5) q.box(9, 5, 17.4, 9 + wide('BUS') + 6, 6.4, 26.4, A('main', '#7a5cf0', { glow: '#7a5cf0', tex: (x, _y, z, _nx, ny) => ny > .9 ? text('BUS', 12, 19.6, r.white)(x, z) : undefined }));
    });
    if (st >= 3) m.at(64, 203, 0, (q) => { // quais de la gare routière
      const w = st >= 5 ? 56 : 40;
      for (let x = 2; x < w; x += 17) q.box(x, 4, 0, x + 1.2, 5.2, 14, C.steel);
      q.box(-1, -2, 14, w + 1, 8, 15.6, M('#fbfaff', { tex: (x, _y, _z, _nx, ny, nz) => nz > .9 ? (mod(x, 14) > 3 && mod(x, 14) < 11 ? r.glassL : undefined) : ny > .9 ? violet : undefined })); q.lamp(20, 8, 11, 40);
      for (let i = 0; i < (st >= 5 ? 3 : 2); i++) q.at(8 + i * 17, 5.4, 15.6, (d) => d.box(0, 0, 0, 8, 1.4, 8, M('#ffc93a', { glow: '#ffd257', tex: (x, _y, z, _nx, ny) => ny > .9 ? text('ABD'[i]!, 2.6, 1.6, r.ink)(x, z) : undefined })));
    });
    m.at(147.6, 215, 0, (q) => { q.box(-1.6, -1.6, 0, 1.6, 1.6, 9, { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 5 && z < 8 && abs(x) < 1 ? r.txt : undefined }); q.box(-2, -2, 9, 2, 2, 10.4, C.white); });
    m.at(202, 146, 0, (q) => { const h = 8 + st * 3; q.box(-1, -1, 0, 1, 1, h, C.dark); q.box(-6, -1.4, h, 6, 1.4, h + 13, A('main', '#7a5cf0', { glow: '#7a5cf0', tex: (x, _y, z, _nx, ny) => { const u = floor(x + 3), v = floor(z - h - 2); return ny > .9 && u >= 0 && u < 6 && v >= 0 && v < 9 && (u < 2 || (v > 2 && u < 5 && (v < 5 || v > 6)) || (u > 3 && v > 3 && v < 8)) ? r.white : undefined; } })); });
    const lines = (y0: number, y1: number, x1 = 299) => m.box(208, y0, 0, x1, y1, .3, M('#66738c', { ns: 1, hl: 0, o: 0, tex: (x) => mod(x - 208, 13) < 1.1 ? r.white : undefined }));
    if (st < 3) {
      for (const y of [66, 96, 130]) lines(y, y + 18, y > 90 ? 299 : 300);
      row(m, 208, 75, 0, 7, 2, [0, .35, .8][st]!); row(m, 208, 105, 0, 7, 5, [0, .5, .85][st]!); row(m, 208, 139, 0, 7, 9, [0, .3, .75][st]!);
      if (st === 2) for (const [x, v] of [[221, 0], [247, 3], [273, 1]] as const) m.at(x, 90, 0, (q) => { q.box(-7, -1.6, 0, 7, 1.6, 1.4, pearl); q.at(0, 0, 1, (d) => P.tree(d, .6, v)); });
      m.at(298, 122, 0, (q) => { q.box(-3, -3, 0, 3, 3, 9, M('#f8f6fd', { tex: (_x, _y, z, nx, ny) => (nx > .9 || ny > .9) && z > 4 && z < 8 ? r.glass : undefined })); q.box(-4, -4, 9, 4, 4, 10.4, main); q.box(-.6, -14, 4, .6, -3, 5.2, M('#f8f6f1', { tex: (_x, y) => mod(y, 4) < 2 ? r.coral : undefined })); });
    } else {
      // des plateaux en retrait, desservis par la rampe en colimaçon à l'angle
      const levels = st - 1, x0 = 210, x1 = 282;
      lines(66, 82); row(m, 208, 74, 0, 7, 2, .8);
      row(m, x0 + 1, 139, 0, 5, 5, .85);
      for (let i = 1; i <= levels; i++) {
        const z = i * 12, y0 = 88 + (i > 2 ? 22 : 0);
        for (const x of [x0 + 1, x0 + 34, x1 - 3]) for (const y of [y0 + 1, 145]) m.box(x, y, z - 12, x + 2, y + 2, z - 2, pearl);
        deck(m, x0, y0, x1, 148, z, violet);
        row(m, x0 + 1, 139, z, 5, 3 + i, i === levels ? .6 : .85); if (i < 3 && i === levels || st === 3) row(m, x0 + 1, 97, z, 5, 8 + i, .7);
      }
      m.at(293, 141, 0, (q) => helix(q, levels * 12 + 4));
      if (st >= 4) m.at(216, 84, 0, (q) => { const h = levels * 12 + 8; q.box(-5, -4, 0, 5, 4, h, glassWall(5)); q.box(-6, -5, h, 6, 5, h + 2, st >= 5 ? gold : main); q.lamp(0, 6, 20, 30, [205, 190, 255], .8); });
      if (st >= 5) { // jardin suspendu et grande enseigne
        for (const [x, v] of [[218, 0], [234, 3], [250, 1], [266, 0]] as const) m.at(x, 116, levels * 12, (q) => { q.box(-6, -3, 0, 6, 3, 2, pearl); P.bush(q, v % 3); q.at(0, 0, 1, (d) => P.tree(d, .55, v)); });
        m.at(293, 141, levels * 12 + 4, (q) => { q.cyl('z', 0, 0, 1, 0, 8, C.steel); q.at(0, 0, 8, (d) => face(d, -8, 8, -1, 1, 0, 15, A('main', '#7a5cf0', { glow: '#8d70ff', tex: front((u, z) => { const a = floor(u + 4), b = floor(z - 3); return a >= 0 && a < 8 && b >= 0 && b < 10 && (a < 3 || (b > 2 && b < 5) || (b > 7) || (a > 5 && b > 2)) && !(a > 6 && (b === 3 || b === 9)) ? r.white : undefined; }) }))); });
        m.box(x0 + 4, 147.6, 23, x0 + 10 + 2 * wide('PARKING'), 149, 37, A('main', '#7a5cf0', { glow: '#7a5cf0', tex: (x, _y, z, _nx, ny) => ny > .9 ? (z < 24 || z > 36 ? gilt : text('PARKING', x0 + 7, 25, r.white, 2)(x, z)) : undefined }));
      }
    }
    m.lamp(250, 110, 14, 64, [255, 236, 200], .7);
  },

  checkin: (m, st) => m.at(128, 100, 1, (q) => {
    const desk = (x: number, w: number) => q.at(x, 0, 0, (d) => {
      d.box(0, 0, 0, w, 6, 7, M('#f8f6fd', { tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? violet : ny > .9 && z < 5.8 ? gilt : undefined }));
      d.box(-.5, -.5, 7, w + .5, 6.6, 8.2, st >= 4 ? C.white : C.wood); d.box(w - 5.4, 1.5, 8.2, w - 1.4, 2.6, 11.8, C.ink);
      d.box(w, 0, 0, w + 5, 6, 2.4, M('#59667f', { tex: (a, b, _z, _nx, _ny, nz) => nz > .9 && b > 1 && b < 5 ? S(ramp('#414c63'), mod(a, 3) < 1 ? 1 : 0) : undefined }));
      if (st >= 3) { d.box(1, 1, 8.2, 1.8, 1.8, 13, C.steel); d.box(0, .8, 13, w - 1, 2, 17.4, M('#26395c', { glow: '#5a4ab0', tex: (a, _b, z, _nx, ny) => ny > .9 && z > 14.4 && z < 16.4 && mod(a, 2.4) < 1.6 ? r.amber : undefined })); }
    });
    const kiosk = (x: number, y: number) => q.at(x, y, 0, (d) => { d.box(0, 0, 0, 4, 3.4, 10, main); d.box(.5, 3.4, 5, 3.5, 3.8, 9.2, C.screen); d.box(.4, 3.4, 3, 3.6, 5, 3.8, C.white); });
    for (const x of st === 1 ? [8] : st === 2 ? [8, 30] : [4, 18, 32]) desk(x, 9);
    if (st >= 2) { kiosk(36, 13); kiosk(42, 13); }
    if (st >= 3) q.box(10, 7, 0, 32, 28, .4, mat('soft', '#cfc2fb'));
    if (st >= 4) { kiosk(36, 22); kiosk(42, 22); rope(q, [[21.6, 13], [21.6, 22]]); }
    if (st >= 5) { // portique doré et deuxième rangée de bornes
      q.box(1, -3.4, 0, 2.4, -2, 25, gold); q.box(46, -3.4, 0, 47.4, -2, 25, gold);
      q.box(0, -3.6, 20, 48.4, -1.8, 29, A('main', '#7a5cf0', { glow: '#7a5cf0', tex: (x, _y, z, _nx, ny) => ny > .9 ? (z < 21 || z > 28 ? gilt : (x < 14 || x > 34 ? (mod(x, 4) < 2.4 && z > 23.4 && z < 26.6 ? r.white : undefined) : undefined)) : undefined }));
      q.box(15, -1.8, 16, 33, -.8, 32, sign('#ffc93a', '#35435f', 'plane', 15, 16, 18, 16));
      q.at(6, 16, 0, P.plant); q.at(6, 26, 0, P.plant);
    }
    q.lamp(22, 14, 16, 48);
  }),

  // On y marche vers l'ouest : le tapis longe le portique, tout est tourné d'un quart
  security: (m, st) => {
    const lane = (y: number) => {
      turned(m, 114, y, 1, P.scanner); turned(m, 122, y + 8.6, 1, P.arch);
      if (st >= 3) { m.box(122, y + 7, 20, 126, y + 22, 25, M('#4cc26a', { glow: '#7dffa0', tex: (_x, b, z, nx) => nx > .9 && z > 21.6 && z < 23.4 && mod(b, 3) < 2 ? r.white : undefined })); m.box(127, y + 9, 1, 137, y + 21, 1.4, mat('soft', '#cfc2fb')); }
    };
    if (st === 1) { turned(m, 122, 65.6, 1, P.arch); m.at(117, 57, 1, (d) => { d.box(0, 0, 0, 14, 6, 6, C.wood); d.at(5, 3, 6, (b) => P.suitcase(b, C.coral)); }); } else lane(57);
    if (st >= 4) lane(79.4);
    if (st >= 5) {
      m.box(130, 52, 1, 154, 53, 11, glassWall(6)); m.at(160, 54, 1, (d) => { d.box(0, 0, 0, 12, 5, 7, main); d.box(-.5, -.5, 7, 12.5, 5.5, 8, C.white); for (const x of [1, 6.4]) d.box(x, 1, 8, x + 4.4, 2, 12, C.screen); });
      for (const y of [57, 79.4]) m.box(121.6, y + 7, 25, 126.4, y + 22, 26, neon('#7dffa0'));
      m.at(112, 60, 1, P.plant);
    }
    m.lamp(126, 72, 16, 42, [215, 225, 255], .8);
  },

  // Rangée de guérites de face, au milieu du terminal : départs à droite, arrivées à gauche
  customs: (m, st) => m.at(80, 80, 1, (q) => {
    const booth = (u: number, w = 16) => {
      face(q, u - w / 2, u + w / 2, 1, 3.6, 0, 7, { ...pearl, tex: front((a, z) => z < 5 ? (abs(a - u) < 2.6 && z > 1 ? gilt : violet) : undefined) });
      face(q, u - w / 2 - .6, u + w / 2 + .6, .6, 4.2, 7, 8, st >= 4 ? gold : C.white);
      for (const a of [u - w / 2, u + w / 2 - 1.4]) face(q, a, a + 1.4, -5, 3, 0, 15, pearl);
      face(q, u - w / 2, u + w / 2, -5.6, -5, 0, 15, { ...pearl, tex: front((_a, z) => z > 6 && z < 13 ? r.glass : undefined) });
      face(q, u - w / 2 - 1.4, u + w / 2 + 1.4, -6, 4, 15, 17, { ...main, tex: front((_a, z) => z < 15.8 ? gilt : undefined, () => violet) });
    };
    const lit = (u: number, on: boolean) => face(q, u - 7, u + 7, -1, .6, 15, 20.4, M(on ? '#4cc26a' : '#5a6b8c', { glow: on ? '#7dffa0' : '#6f86c8', tex: front((a, z) => { const k = a - u; return z > 16 && z < 19.6 && (abs(k) < 1 || abs(abs(k) - (19.6 - z)) < .9) ? r.white : undefined; }) }));
    const pane = (a: number, b: number) => face(q, a, b, -.6, .6, 0, 11, A('tint', '#cbc6fa', { ns: 1, glow: '#9a82f0', tex: front((u, z) => z < 1.4 || z > 10 || mod(u, 10) < 1 ? r.white : mod(u + z, 23) < 4 ? r.glassL : undefined) }));
    booth(0);
    if (st === 1) { for (const s of [-1, 1]) for (const u of [20, 30, 40, 52]) face(q, s * u - .8, s * u + .8, -.6, .6, 0, 7, gold); for (const s of [-1, 1]) face(q, Math.min(s * 20, s * 52), Math.max(s * 20, s * 52), -.2, .3, 5, 6, C.coral); }
    if (st >= 2) { booth(26); booth(-26); }
    if (st === 2) { pane(35, 48); pane(-48, -35); }
    if (st >= 3) { lit(13, true); lit(-13, true); for (const s of [-1, 1]) face(q, s * 13 - 4.6, s * 13 + 4.6, -9, 11, 0, .4, mat('soft', '#cfc2fb')); pane(st >= 4 ? 60 : 35, 65); pane(-65, st >= 4 ? -60 : -35); }
    if (st >= 4) for (const s of [-1, 1]) { // sas automatiques
      for (const u of [37, 45, 53]) face(q, s * u - 1.4, s * u + 1.4, -4, 4, 0, 8, { ...pearl, tex: front((_a, z) => z > 5 && z < 6.6 ? go : undefined) });
      for (const u of [41, 49]) face(q, s * u - 2.6, s * u + 2.6, -.4, .4, 1, 7, M('#a9def4', { glow: '#7dffa0', ns: 1 }));
      face(q, s * 45 - 10, s * 45 + 10, -.6, .8, 13, 18, { ...main, tex: front((u, z) => z > 14.4 && z < 16.6 && mod(u, 4) < 2.6 && abs(u - s * 45) < 8 ? r.white : undefined) });
      for (const u of [36.4, 53.6]) face(q, s * u - .6, s * u + .6, -.4, .4, 8, 13, C.steel);
      lit(26 * s, false);
    }
    if (st >= 5) { // mappemonde de lumière au-dessus de la guérite centrale
      face(q, -15, 15, -4.6, -3, 17, 29, A('deep', '#4b34ab', { glow: '#4b34ab', tex: front((u, z) => z < 18 || z > 28 || abs(u) > 14 ? gilt : WORLD[floor(27 - z)]?.[floor(u + 10)] === '#' ? ramp('#ffd98a', { glow: '#ffe4a0' }) : undefined) }));
      for (const s of [-1, 1]) { face(q, s * 60 - 3, s * 60 + 3, 2, 6, 0, 3, gold); q.at(s * 30 + 3, -s * 30 + 3, 3, (d) => { d.ell(0, 0, 3, 2.6, 2.6, 4, C.leaf); d.ell(0, 0, 6.4, 1.8, 1.8, 2.2, C.pink); }); }
    }
    q.lamp(6, 6, 16, 50, [225, 214, 255], .45);
  }),

  // Le salon sous l'arche : embarquement au centre, sièges de part et d'autre
  gate: (m, st) => {
    const seats = (y: number, n: number, c: Mat, turn = false) => (turn ? turned(m, y, 60, 1, (d) => P.seats(d, n, c)) : m.at(60, y, 1, (d) => P.seats(d, n, c)));
    seats(13, st >= 2 ? 5 : 3, st >= 3 ? sun : C.steel);
    if (st >= 2) seats(13, 5, st >= 3 ? sun : C.steel, true);
    if (st >= 3) { seats(23, 5, main); seats(23, 5, main, true); }
    m.at(44, 44, 1, (q) => {
      const podium = (u: number) => { face(q, u - 5, u + 5, -2, 2, 0, 7, { ...pearl, tex: front((_a, z) => z < 5 ? violet : undefined) }); face(q, u - 5.6, u + 5.6, -2.4, 2.4, 7, 8, C.white); face(q, u - 2, u + 2, -.6, .4, 8, 11.6, C.ink); };
      podium(-14); if (st >= 2) podium(14);
      if (st >= 3) face(q, -9, 9, -12, 14, 0, .4, mat('soft', '#cfc2fb'));
      if (st >= 5) { for (const u of [-9, 0, 9]) face(q, u - 1, u + 1, -3, 3, 0, 8, { ...pearl, tex: front((_a, z) => z > 5.4 ? go : undefined) }); }
    });
    if (st >= 2) for (const s of st >= 4 ? [-1, 1] : [1]) m.at(35 + s * 17, 35 - s * 17, 1, (q) => flights(q, st >= 4 ? 26 : 18, st >= 4 ? 13 : 9, st >= 4 ? 9 : 7));
    if (st >= 3) for (const [x, y] of [[92, 13], [13, 92]] as const) m.at(x, y, 1, P.plant);
    if (st >= 4) { m.box(58, 10, 1, 90, 32, 1.4, mat('main', '#8a70f2')); m.box(10, 58, 1, 32, 90, 1.4, mat('main', '#8a70f2')); }
    if (st >= 5) { // l'avion doré suspendu sous l'arche
      m.at(38, 38, 57, (q) => {
        const p = (u: number, w: number, z: number): [number, number, number] => [u / 2 + w * SQRT1_2, -u / 2 + w * SQRT1_2, z];
        q.slab([p(-30, 0, 1), p(-30, 4, 1), p(0, 9, 0), p(30, 4, 1), p(30, 0, 1), p(0, -1, 0)], [0, 0, 1.4], gold); q.slab([p(-26, 1, 11), p(-26, 5, 11), p(26, 5, 11), p(26, 1, 11)], [0, 0, 1.2], gold);
        for (const u of [-18, -9, 9, 18]) face(q, u - .4, u + .4, 2, 3, 1, 11, C.white);
        q.ell(0, 0, 4, 6, 6, 6, M('#f7c245')); q.ell(4, 4, 4, 4.6, 4.6, 5, C.white); q.ell(7.4, 7.4, 4, 2, 2, 2, C.red);
        q.slab([p(-9, 11.6, 13), p(-6.4, 11.6, 14), p(9, 11.6, -5), p(6.4, 11.6, -6)], [.4, .4, 0], C.woodD); for (const u of [-8, 8]) { face(q, u - .5, u + .5, 5, 6, -4, 1, C.dark); q.ell(u / 2 + 4, -u / 2 + 4, -4.6, 1.6, 1.6, 2, C.ink); } q.slab([p(-9, -11, 3), p(9, -11, 3), p(9, -8, 3), p(-9, -8, 3)], [0, 0, 1], gold); q.slab([p(-.6, -12, 3), p(.6, -12, 3), p(.6, -7, 3), p(-.6, -7, 3)], [0, 0, 7], C.coral);
        for (const u of [-16, 16]) face(q, u - .3, u + .3, 3, 3.4, 12, 25, C.white);
        q.lamp(6, 6, 2, 30, [255, 220, 150], .9);
      });
    }
    m.lamp(76, 22, 16, 36, [255, 214, 160], .5); m.lamp(22, 76, 16, 36, [255, 214, 160], .5);
    if (st === 1) m.at(38, 38, 1, (q) => { face(q, -1, 1, -.5, .5, 0, 15, C.dark); face(q, -8, 8, -.8, .8, 15, 26, M('#ffc93a', { glow: '#ffd76a', tex: front(text('A1', -3, 18, r.ink)) })); });
  },

  baggage: (m, st) => m.at(-98, 122, 0, (q) => {
    const w = st >= 2 ? 58 : 34, top = st >= 4 ? 24 : 18;
    q.at(4, 30, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < (st >= 2 ? 6 : 3); i++) d.at(5 + i * 8, 4.4, 5, (b) => P.suitcase(b, [C.coral, C.blue, C.yellow, C.plum, C.teal, C.woodD][i])); });
    if (st >= 3) q.at(4, 12, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < 5; i++) d.at(8 + i * 9, 4.4, 5, (b) => P.suitcase(b, [C.teal, C.coral, C.woodD, C.blue, C.yellow][i])); });
    for (const x of [0, w - 1.6]) for (const y of [0, 41]) q.box(x, y, 0, x + 1.6, y + 1.6, top, C.steel);
    if (st < 3) q.box(-1, -1, top, w + 1, 18, top + 1.8, M('#b3bece', { tex: (x) => mod(x, 5) < 1 ? S(C.steel.r, -1) : undefined }));
    if (st >= 3) for (let i = 0; i < (st >= 4 ? 4 : 3); i++) { const k = (w + 2) / (st >= 4 ? 4 : 3), a = -1 + i * k; q.ext('y', Array.from({ length: 9 }, (_, j): [number, number] => [a + k / 2 + k / 2 * cos(PI * j / 8), top + 5.4 * sin(PI * j / 8)]), -3, st >= 4 ? 20 : 15, st >= 4 ? M('#fbfaff', { tex: (x, _y, z, _nx, ny, nz) => ny > .9 ? (hypot((x - a - k / 2) / k * 2, (z - top) / 5.4) > .66 ? violet : r.glass) : nz > .8 && mod(x - a, k) > k * .34 && mod(x - a, k) < k * .66 ? r.glassL : undefined }) : A('main', '#8a72f2', { tex: (x) => mod(x, 4) < 1 ? S(tone('main', '#8a72f2'), 1) : undefined })); }
    if (st >= 2) q.box(0, 0, 0, w, 1.4, top, st >= 4 ? glassWall(10) : M('#e4e0ee', { tex: (x) => mod(x, 6) < 1 ? C.steel.r : undefined }));
    if (st >= 4) for (const [x, y] of [[18, 27.4], [34, 9.4]] as const) q.at(x, y, 0, (d) => d.box(0, 0, 0, 11, 14, 15, M('#f8f6fd', { tex: (a, b, z, nx, ny) => nx > .9 && z > 5 && z < 11 && b > 2 && b < 12 ? r.dglass : ny > .9 && z > 9 && z < 12 && a > 2 && a < 9 ? go : z < 2 ? violet : undefined })));
    if (st >= 5) {
      for (const x of [9, 44]) q.at(x, 25.6, 0, (d) => { d.box(-3, -3, 0, 3, 3, 3, C.ink); d.cyl('z', 0, 0, 2, 3, 10, sun); d.ext('y', [[-1, 9], [1.6, 9], [-5, 18], [-7.6, 17]], -1.2, 1.2, sun); d.box(-9, -1.4, 11, -5.4, 1.4, 17, C.dark); d.ell(0, 0, 10, 2.4, 2.4, 2.4, C.ink); });
      for (const x of [17, 39]) q.box(x, 8, top + 4, x + 1.4, 9.4, top + 9, C.steel);
      q.box(16, 7.6, top + 8, 42, 9.6, top + 19, sign('#7a5cf0', '#f8f6f1', 'bag', 16, top + 8, 26, 11, 'main'));
      q.box(-1, 43, 0, w + 1, 44, 2.4, gold);
    }
    q.lamp(w / 2, 24, 12, 44, [255, 224, 170], .85);
  }),

  carousel: (m, st) => {
    m.at(57, 112, 1, (q) => {
      if (st === 1) { belts(q, 36, 22); q.box(8, 7.5, 4, 28, 14.5, 8, C.steel); } else P.carousel(q, 36, 22);
      if (st >= 5) for (const [x, y, a, b] of [[-1, -1, 37, 0], [-1, 22, 37, 23], [36, 0, 37, 22]] as const) q.box(x, y, 0, a, b, 5.2, gold);
    });
    if (st >= 3) m.at(57, 147, 1, (q) => { P.carousel(q, 36, 20); [C.coral, C.blue, C.yellow, C.plum].forEach((c, i) => q.at(6 + i * 8, 17, 4, (b) => P.suitcase(b, c))); });
    else m.at(59, 152, 1, (q) => { for (let i = 0; i < 1 + st; i++) q.at(i * 11, 0, 0, (d) => trolley(d, main)); });
    if (st >= 4) {
      turned(m, 51, 116, 1, (d) => { for (const x of [2, 31]) d.box(x, 0, 0, x + 1, 1, 13, C.steel); d.at(0, 0, 13, (e) => P.board(e, 34, 12)); });
      m.at(59, 174, 1, (q) => { for (let i = 0; i < 5; i++) q.at(i * 5, 0, 0, (d) => trolley(d, main)); });
      m.at(55, 140, 1, P.plant); m.at(92, 141, 1, P.plant);
    }
    if (st >= 5) {
      m.box(53, 135, 1, 106, 146, 1.4, mat('soft', '#cfc2fb')); m.box(94, 113, 1, 106, 135, 1.4, mat('soft', '#cfc2fb'));
      for (const y of [123, 157]) for (const x of [68, 82]) m.at(x, y, 21, lamp);
      m.at(98, 166, 1, (d) => { d.box(0, 0, 0, 5, 5, 11, main); d.box(.6, 5, 5, 4.4, 5.4, 10, C.screen); });
    }
    m.lamp(75, 123, 18, 46); if (st >= 3) m.lamp(75, 157, 18, 40);
  },

  vending: (m, st) => turned(m, 4, 118, 1, (q) => vending(q, st)),
  cafe: (m, st) => turned(m, 4, 143.5, 1, (q) => cafeShop(q, st, V)),
  press: (m, st) => turned(m, 4, 180.4, 1, (q) => pressShop(q, st, V)),
  coffee: (m, st) => m.at(118, 4, 1, (q) => coffeeShop(q, st, V)),
  souvenirs: (m, st) => m.at(236, 4, 1, (q) => souvenirsShop(q, st, V)),

  // La boutique qui brille : tout y est rétroéclairé
  dutyfree: (m, st) => m.at(160, 4, 1, (q) => {
    const w = [0, 24, 44, 54, 54, 54][st]!, h = [0, 14, 20, 20, 26, 26][st]!;
    q.at(st === 1 ? 14 : 0, 0, 0, (d) => { d.box(0, 0, 0, w, 2.4, h, shelves(w, h)); });
    q.box(14, 7, 0, 27, 11, 7, { ...pearl, tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? violet : ny > .9 ? gilt : undefined }); q.box(13.4, 6.4, 7, 27.6, 11.6, 8.2, st >= 3 ? gold : C.white); q.box(22, 8, 8.2, 25.6, 9.4, 11.6, C.ink); q.at(16, 9, 8.2, (d) => perfume(d, '#ff8fb8', .42));
    if (st >= 2) { island(q, 38, 14, 0); q.lamp(38, 16, 10, 24, [255, 230, 190], .8); }
    if (st >= 3) {
      island(q, 6, 17, 2); q.box(-1, 4, 0, 55, 27, .4, mat('soft', '#cfc2fb'));
      q.box(8, .4, h, 8 + wide('DUTY FREE') + 8, 2.2, h + 10, A('main', '#7a5cf0', { glow: '#7a5cf0', tex: (x, _y, z, _nx, ny) => ny > .9 ? (z < h + 1 || z > h + 9 ? gilt : text('DUTY FREE', 12, h + 2.6, ramp('#fff3c4', { glow: '#fff6d8' }))(x, z)) : undefined }));
      island(q, 49, 18, 1);
    }
    if (st >= 4) { for (const x of [2, 52]) q.at(x, 24, 0, (d) => { d.cyl('z', 0, 0, 1.6, 0, 20, M('#f7c245', { glow: '#ffdf8f' })); d.cyl('z', 0, 0, 2.4, 0, 2, C.white); d.at(0, 0, 20, (e) => perfume(e, x < 9 ? '#b79bff' : '#ff8fb8', .8)); }); q.box(2, 23.4, 18.6, 52, 24.6, 20.4, M('#f7c245', { glow: '#ffdf8f', tex: (x, _y, _z, _nx, ny) => ny > .9 && mod(x, 5) < 2 ? flash.r : undefined })); }
    if (st >= 5) {
      q.at(44, 6, 0, (d) => { d.box(-5, -3, 0, 5, 3, 3, C.white); d.at(0, 0, 3, (e) => perfume(e, '#ffb13d', 1.5)); d.lamp(0, 6, 12, 34, [255, 215, 140], .9); });
      for (const x of [12, 27, 42]) q.at(x, 14, 22, (d) => chandelier(d, 0));
      q.at(15, 21, 0, (d) => { d.cyl('z', 0, 0, 2.6, 0, 4, gold); for (const [z, R] of [[4, 2.4], [6, 1.7], [8, 1]] as const) d.cyl('z', 0, 0, R, z, z + 1.8, M('#ffe9a8', { glow: '#fff0b8' })); });
      for (const x of [3, 14, 26, 38, 50]) q.at(x, 3, 27, (d) => d.ell(0, 0, 0, 1.2, 1.2, 1.2, flash));
    }
    q.lamp(27, 14, 15, 30 + st * 6, [255, 224, 180], .85);
  }),

  // Au bout de la jetée, dans la rotonde de verre, face à la piste
  restaurant: (m, st) => m.at(VEE.drum.x, VEE.drum.y, 1, (q) => {
    const linen = st >= 4 ? M('#fffaf0') : C.white, table = (x: number, y: number, k: number) => q.at(x, y, 0, (d) => {
      d.cyl('z', 0, 0, .9, 0, 5, C.dark); d.cyl('z', 0, 0, 4.2, st >= 4 ? 2.4 : 5, 6.2, linen); d.box(-1.8, -1, 6.2, -.4, .4, 7, C.white); d.box(.8, .4, 6.2, 2.2, 1.6, 7, C.white);
      if (st >= 3) { d.cyl('z', 0, 0, .5, 6.2, 9, C.white); d.ell(0, 0, 9.6, .9, .9, 1.2, C.lampOn); }
      for (const a of [k, k + PI]) d.at(cos(a) * 6.4, sin(a) * 6.4, 0, (e) => { e.box(-1.7, -1.7, 0, 1.7, 1.7, 3.6, st >= 3 ? main : C.wood); });
    });
    // comptoir et cuisine
    q.box(-7, -5, 0, 8, -1, 7.4, st >= 3 ? { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 5.6 ? gilt : ny > .9 && mod(x, 5) < .8 ? S(violet, -1) : undefined } : M('#e0a468', { tex: (x, _y, z, _nx, ny) => ny > .9 && mod(x, 4) < 1 && z < 6 ? S(C.wood.r, -1) : undefined })); q.box(-7.6, -5.6, 7.4, 8.6, -.4, 8.6, C.white);
    q.box(-5, -4, 8.6, -1, -2, 12, C.steel); q.at(4, -3, 8.6, (d) => { d.cyl('z', 0, 0, 2, 0, .8, C.white); d.ell(0, 0, 1, 1.6, 1.6, 1.6, M('#f7c245')); });
    table(13, 16, .4); if (st >= 2) { table(18, -8, 1.8); table(0, 21, .2); }
    if (st >= 3) { table(21, 5, 1.2); table(6, -18, .6); q.cyl('z', 6, 4, 20, 0, .4, mat('soft', '#cfc2fb')); }
    if (st >= 2) q.at(9, 26.4, 0, (d) => { d.box(-.5, -.5, 0, .5, .5, 6, C.dark); });
    // l'enseigne, posée sur la couronne de verre
    if (st >= 2) q.at(19.6, 19.6, 34, (d) => { const s = st >= 4 ? 9 : 7; for (const u of [-4, 4]) face(d, u - .6, u + .6, -.5, .5, 0, 3, C.steel); face(d, -s, s, -.9, .9, 3, 3 + s * 2 - 1, M('#ff6d57', { glow: '#ff7a62', tex: front((u, z) => { const c = floor(u + 4.5), k = floor(3 + s - .5 + 4.5 - z); return ['#.#.#..##', '#.#.#..##', '#.#.#..##', '.###...##', '..#.....#', '..#.....#', '..#.....#', '..#.....#', '.........'][k]?.[c] === '#' ? r.white : z < 4 || z > 1 + s * 2 || abs(u) > s - 1 ? gilt : undefined; }) })); d.lamp(3, 3, 8, 30, [255, 190, 160], .8); });
    if (st >= 4) { // guirlande sur la couronne, lustre
      for (let i = 0; i < 16; i++) { const a = -1 + i * .23; q.at(cos(a) * 28.6, sin(a) * 28.6, 35.4, (d) => d.ell(0, 0, 0, 1.2, 1.2, 1.3, flash)); }
      q.at(-9, -18, 0, P.plant); q.at(24, 13, 0, P.plant);
    }
    if (st >= 5) { // la cloche d'or, et le bar à étages
      q.box(-7, -9.4, 0, 8, -7.4, 19, M('#f8f6fd', { glow: '#ffe9c4', tex: (x, _y, z, _nx, ny) => ny > .9 && z > 9 ? (mod(z, 5) < 1 ? gilt : mod(x, 2.4) > .7 && mod(z, 5) < 4 ? BOTTLES[floor(x / 2.4 + 9 + floor(z / 5)) % 6] : undefined) : undefined }));
      q.at(1, -20, 0, (d) => { d.cyl('z', 0, 0, 5, 0, 4, main); d.cyl('z', 0, 0, 6, 4, 5, C.white); d.ell(0, 0, 5, 5, 5, 6.6, M('#f7c245', { glow: '#ffd27a' })); d.ell(0, 0, 12, 1.2, 1.2, 1.4, C.white); });
      q.at(8, 8, 26, (d) => chandelier(d, 0, 1.4)); q.box(7.7, 7.7, 27, 8.3, 8.3, 33, C.steel);
      for (const s of [-1, 0, 1]) q.at(19.6 + s * 4.6, 19.6 - s * 4.6, 54, (d) => { d.ell(0, 0, 0, 1.8, 1.8, 2.4, flash); });
    }
    q.lamp(6, 4, 15, 34 + st * 5, [255, 214, 165], .85);
  }),

  tourism: (m, st) => stand('tourism').forEach((s) => tourismGear(m, st, s, V)),
  turboprop: (m, st) => stand('turboprop').forEach((s) => turbopropGear(m, st, s, V)),
  jet: (m, st) => stand('jet').forEach((s) => jetGear(m, st, s, V)),
  // Chaque gros-porteur a son équipe à côté de l'aile, là où l'arche ne la cache pas
  widebody: (m, st) => wideStands.forEach((s) => {
    // places données pour le poste de droite ; à gauche, x et y s'échangent
    const right = s.x > s.y, at = (x: number, y: number, f: (q: Model) => void, z = 0) => (right ? m.at(x, y, z, f) : m.at(y, x, z, f)), flat = (x0: number, y0: number, x1: number, y1: number, k: Mat) => (right ? m.box(x0, y0, 0, x1, y1, .4, k) : m.box(y0, x0, 0, y1, x1, .4, k));
    const dir = (q: Model, from: Model) => { for (const p of from.p) q.solid(p, 0, 0, 0); };
    for (const [x, y] of [[66, -82], [98, -70], [98, -98]] as const) at(x, y, P.cone);
    at(74, -72, (q) => { q.box(-5, -3, 1, 6, 3, 7, gold); q.box(-5, -3, 7, 0, 3, 9.4, C.ink); for (const a of [-3, 4]) for (const b of [-3, 3]) q.cyl('y', a, 1.6, 1.6, b - .4, b + .4, C.rubber); });
    if (st >= 2) { flat(66, -96, 98, -68, M('#cfd6e4', { ns: 1, hl: 0, o: 0, tex: (x, y) => mod(x + y, 8) < 1.2 ? r.yellow : undefined })); at(90, -76, (q) => crate(q, 0, 0, main)); at(90, -88, (q) => crate(q, 0, 0, C.coral)); }
    if (st >= 3) { // camion-élévateur : la cabine montée sur ciseaux
      at(78, -88, (q) => { q.box(-10, -4.4, 2, 10, 4.4, 4.4, C.dark); for (const x of [-6, 6]) for (const b of [-4.4, 4.4]) q.cyl('y', x, 2.2, 2.2, b - .5, b + .5, C.rubber); for (const [a, b] of [[-7, 5], [5, -7]] as const) q.ext('y', [[a, 4.4], [a + 2, 4.4], [b + 2, 13], [b, 13]], -3, 3, C.steel); q.box(-10, -4.4, 13, 4, 4.4, 23, { ...pearl, tex: (x, _y, z, nx, ny) => ny > .9 && z > 16 && z < 20 ? violet : nx > .9 && z > 15 && abs(x) > 0 ? r.steel : undefined }); q.box(5, -4.4, 4.4, 10, 4.4, 11, { ...main, tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 7 && z < 10 ? r.dglass : undefined }); });
      at(90, -64, (q) => crate(q, 0, 0, sun));
    }
    if (st >= 4) { at(94, -110, (q) => (right ? tank(q, main) : dir(q, small('#ffc93a', violet)))); at(97, -86, (q) => mast(q, 40)); at(64, -104, (q) => mast(q, 34)); }
    if (st >= 5) { // haie d'honneur : fanions, balises et tapis de lumière jusqu'à la piste
      [C.coral, gold, main, C.teal].forEach((c, i) => { const [x, y] = [62 + i * 11, -62.6]; at(x + 3, y - .4 * i, (q) => flag(q, 0, 0, c, 30)); });
      for (const o of [-20, 20]) for (let a = -74; a < 30; a += 11) { const k = (p: number, w: number): [number, number] => [(p + w) * SQRT1_2, (p - w) * SQRT1_2]; m.at(s.x, s.y, 0, (q) => q.ext('z', [k(a, o - .8), k(a + 7, o - .8), k(a + 7, o + .8), k(a, o + .8)], 0, .4, neon('#ffd257'))); }
    }
  }),
};

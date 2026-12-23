import type { AirportId, ElementId } from '../src/sim/types.ts';
import { PLANS } from '../src/scene/routes.ts';
import { M, Model, ramp, S, type Tex } from './engine.ts';
import { C, CAR, mod, P, r, sign, stripes } from './props.ts';

/** Décor d'un élément au stade 1 à 5. Chaque stade s'ajoute au précédent ou le remplace, et doit se voir. */
export type Stage = (m: Model, st: number) => void;

const belt = ramp('#454f66');
const beltTop = (w: number, d: number): Tex => (x, y, _z, _nx, _ny, nz) => nz > .9 && x > 1.2 && x < w - 1.2 && y > 1.2 && y < d - 1.2 ? S(belt, mod(x + y, 4) < 1 ? 1 : 0) : undefined;
const planks = (c: string): Tex => (x, y, _z, nx, ny) => mod(nx > .9 ? y : ny > .9 ? x : y, 4) < 1 ? S(ramp(c), -1) : undefined;
const paper = ['#ff6d57', '#ffc93a', '#4b93e6', '#f8f6f1', '#5cb85f', '#ff9fa8'].map((c) => ramp(c));
const carpet = (c: string) => M(c, { ns: 1, hl: 0 });

const belts = (m: Model, w: number, d: number, h = 4) => m.box(0, 0, 0, w, d, h, M('#cfd7e2', { tex: beltTop(w, d) }));
const rope = (m: Model, pts: [number, number][]) => pts.forEach(([x, y], i) => {
  m.box(x - .6, y - .6, 0, x + .6, y + .6, 6.5, C.dark);
  const n = pts[i + 1];
  if (n) m.box(Math.min(x, n[0]) - .1, Math.min(y, n[1]) - .1, 4.6, Math.max(x, n[0]) + .3, Math.max(y, n[1]) + .3, 5.6, C.coral);
});
const lamp = (m: Model) => { m.box(-.5, -.5, 0, .5, .5, 7, C.dark); m.ell(0, 0, 0, 3, 3, 2.6, C.lampOn); };
const pile = (m: Model, n: number) => [[0, 0, 0, C.coral], [6, .5, 0, C.blue], [2.5, 0, 5, C.woodD], [0, 4, 0, C.plum], [6, 5, 0, C.yellow], [4, 4.5, 5, C.teal]].slice(0, n).forEach(([x, y, z, c]) => m.at(x as number, y as number, z as number, (q) => P.suitcase(q, c as typeof C.coral)));
const mast = (m: Model, h = 30) => { m.box(-.8, -.8, 0, .8, .8, h, C.steel); m.box(-3.4, -1, h, 3.4, 1, h + 3, C.dark); m.box(-2.8, 1, h + .5, 2.8, 1.6, h + 2.5, C.lampOn); m.lamp(0, 6, 4, 46, [255, 240, 205], .9); };
const steps = (m: Model) => { for (let i = 0; i < 4; i++) m.box(0, i * 2.4, 0, 5, i * 2.4 + 2.4, 7 - i * 1.8, i & 1 ? C.white : C.steel); };
const truck = (m: Model, x: number, y: number) => { const k = CAR.fuel(); for (const p of k.p) m.solid(p, x, y, 0); };
const cart = (m: Model, x: number, y: number, k: number) => { for (const p of CAR.cart(k).p) m.solid(p, x, y, 0); };
const digits: Record<string, string[]> = { A1: ['.##..#.', '#..#.##', '####..#', '#..#..#', '#..#.###'] };
const gateSign = (m: Model) => m.box(0, 0, 0, 11, 1.4, 7, M('#ffc93a', { glow: '#ffd76a', tex: (x, _y, z, _nx, ny) => ny > .9 && digits.A1![Math.floor(6 - z)]?.[Math.floor(x - 1.6)] === '#' ? r.ink : undefined }));

/** coin distributeur, commun aux deux aéroports */
const vending: Stage = (m, st) => {
  P.vending(m);
  if (st >= 2) m.at(-3, 4, 0, P.plant);
  if (st >= 3) m.at(11, 0, 0, (q) => { q.box(0, 0, 0, 9, 7, 17, M('#4b93e6', { tex: (x, _y, z, _nx, ny) => ny > .9 && x > 1 && x < 6.4 && z > 5 && z < 15 ? (mod(z, 3.4) < 1 ? r.steel : mod(x, 2) < 1 ? paper[Math.floor(z / 3.4 + x / 2) % 6] : r.glassL) : ny > .9 && z > 1.4 && z < 3.4 && x > 1 && x < 8 ? r.ink : undefined })); q.lamp(4, 12, 9, 20, [150, 215, 255], .7); });
  if (st >= 4) { m.at(4, 17, 0, (q) => P.table(q)); m.at(10, 18, 0, (q) => P.stool(q, C.yellow)); }
  if (st >= 5) { m.box(-1.4, -.6, 17, 21, 8, 18.6, C.white); m.ext('x', [[0, 25], [10, 20.4], [10, 22], [0, 27]], -2, 21.6, stripes('#ffc93a', '#f8f6f1', 3.3)); m.box(5, 0, 25, 15, 1.4, 35, sign('#35435f', '#ffd89a', 'cup', 5, 25, 10, 10)); m.lamp(9, 12, 14, 30); }
};

const aero: Partial<Record<ElementId, Stage>> = {
  checkin: (m, st) => m.at(-8, 15, 1, (q) => {
    if (st === 1) { q.box(0, 0, 0, 14, 6, 6.4, M('#e0a468', { tex: planks('#e0a468') })); q.box(-.6, -.6, 6.4, 14.6, 6.6, 7.6, C.white); q.box(9, 2, 7.6, 12, 4, 9.4, C.coral); }
    if (st === 2 || st === 3) P.desk(q, 13);
    if (st >= 4) { P.desk(q, 8); q.at(15, 0, 0, (d) => P.desk(d, 8)); }
    if (st >= 3) q.at(-2, -11, 12, (d) => P.board(d, 20, 10));
    if (st >= 5) { q.box(-1, 7, 0, 23, 18, .5, carpet('#ff8a78')); q.at(-3, 2, 0, P.plant); rope(q, [[2, 9], [2, 20]]); q.box(-6, -11, 23, 8, -9.6, 34, sign('#ffc93a', '#35435f', 'plane', -6, 23, 14, 11)); }
    q.lamp(6, 10, 14, st >= 3 ? 40 : 30);
  }),
  baggage: (m, st) => m.at(-34, 6, 1, (q) => {
    if (st === 1) { q.box(0, 8, 1.6, 12, 15, 3, C.steel); q.box(0, 8, 3, 1, 15, 10, C.dark); q.at(4, 10, 3, (d) => pile(d, 2)); q.box(2, 24, 0, 10, 31, 2, C.dark); q.box(2, 24, 2, 4, 26, 10, C.steel); }
    if (st >= 2 && st < 4) { for (const z of [0, 7, 14]) q.box(0, 1, z, 15, 6, z + 1, C.wood); for (const x of [0, 14]) q.box(x, 1, 0, x + 1, 6, 15, C.woodD); q.at(3, 3.4, 1, (d) => pile(d, 2)); q.at(3.4, 3.4, 8, (d) => P.suitcase(d, C.yellow)); q.at(10, 3.4, 8, (d) => P.suitcase(d, C.teal)); }
    if (st === 2) { q.box(2, 12, 0, 14, 19, 2, C.dark); q.box(2, 12, 2, 4, 14, 10, C.steel); }
    if (st === 3) q.at(1, 11, 0, (d) => { belts(d, 12, 24, 5); d.at(6, 6, 5, (b) => P.suitcase(b, C.coral)); d.at(6, 16, 5, (b) => P.suitcase(b, C.blue)); });
    if (st >= 4) { P.carousel(q, 16, 24); q.at(8, 3.4, 4, (b) => P.suitcase(b, C.coral)); q.at(5, 20.6, 4, (b) => P.suitcase(b, C.plum)); }
    if (st >= 5) { q.at(1, -2.4, 11, (d) => P.board(d, 15, 8)); q.at(2, 29, 0, (d) => { d.box(0, 0, 1.6, 12, 6, 3, C.steel); d.at(3, 3, 3, (b) => pile(b, 3)); }); q.at(18, 2, 0, P.plant); }
    q.lamp(8, 14, 14, 30);
  }),
  gate: (m, st) => m.at(22, 0, 1, (q) => {
    if (st >= 2) q.at(.5, 3, 16, gateSign);
    if (st < 3) rope(q, [[13, 5], [13, 13]]);
    if (st >= 3) q.at(13, 6, 0, (d) => { d.box(0, 0, 0, 5, 8, 7, M('#1fb3a7', { tex: (_x, _y, z) => z < 2 ? r.white : undefined })); d.box(1.4, 1.4, 7, 2.6, 6, 11, C.ink); });
    if (st >= 4) { q.box(0, 4, 0, 12, 30, .5, carpet('#5fd0c4')); q.ext('x', [[-14, 15], [-1, 19], [-1, 20.6], [-14, 16.6]], -2, 14, stripes('#1fb3a7', '#f8f6f1', 4)); for (const x of [-1.6, 12.6]) q.box(x, -13.6, -1, x + 1, -12.6, 15, C.steel); }
    if (st >= 5) { rope(q, [[-1, 6], [-1, 24]]); for (const x of [-5, 17]) { q.box(x, -10, -1, x + .8, -9.2, 24, C.dark); q.box(x + .8, -10, 17, x + 8, -9.4, 23, x < 0 ? C.coral : C.yellow); } q.at(16.5, 25, 0, P.plant); }
    q.at(14, 32, 0, (d) => P.seats(d, st >= 4 ? 3 : st >= 2 ? 2 : 1, st >= 3 ? C.coral : C.teal));
    q.lamp(6, 10, 14, 28);
  }),
  vending: (m, st) => m.at(st >= 3 ? 33 : 42, 4, 1, (q) => (st >= 3 ? q.at(0, 0, 0, (d) => vending(d, st)) : vending(q, st))),
  tourism: (m, st) => {
    const { x, y } = PLANS.aerodrome.stands[0]!;
    m.at(x - 22, y + 12, 0, P.cone); m.at(x + 22, y + 12, 0, P.cone);
    if (st >= 2) { m.at(x + 24, y - 2, 0, (q) => { for (const [a, b] of [[0, 0], [5, 1], [2, 5]] as const) q.cyl('z', a, b, 2.3, 0, 6, M('#ff6d57', { tex: (_x, _y, z) => mod(z, 3) < .8 ? r.white : undefined })); }); }
    if (st >= 3) truck(m, x + 44, y - 14);
    if (st >= 4) { m.at(x - 26, y + 22, 0, (q) => mast(q)); m.at(x + 30, y + 22, 0, (q) => mast(q)); m.box(x + 2, y + 17, 0, x + 24, y + 22, .4, carpet('#ff6d57')); }
    if (st >= 5) m.at(x - 52, y + 2, 0, (q) => { for (const a of [-13, 13]) for (const b of [-13, 13]) q.box(a - .8, b - .8, 0, a + .8, b + .8, 19, C.steel); q.ext('y', [[-17, 19], [17, 19], [17, 21], [0, 27], [-17, 21]], -16, 16, stripes('#1fb3a7', '#f8f6f1', 4, 1)); q.at(-4, 0, 0, (d) => pile(d, 6)); });
  },
};

const regional: Partial<Record<ElementId, Stage>> = {
  checkin: (m, st) => m.at(-12, 25, 1, (q) => {
    if (st < 4) P.desk(q, 13);
    if (st >= 2 && st < 4) q.at(20, -1, 0, (d) => { d.box(0, 0, 0, 5, 5, 11, C.white); d.box(.6, 5, 5, 4.4, 5.6, 10, C.screen); });
    if (st >= 3) q.at(-3, -2, 13, (d) => P.board(d, 26, 11));
    if (st >= 4) for (const x of [-2, 13]) q.at(x, 0, 0, (d) => P.desk(d, 8));
    if (st >= 5) { q.box(-2, 7, 0, 28, 18, .5, carpet('#ff8a78')); rope(q, [[14, 9], [14, 20]]); for (const x of [0, 7]) q.at(x + 12, 26, 0, (d) => { d.box(0, 0, 0, 4, 4, 10, C.teal); d.box(.5, 4, 5, 3.5, 4.5, 9, C.screen); }); q.box(3, -2, 25, 17, -.6, 36, sign('#ffc93a', '#35435f', 'plane', 3, 25, 14, 11)); }
    q.lamp(8, 12, 16, 44);
  }),
  security: (m, st) => m.at(21, 20, 1, (q) => {
    q.at(0, 5, 0, P.arch);
    if (st >= 2) q.at(14, 0, 0, P.scanner);
    if (st >= 3) q.at(-1.5, 5, 19, (d) => d.box(0, 0, 0, 15, 4, 5, M('#4cc26a', { glow: '#7dffa0', tex: (x, _y, z, _nx, ny) => ny > .9 && z > 1.6 && z < 3.4 && mod(x, 3) < 2 ? r.white : undefined })));
    if (st >= 4) { q.at(-10, 0, 0, P.scanner); q.box(23, 2, 0, 29, 9, 7, C.navy); q.box(24, 3, 7, 28, 4.4, 11, C.screen); }
    if (st >= 5) { q.box(13, 23, 0, 30, 24, 9, M('#a9def4', { glow: '#ffd68c', tex: (x, _y, z) => z < 1.4 || mod(x, 10.5) < 1 ? r.white : undefined, ns: 1 })); q.box(0, 9, 0, 12, 24, .5, carpet('#7fc8f0')); q.at(28, -6, 0, P.plant); }
    q.lamp(8, 10, 16, 36, [205, 235, 255], .8);
  }),
  gate: (m, st) => m.at(8, 0, 1, (q) => {
    if (st >= 2) q.at(2.5, 3, 18, gateSign);
    q.at(-20, 5.4, 0, (d) => P.seats(d, st >= 2 ? 3 : 2, st >= 3 ? C.coral : C.teal));
    if (st >= 3) { q.at(17, 6, 0, (d) => { d.box(0, 0, 0, 5, 8, 7, C.coral); d.box(1.4, 1.4, 7, 2.6, 6, 11, C.ink); }); q.at(30, 5.4, 0, (d) => P.seats(d, 2, C.coral)); }
    if (st >= 4) { q.box(1, 4, 0, 15, 17, .5, carpet('#ff8a78')); q.ext('x', [[-20, 17], [-1, 22], [-1, 24], [-20, 19]], -3, 19, stripes('#ff6d57', '#f8f6f1', 4.4)); for (const x of [-2.4, 17.4]) q.box(x, -19.4, -1, x + 1, -18.4, 17, C.steel); }
    if (st >= 5) { rope(q, [[0, 6], [0, 16]]); q.at(-23, 6, 0, P.plant); q.at(43, 6, 0, P.plant); q.at(7, 2, 25, (d) => { d.box(-7, 0, 0, 7, 1.4, 11, sign('#ff6d57', '#fff6e8', 'plane', -7, 0, 14, 11)); }); }
    q.lamp(8, 12, 16, 36);
  }),
  baggage: (m, st) => m.at(-50, -30, 0, (q) => {
    const w = st >= 2 ? 38 : 26, roof = st >= 4 ? 21 : 17;
    q.at(3, 10, 0, (d) => { belts(d, w - 6, 8, 5); for (let i = 0; i < (st >= 2 ? 4 : 2); i++) d.at(5 + i * 8, 4, 5, (b) => P.suitcase(b, [C.coral, C.blue, C.yellow, C.plum][i])); });
    for (const x of [0, w - 1.4]) for (const y of [0, 20]) q.box(x, y, 0, x + 1.4, y + 1.4, roof, C.steel);
    if (st < 3) q.box(-1, -1, roof, w + 1, 9, roof + 1.6, M('#b3bece', { tex: (x) => mod(x, 5) < 1 ? S(C.steel.r, -1) : undefined }));
    if (st >= 3) q.ext('x', [[-2, roof + 5], [9, roof], [9, roof + 1.8], [-2, roof + 7]], -2, w + 2, stripes(st >= 5 ? '#ffc93a' : '#1fb3a7', '#f8f6f1', 4.6));
    if (st >= 3) { cart(q, w + 10, 6, 0); cart(q, w + 10, 18, 1); }
    if (st >= 4) q.at(14, 8.4, 0, (d) => { d.box(0, 0, 0, 10, 11.4, 14, M('#dfe6ee', { tex: (x, _y, z, nx, ny) => nx > .9 && z > 5 && z < 11 ? r.dglass : ny > .9 && z > 8 && z < 11 && x > 2 && x < 8 ? ramp('#7dffa0', { glow: '#7dffa0' }) : undefined })); });
    if (st >= 5) q.at(31, 22, 0, (d) => { d.box(-3, -3, 0, 3, 3, 3, C.ink); d.cyl('z', 0, 0, 2, 3, 10, C.yellow); d.ext('y', [[-1, 9], [1.6, 9], [-6, 18], [-8.6, 17]], -1.2, 1.2, C.yellow); d.box(-10, -1.4, 11, -6, 1.4, 17, C.dark); d.ell(0, 0, 10, 2.4, 2.4, 2.4, C.ink); });
    q.lamp(w / 2, 12, 12, 34, [255, 214, 150], .8);
  }),
  carousel: (m, st) => m.at(-46, 9, 1, (q) => {
    if (st === 1) { belts(q, 26, 32); q.box(7, 9, 4, 19, 23, 8, C.steel); }
    if (st >= 2) P.carousel(q, 26, 32);
    if (st >= 3) for (const y of [36, 41]) q.at(2, y, 0, (d) => { d.box(0, 0, 1.4, 9, 4, 2.4, C.steel); d.box(0, 0, 2.4, 1, 4, 8, C.dark); });
    if (st >= 4) { q.at(-1, -5.4, 11, (d) => P.board(d, 26, 10)); q.at(28, 1, 0, P.plant); }
    if (st >= 5) { q.box(-2, 32, 0, 30, 46, .4, carpet('#7fc8f0')); q.at(28, 39, 0, P.plant); for (const [x, y] of [[9, 12], [17, 20]] as const) q.at(x, y, 20, lamp); q.box(-1, -1, 0, 27, 0, 5.4, C.coral); q.box(-1, 32, 0, 27, 33, 5.4, C.coral); q.box(26, -1, 0, 27, 33, 5.4, C.coral); }
    q.lamp(13, 18, 16, 42);
  }),
  vending: (m, st) => m.at(28, 4, 1, (q) => vending(q, st)),
  coffee: (m, st) => m.at(52, 4, 1, (q) => {
    q.box(0, 6, 0, 20, 11, 8, M('#e0a468', { tex: planks('#e0a468') })); q.box(-.6, 5.4, 8, 20.6, 11.6, 9.2, C.white); q.box(1, 6.5, 9.2, 6, 9.5, 14, C.steel);
    if (st >= 2) { q.box(0, 0, 0, 20, 1.6, 23, C.cream); q.box(5, 1.6, 10, 16, 2.6, 20, sign('#35435f', '#ffd89a', 'cup', 5, 10, 11, 10)); q.ext('x', [[1, 25], [12, 20], [12, 21.6], [1, 27]], -1, 21, stripes('#ff6d57', '#f8f6f1', 3.7)); }
    const spots: [number, number][] = st >= 4 ? [[1, 22], [14, 21], [7, 31]] : st >= 3 ? [[3, 23], [14, 26]] : [];
    spots.forEach(([x, y]) => { q.at(x, y, 0, (d) => P.table(d)); q.at(x + 6.4, y + .6, 0, (d) => P.stool(d)); q.at(x - 1, y + 6.4, 0, (d) => P.stool(d, C.teal)); });
    if (st >= 4) { q.box(12, 7, 9.2, 18, 10, 12.4, C.coral); q.at(21, 14, 0, P.plant); }
    if (st >= 5) { for (const x of [2, 10, 18]) q.at(x, 17, 21, lamp); q.box(6, 0, 27, 17, 1.6, 38, sign('#ffc93a', '#35435f', 'cup', 6, 27, 11, 11)); q.box(-2, 13, 0, 22, 38, .4, carpet('#c98a58')); }
    q.lamp(10, 14, 14, 38);
  }),
  press: (m, st) => m.at(52, 40, 1, (q) => {
    const rack = (x: number, y: number, h: number) => q.at(x, y, 0, (d) => d.box(0, 0, 0, 12, 3.4, h, M('#4b93e6', { tex: (a, _b, z, _nx, ny) => ny > .9 && a > .8 && a < 11.2 && z > 1.5 && z < h - 1 ? (mod(z - 1.5, 3.6) < .8 ? r.white : paper[(Math.floor(a / 2.2) * 5 + Math.floor(z / 3.6) * 3) % 6]) : undefined })));
    rack(0, 1, st >= 4 ? 16 : 11);
    if (st >= 2) q.at(14, 5, 0, (d) => { d.box(0, 0, 0, 7, 5, 7, M('#f8f6f1', { tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? C.blue.r : undefined })); d.box(4, 1, 7, 6, 4, 9.4, C.ink); });
    if (st >= 3) { q.box(-1, 0, st >= 4 ? 16 : 11, 13, 4, st >= 4 ? 18 : 13, C.yellow); q.at(-7, 8, 0, (d) => { d.cyl('z', 0, 0, 2.6, 0, 9, M('#ff9fa8', { tex: (x, y, z) => mod(z, 3) < .8 ? r.white : paper[Math.floor(Math.atan2(y, x) * 1.6 + 9 + z / 3) % 6] })); }); }
    if (st >= 4) { rack(14, -2, 13); q.box(1, 1, 18, 12, 2.6, 28, sign('#4b93e6', '#f8f6f1', 'bag', 1, 18, 11, 10)); }
    if (st >= 5) { q.ext('x', [[1, 21], [11, 16.6], [11, 18.2], [1, 23]], 13, 23, stripes('#4b93e6', '#f8f6f1', 3.4)); q.box(-8, 5, 0, 22, 17, .4, carpet('#9cc4f5')); [C.coral, C.yellow, C.teal].forEach((c, i) => { q.box(21 + i * .5, 12 + i * 2.4, 0, 21.4 + i * .5, 12.4 + i * 2.4, 13 + i * 2, C.dark); q.ell(21 + i * .5, 12 + i * 2.4, 15 + i * 2, 2.2, 2.2, 2.7, c); }); }
    q.lamp(8, 10, 14, 32);
  }),
  turboprop: (m, st) => {
    const { x, y } = PLANS.regional.stands[0]!;
    for (const a of [-32, 32]) m.at(x + a, y + 14, 0, P.cone);
    if (st >= 2) m.at(x + 9, y + 12, 0, steps);
    if (st >= 3) truck(m, x + 22, y - 30);
    if (st >= 4) { for (const a of [-34, 34]) m.at(x + a, y + 28, 0, (q) => mast(q, 34)); cart(m, x - 24, y - 26, 0); cart(m, x - 24, y - 38, 1); }
    if (st >= 5) { m.box(x + 6, y + 22, 0, x + 15, y + 46, .4, carpet('#ff6d57')); for (const [a, c] of [[-38, C.coral], [38, C.yellow]] as const) { m.box(x + a, y - 14, 0, x + a + 1, y - 13, 26, C.dark); m.box(x + a + 1, y - 14, 18, x + a + 9, y - 13.4, 25, c); } }
  },
  tourism: (m, st) => {
    const { x, y } = PLANS.regional.stands[1]!;
    for (const a of [-22, 22]) m.at(x + a, y + 12, 0, P.cone);
    if (st >= 2) m.at(x + 24, y - 2, 0, (q) => { for (const [a, b] of [[0, 0], [5, 1], [2, 5]] as const) q.cyl('z', a, b, 2.3, 0, 6, M('#ff6d57', { tex: (_x, _y, z) => mod(z, 3) < .8 ? r.white : undefined })); });
    if (st >= 3) m.at(x + 25, y + 16, 0, (q) => mast(q, 26));
    if (st >= 4) { m.box(x + 2, y + 17, 0, x + 18, y + 22, .4, carpet('#1fb3a7')); m.at(x - 21, y - 16, 0, (q) => pile(q, 6)); }
    if (st >= 5) m.at(x + 44, y, 0, (q) => { for (const a of [-11, 11]) for (const b of [-15, 15]) q.box(a - .8, b - .8, 0, a + .8, b + .8, 19, C.steel); q.ext('x', [[-19, 19], [19, 19], [19, 21], [0, 27], [-19, 21]], -14, 14, stripes('#ff6d57', '#f8f6f1', 4)); });
  },
};
export const STAGES: Record<AirportId, Partial<Record<ElementId, Stage>>> = { aerodrome: aero, regional, national: regional };

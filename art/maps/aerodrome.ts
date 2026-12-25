import { PLANS } from '../../src/scene/routes.ts';
import { A, tone } from '../decor.ts';
import { hash, M, Model, S, type Tex } from '../engine.ts';
import { field, G, grass, lot, planksX, runway, slab, tiles } from '../ground.ts';
import { C, CAR, mod, P, r } from '../props.ts';

const teal = A('main', '#1fb3a7'), glass = tone('tint', '#a9def4', '#ffd68c'), glassL = tone('tintL', '#d5f1fb', '#ffe6ad');

/** Aérodrome de campagne : petit bâtiment en bois et turquoise au milieu des champs. */
export function aerodrome(): Model {
  const m = new Model(), plan = PLANS.aerodrome, { x0, x1, y1, wall } = plan.terminal, [d0, d1] = plan.door, [g0, g1] = plan.gateDoor, stand = plan.stands[0]!, RY = plan.runway;
  const { abs, sin } = Math;

  m.box(-520, -520, -6, 520, 520, 0, M('#8fd273', { ns: 1, o: 0, hl: 0, tex: (x, y) => {
    const strip = runway(x, y - RY, 14);
    if (strip !== undefined) return strip;
    if (abs(x - stand.x) < 9 && y > RY && y < -56) return abs(x - stand.x) < .8 ? G.yel : G.asph;
    const track = (e: number) => e < 0 ? undefined : e < 1.6 ? S(G.dirt, -1) : hash(x | 0, y | 0) > .9 ? S(G.dirt, 1) : G.dirt; // chemins de terre
    if (y < RY && y > -124) { const k = track(Math.min(x + 122 - 4 * sin(y * .3), -86 - x)); if (k !== undefined) return k; } // du hangar à la piste
    if (abs(y - RY) < 16) return S(G.conc, -1);
    if (y > 36 && y < y1 + 13) { const k = y < 38.1 ? (x > 83 && x < 98 ? G.dirt : undefined) : track(Math.min(x - 81.4, 99.6 - x)); if (k !== undefined) return k; } // du parking à la route
    if (x > -58 && x < 62 && y >= -58 && y < 0) {
      if (y < -56 || x < -56 || x > 60) return S(G.conc, -1);
      if (abs(x - stand.x) < .8 && y < -14) return G.yel;
      if (abs(y + 13) < .8 && abs(x - stand.x) < 6) return G.yel;
      return slab(x, y);
    }
    if (y > y1 && y < y1 + 13) return mod(x, 9) < 1 || mod(y - y1, 6) < 1 ? S(G.side, -1) : G.side;
    if (y > y1 + 13 && y < y1 + 39) {
      if (x > d0 && x < d1) return mod(y, 6) < 3 ? G.white : G.road;
      return abs(y - y1 - 26) < .8 && mod(x, 14) < 8 ? G.white : G.road;
    }
    if (x > 66 && x < 112 && y > 4 && y < 40) return x < 68 || y < 6 || y > 38 ? S(G.dirt, -1) : hash(x | 0, y | 0) > .9 ? S(G.dirt, 1) : G.dirt;
    if (y < RY - 40 && x < 40 + 10 * sin(y * .05)) return field(x, y);
    if (y > y1 + 58 && x > -40) return field(y, x);
    const pond = ((x + 96) / 30) ** 2 + ((y + 22) / 17) ** 2;
    if (pond < 1) return pond > .84 ? S(G.dirt, 0) : hash((x / 5) | 0, y | 0) > .86 ? G.water2 : G.water;
    return grass(x, y);
  } }));

  // sol du bâtiment
  m.at(0, 0, 0, () => m.box(x0, 0, 0, x1, y1, 1, M('#f4ead8', { ns: 1, tex: (x, y, _z, nx, ny) => {
    if (nx > .9 || ny > .9) return S(G.conc, -1);
    if (lot(x, y, 41, 3, 53, 13)) return S(G.tileD, -1);
    if (x < -17) return tiles(x, y, G.tileC, G.tileD);
    return planksX(x);
  } })));

  const win = (u: number, z: number, a: number, b: number) => u < a || u > b || z < 6 || z > 15 ? (z < 3.4 ? teal.r : mod(z, 4) < 1 ? S(C.cream.r, -1) : undefined) : mod(u - a, 10) < 1.4 ? r.white : mod(u + z, 17) < 3 ? glassL : glass;
  const side = (a: number, b: number): Tex => (x, y, z, nx, ny) => ny > .9 ? win(x, z, a, b) : nx > .9 ? win(y, z, 8, y1 - 6) : undefined;
  m.at(0, 0, 0, () => {
    const back = M('#f3e7d0', { tex: side(x0 + 5, x1 - 4) });
    m.box(x0, 0, 0, g0, 3, wall, back);
    m.box(g1, 0, 0, x1, 3, wall, back);
    m.box(g0, 0, 15, g1, 3, wall, C.wood);
    m.box(x0, 3, 0, x0 + 3, y1, wall, back);
    m.box(x0 - 1, -1, wall, x1 + 1, 4, wall + 2, teal);
    m.box(x0 - 1, 4, wall, x0 + 4, y1 + 1, wall + 2, teal);
  });
  m.at(0, 0, 0, () => {
    const low = M('#e0a468', { tex: (x, y, _z, nx) => mod(nx > .9 ? y : x, 4) < 1 ? S(C.wood.r, -1) : undefined });
    m.box(x0 + 3, y1 - 2, 0, d0 - 2, y1, 6, low);
    m.box(d1 + 2, y1 - 2, 0, x1, y1, 6, low);
    m.box(x1 - 2, 3, 0, x1, y1 - 2, 6, low);
    for (const x of [d0 - 2, d1]) m.box(x, y1 - 3, 0, x + 2, y1 + 1, 17, teal);
    m.box(d0 - 2, y1 - 3, 17, d1 + 2, y1 + 1, 21, A('main', '#1fb3a7', { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 18 && z < 20 && x > d0 + 1 && x < d1 - 1 && mod(x, 3) < 2 ? r.white : undefined }));
  });
  m.lamp(20, 30, 16, 40);

  // tour de guet en bois
  m.at(-70, -16, 0, (q) => {
    for (const a of [-6, 5]) for (const b of [-6, 5]) q.box(a, b, 0, a + 1.4, b + 1.4, 34, C.woodD);
    for (const z of [10, 21]) { q.box(-6, 5, z, 6.4, 6.4, z + 1.2, C.wood); q.box(5, -6, z, 6.4, 6.4, z + 1.2, C.wood); }
    q.box(-8, -8, 34, 8.4, 8.4, 36, C.wood);
    q.box(-7, -7, 36, 7.4, 7.4, 45, M('#a9def4', { glow: '#bfe6ff', tex: (x, y, z, nx) => mod((nx > .9 ? y : x) + 7, 5) < 1 || z < 37.4 ? r.white : z > 42 ? r.glassL : undefined }));
    q.ext('x', [[-9.5, 45], [9.8, 45], [0, 52]], -9.5, 9.8, teal);
    q.lamp(0, 0, 40, 28, [150, 200, 255], .8);
  });
  // hangar
  m.at(-104, -142, 0, (q) => q.cyl('y', 0, 3, 19, -18, 18, M('#e0a468', { tex: (y, x, z, _nx, ny) => ny > .9 ? (abs(y) < 12 && z < 15 ? (mod(y, 6) < 1 ? S(r.steel, -1) : r.steel) : r.white) : mod(x, 5) < 1 ? S(C.wood.r, -1) : undefined })));
  // moulin
  m.at(118, -140, 0, (q) => {
    q.cyl('z', 0, 0, 8, 0, 12, C.white); q.cyl('z', 0, 0, 7, 12, 24, C.white); q.ell(0, 0, 24, 8, 8, 7, C.coral); q.box(-2, 7, 0, 2, 8.6, 7, C.woodD);
    for (let i = 0; i < 4; i++) { const a = .5 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); q.ext('y', [[c * 2 - s, 22 + s * 2 + c], [c * 19 - s * 2.4, 22 + s * 19 + c * 2.4], [c * 19 + s * 1, 22 + s * 19 - c * 1], [c * 2 + s, 22 + s * 2 - c]], 9, 10, C.white); }
    q.ell(0, 9.5, 22, 2, 2, 2, C.woodD);
  });
  // manche à air, botte de foin, barrières, voitures, vaches
  m.at(-30, -62, 0, (q) => { q.box(-.6, -.6, 0, .6, .6, 15, C.dark); q.cyl('x', 0, 14, 2.2, .6, 4.6, C.coral); q.cyl('x', 0, 14, 1.9, 4.6, 8, C.white); q.cyl('x', 0, 14, 1.5, 8, 11, C.coral); });
  const hay = M('#ecc766', { tex: (_x, y, z, nx) => nx > .9 ? (mod(Math.hypot(y, z - 4.5), 2.4) < 1 ? S(G.wheat2, -1) : undefined) : undefined });
  for (const [x, y] of [[-60, -150], [-30, -164], [0, -146], [24, -170], [-110, -190], [-20, -205], [60, 130], [100, 118], [20, 140], [150, 136]] as const) m.at(x, y, 0, (q) => q.cyl('x', 0, 4.5, 4.5, -4, 4, hay));
  const cow = (x: number, y: number) => m.at(x, y, 0, (q) => { q.box(-4, -2, 2.4, 4, 2, 7, M('#f8f6f1', { tex: (a, b, z) => hash((a / 2.6 + 20) | 0, ((z + b) / 2.4) | 0) > .62 ? r.ink : undefined })); q.box(4, -1.4, 4.4, 6.8, 1.4, 8, M('#f8f6f1', { tex: (_a, _b, _z, nx) => nx > .9 ? C.pink.r : undefined })); for (const a of [-3.4, 2.4]) for (const b of [-1.6, .8]) q.box(a, b, 0, a + 1, b + .8, 2.4, C.ink); });
  cow(84, -40); cow(100, -54); cow(110, -30); cow(-150, 24); cow(-132, 36);
  const fence = (x: number, y: number, n: number, alongX: boolean) => m.at(x, y, 0, (q) => { for (let i = 0; i <= n; i++) { const a = i * 9; q.box(alongX ? a : -.5, alongX ? -.5 : a, 0, alongX ? a + 1 : .5, alongX ? .5 : a + 1, 5.4, C.wood); } for (const z of [2, 4]) q.box(alongX ? 0 : -.2, alongX ? -.2 : 0, z, alongX ? n * 9 : .3, alongX ? .3 : n * 9, z + .9, C.wood); });
  fence(74, -62, 6, true); fence(74, -14, 6, true); fence(74, -62, 5, false); fence(128, -62, 5, false);
  for (const [x, y, c] of [[78, 16, '#ff6d57'], [94, 28, '#4b93e6']] as const) for (const p of CAR.car(c).p) m.solid(p, x, y, 0);

  const trees: [number, number, number?][] = [[-58, 12, 1], [-70, 26], [-54, 34, 3], [-90, 14, 2], [-104, 34, 1], [-126, 8], [-122, -44, 1], [-86, -52, 2], [-140, -20], [-66, -44, 1], [72, 45, 3], [120, 12, 1], [128, 34], [112, 46, 2], [70, -8, 2], [64, -128, 1], [82, -120], [96, -150, 2], [140, -118, 1], [150, -150], [80, -170, 1], [130, -176, 2], [-150, -120, 1], [-170, -140], [-168, 38, 2], [-36, 92, 1], [-50, 108], [-64, 94, 2], [-80, 116, 1], [-100, 98], [40, 92, 1], [66, 94, 3], [92, 93], [118, 95, 2], [160, 34], [172, 10, 2], [-190, 20, 1], [-20, 94, 3], [6, 94], [150, -60, 1], [166, -30, 2], [164, -52]];
  trees.forEach(([x, y, v = 0], i) => m.at(x, y, 0, (q) => (hash(i, 9) > .82 ? P.pine(q, 1.1) : P.tree(q, .8 + hash(i, 5) * .4, v))));
  for (const [x, y, v] of [[-46, 50, 0], [-34, 51, 1], [-22, 50, 0], [-4, 51, 1], [36, 50, 0], [48, 51, 1], [60, 14, 0], [60, 28, 1], [-46, 6, 1], [-46, 22, 0], [-88, -4, 1], [-112, -8, 0]] as const) m.at(x, y, 0, (q) => P.bush(q, v));
  for (const [x, y] of [[4, 51], [38, 56], [-50, 54], [62, -56], [-56, -56]] as const) m.at(x, y, 0, (q) => P.lamp(q, 18));
  for (let i = -16; i < 17; i++) for (const s of [-1, 1]) m.at(i * 20, RY + s * 15.4, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  return m;
}

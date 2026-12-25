import { PLANS } from '../../src/scene/routes.ts';
import { A as own, tone } from '../decor.ts';
import { hash, M, Model, S } from '../engine.ts';
import { G, grass, lot, mouth, planksX, runway, slab, tiles } from '../ground.ts';
import { C, mod, P, r } from '../props.ts';

const coral = own('main', '#ff6d57'), glass = tone('tint', '#a9def4', '#ffd68c'), glassL = tone('tintL', '#d5f1fb', '#ffe6ad');

/** Aéroport régional : terminal corail et blanc, tour de contrôle, deux places de stationnement (la preview validée, en plus grand). */
export function regional(): Model {
  const m = new Model(), plan = PLANS.regional, { x0, x1, y1, wall } = plan.terminal, [d0, d1] = plan.door, [g0, g1] = plan.gateDoor, RY = plan.runway, [A, B] = [plan.stands[0]!, plan.stands[1]!];
  const { abs, PI, cos, sin, atan2 } = Math;

  m.box(-560, -560, -6, 560, 560, 0, M('#8fd273', { ns: 1, o: 0, hl: 0, tex: (x, y) => {
    const strip = runway(x, y - RY, 19);
    if (strip !== undefined) return strip;
    for (const s of [A, B]) if (abs(x - s.x) < 10 && y > RY && y < -78) return abs(x - s.x) < .8 ? G.yel : G.asph;
    if (x > -146 && x < -32 && y > -148 && y < RY) return x < -144.6 || x > -33.4 || y < -146.6 ? S(G.conc, -1) : slab(x, y); // devant les hangars
    if (abs(y - RY) < 21.5) return S(G.conc, -1);
    if (x > -118 && x < 104 && y >= -80 && y < 0) {
      if (y < -78 || x < -116 || x > 102) return S(G.conc, -1);
      for (const s of [A, B]) {
        const nose = s.y + (s === A ? 29 : 17), half = s === A ? 31 : 22;
        if (abs(x - s.x) < .8 && y < nose) return G.yel;
        if (abs(y - nose) < .8 && abs(x - s.x) < 7) return G.yel;
        if (abs(abs(x - s.x) - half) < .7 && y > -74 && y < nose + 4 && mod(y, 6) < 4) return G.red;
      }
      return slab(x, y);
    }
    if (x > 116 && x < 146 && y > 50 && y < y1 + 13) { const k = y > y1 ? mouth(x, y, 124, 138, y1 + 13) : x > 124 && x < 138 ? G.asph : x > 122.6 && x < 139.4 && y > 54 ? G.side : undefined; if (k !== undefined) return k; } // entrée du parking
    if (y > y1 && y < y1 + 13) return mod(x, 9) < 1 || mod(y - y1, 6) < 1 ? S(G.side, -1) : G.side;
    if (y > y1 + 13 && y < y1 + 45) {
      if (x > d0 && x < d1) return mod(y, 6) < 3 ? G.white : G.road;
      return abs(y - y1 - 29) < .8 && mod(x, 14) < 8 ? G.white : G.road;
    }
    if (y >= y1 + 45 && y < y1 + 57) return mod(x, 9) < 1 ? S(G.side, -1) : G.side;
    if (x > 84 && x < 170 && y > 6 && y < 54) return x < 86 || y < 8 || y > 52 || x > 168 ? S(G.conc, -1) : mod(x - 86, 14) < 1 && (y < 24 || y > 36) ? G.white : G.asph;
    return grass(x, y);
  } }));

  m.at(0, 0, 0, () => m.box(x0, 0, 0, x1, y1, 1, M('#f4ead8', { ns: 1, tex: (x, y, _z, nx, ny) => {
    if (nx > .9 || ny > .9) return S(G.conc, -1);
    if (lot(x, y, 27, 3, 38, 13) || lot(x, y, 51, 9, 73, 34) || lot(x, y, 51, 39, 73, 58)) return S(G.wood, -1);
    if (x < -13 && y < 50) return tiles(x, y, G.tileC, G.tileD);
    if (x > 48) return planksX(x);
    if (y < 18) return tiles(x, y, G.carpA, G.carpB);
    return tiles(x, y);
  } })));

  const win = (u: number, z: number, a: number, b: number) => u < a || u > b || z < 6 || z > 20 ? (z < 4 ? coral.r : undefined) : mod(u - a, 11) < 1.4 ? undefined : mod(u + z, 17) < 3 ? glassL : glass;
  m.at(0, 0, 0, () => {
    const back = M('#f8f6f1', { tex: (x, y, z, nx, ny) => ny > .9 ? win(x, z, x0 + 4, x1 - 3) : nx > .9 ? win(y, z, 8, y1 - 5) : undefined });
    m.box(x0, 0, 0, g0, 3, wall, back);
    m.box(g1, 0, 0, x1, 3, wall, back);
    m.box(g0, 0, 17, g1, 3, wall, coral);
    m.box(x0, 3, 0, x0 + 3, y1, wall, back);
    m.box(x0 - 1, -1, wall, x1 + 1, 4, wall + 2, coral);
    m.box(x0 - 1, 4, wall, x0 + 4, y1 + 1, wall + 2, coral);
  });
  m.at(0, 0, 0, () => {
    const low = M('#f8f6f1', { tex: (_x, _y, z) => z > 2 && z < 6 ? glassL : undefined });
    m.box(x0 + 3, y1 - 2, 0, d0 - 2, y1, 7, low);
    m.box(d1 + 2, y1 - 2, 0, x1, y1, 7, low);
    m.box(x1 - 2, 3, 0, x1, y1 - 2, 7, low);
    for (const x of [d0 - 2, d1]) m.box(x, y1 - 3, 0, x + 2, y1 + 1, 20, coral);
    m.box(d0 - 2, y1 - 3, 20, d1 + 2, y1 + 1, 24, own('main', '#ff6d57', { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 21 && z < 23 && x > d0 + 1 && x < d1 - 1 && mod(x, 3) < 2 ? r.white : undefined }));
  });
  m.at(-47, 55, 1, P.plant); m.at(-20, 57, 1, P.plant); m.at(-31, 57, 1, P.plant);
  m.lamp(24, 48, 18, 44);

  // tour de contrôle
  m.at(-76, 2, 0, (q) => {
    const oct = (R: number) => Array.from({ length: 8 }, (_, i): [number, number] => [R * cos(PI / 8 + i * PI / 4), R * sin(PI / 8 + i * PI / 4)]);
    q.box(-12, -11, 0, 12, 11, 13, M('#f8f6f1', { tex: (x, y, z, nx, ny) => ny > .9 || nx > .9 ? (z > 4 && z < 10 && mod(ny > .9 ? x : y, 7) > 2 ? r.glass : z < 2 ? coral.r : undefined) : undefined }));
    q.ext('z', oct(6.5), 13, 56, M('#f8f6f1', { tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && ((z > 42 && z < 47) || (z > 50 && z < 52)) ? coral.r : undefined }));
    q.ext('z', oct(10), 56, 59, C.steel);
    q.ext('z', oct(9), 59, 68, M('#a9def4', { glow: '#bfe6ff', tex: (x, y, z) => z < 60.4 ? r.white : mod(atan2(y, x) * 8 / PI + .5, 2) < .28 ? r.white : z > 65 ? r.glassL : undefined }));
    q.ext('z', oct(10.5), 68, 70.4, coral);
    q.box(-.5, -.5, 70, .5, .5, 80, C.dark);
    q.cyl('z', 4, 0, 2, 70, 73, C.steel);
    q.lamp(0, 0, 62, 30, [150, 200, 255], .8);
  });
  // hangars
  for (const [x, y] of [[-118, -170], [-60, -170]] as const) m.at(x, y, 0, (q) => q.cyl('y', 0, 4, 24, -24, 24, own('main', '#22a99e', { tex: (b, a, z, _nx, ny) => ny > .9 ? (abs(b) < 16 && z < 19 ? (mod(b, 8) < 1 ? S(r.steel, -1) : r.steel) : r.white) : mod(a, 6) < 1 ? S(tone('main', '#1fb3a7'), -1) : undefined })));
  m.at(-40, -84, 0, (q) => { q.box(-.6, -.6, 0, .6, .6, 17, C.dark); q.cyl('x', 0, 16, 2.4, .6, 4.6, C.coral); q.cyl('x', 0, 16, 2, 4.6, 8, C.white); q.cyl('x', 0, 16, 1.6, 8, 11, C.coral); });
  // abri de bus
  m.at(-24, 66, 0, (q) => { q.box(0, 0, 0, 26, 1, 13, M('#a9def4', { glow: '#ffd68c', tex: (x, _y, z) => mod(x, 8.6) < .8 || z < 1 ? r.white : undefined })); q.box(-1, -1, 13, 27, 6, 14.6, C.yellow); for (const x of [0, 25]) q.box(x, 4.4, 0, x + 1, 5.4, 13, C.dark); q.box(4, 1.4, 2.6, 20, 4, 4, C.wood); });

  const cars: [number, number, string, number][] = [[93, 16, '#4b93e6', 1], [107, 15, '#f8f6f1', 1], [121, 16, '#ffc93a', 1], [149, 16, '#8c5bb5', 1], [93, 44, '#1fb3a7', 1], [121, 43, '#ff6d57', 1], [135, 44, '#f8f6f1', 1], [163, 43, '#4b93e6', 1]];
  for (const [x, y, c] of cars) parked(m, x, y, c);
  const trees: [number, number, number?][] = [[-64, 26, 1], [-78, 34], [-98, 24, 2], [-66, 48, 3], [-90, 52, 1], [-116, 44], [-130, 10, 1], [-140, -24, 2], [-134, -60], [-160, -50, 1], [-150, 40, 2], [-170, 14], [96, 63, 3], [178, 62], [158, 62, 2], [180, 30, 1], [184, 50, 2], [180, 4], [116, -8, 2], [130, -20, 1], [118, -36], [134, -52, 2], [116, -66, 1], [150, -8], [152, -40, 1], [166, -62], [-20, -142], [0, -148, 1], [20, -140, 2], [42, -146], [64, -140, 1], [88, -148, 2], [110, -140], [134, -150, 1], [-10, -172, 2], [14, -178], [40, -172, 1], [70, -180, 2], [100, -176, 1], [-170, -150, 1], [-190, -170], [-30, 126, 1], [-52, 134], [-78, 128, 2], [-104, 136, 1], [4, 128, 3], [26, 134, 1], [50, 127], [76, 134, 2], [102, 128, 1], [130, 134, 3], [156, 126], [-130, 128], [-6, 150], [40, 152, 2], [90, 150, 1], [-60, 156, 1], [-160, 140, 2]];
  trees.forEach(([x, y, v = 0], i) => m.at(x, y, 0, (q) => (hash(i, 13) > .86 ? P.pine(q, 1.15) : P.tree(q, .8 + hash(i, 5) * .4, v))));
  for (const [x, y, v] of [[-58, 14, 0], [-58, 30, 1], [-58, 46, 0], [82, 20, 1], [82, 36, 0], [48, 67, 0], [58, 67, 1], [68, 67, 0], [-36, 67, 0], [-46, 67, 1], [112, 4, 0], [140, 3, 1]] as const) m.at(x, y, 0, (q) => P.bush(q, v));
  for (const [x, y] of [[10, 68], [40, 68], [-60, 68], [90, 68], [-20, 111], [60, 111], [106, -76], [-118, -76], [-118, -4], [118, 58]] as const) m.at(x, y, 0, (q) => P.lamp(q));
  for (let i = -18; i < 19; i++) for (const s of [-1, 1]) m.at(i * 18, RY + s * 20.5, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  return m;
}

/** voiture garée, avant vers le lecteur : la même que CAR.car, tournée d'un quart */
function parked(m: Model, x: number, y: number, c: string): void {
  m.at(x, y, 0, (q) => {
    q.box(-4.4, -9, 1.6, 4.4, 9, 5.4, M(c, { tex: (a, _b, z, _nx, ny) => ny > .9 && z > 3 && z < 4.6 && Math.abs(a) > 2.4 ? r.amber : undefined }));
    q.box(-3.8, -6, 5.4, 3.8, 4, 9, M(c, { tex: (_a, b, z, _nx, _ny, nz) => nz < .9 && z < 8.2 && Math.abs(b + 1) > .6 ? r.dglass : undefined }));
    for (const b of [-5.5, 5.5]) for (const s of [-1, 1]) q.cyl('x', b, 1.8, 1.9, s * 4.4 - .5, s * 4.4 + .5, C.rubber);
  });
}

import { PLANS } from '../../src/scene/routes.ts';
import { VEE } from '../../src/scene/plans/international.ts';
import { A, tone } from '../decor.ts';
import { hash, M, Model, ramp, S, type Tex } from '../engine.ts';
import { G, grass, lane, lanes, mouth, near, runway, slab, tiles } from '../ground.ts';
import { jetty, shell } from '../kit-international.ts';
import { C, CAR, mod, P, r } from '../props.ts';
import { coast, palm, sea, town } from './coast.ts';

const { abs, PI, cos, sin, atan2, floor, hypot, SQRT1_2 } = Math;
const main = A('main', '#7a5cf0'), violet = main.r, deep = tone('deep', '#4b34ab'), soft = tone('soft', '#cfc2fb'), softL = tone('floor', '#ddd3fc');
/** verre de l'aérogare : lilas le jour, violet clair la nuit */
const pale = tone('tint', '#cbc6fa', '#9a82f0'), paleL = tone('tintL', '#e8e5ff', '#d3c4ff');
/** les anneaux de l'arche, du soleil au ciel : la nuit, l'aube s'allume */
const DAWN = [ramp('#ffe9ab', { glow: '#ffe48c' }), tone('dawn1', '#ffcfa6', '#ffb765'), tone('dawn2', '#f6bcd6', '#f08bbd'), tone('tint', '#c3baf9', '#9474ee')];
const marbleA = ramp('#f4f1fa'), marbleB = ramp('#e8e4f3'), marbleC = ramp('#ddd8ec'), terraA = ramp('#f3e3cf'), terraB = ramp('#ebd7be'), gilt = ramp('#f0c463');
const sunFloor = [ramp('#ffe7b0'), tone('pool1', '#fcd9bd'), tone('pool2', '#f4d2e2'), tone('pool3', '#e4dafa')], paveA = ramp('#ece7e2'), paveB = ramp('#e0dad8'), lawn = ramp('#7cc566'), lawnL = ramp('#89cf6f');
const flowerbed = ['#ff6d57', '#ffc93a', '#ff9fb0', '#ffffff', '#b79bff'].map((c) => ramp(c));

const PARK = [168, 356] as const, sandy = ramp('#ecdcb8');
/** route de service, du boulevard au tarmac, au ras du parking ; contre-allée des taxis ; route des citernes */
const SERVICE: [number, number][] = [[312, 240], [312, 66], [331, 46], [331, -2]], RANK: [number, number][] = [[221, 236], [221, 203], [308, 203]], FUEL: [number, number][] = [[-206, 100], [-172, 100]];
/** au sud du boulevard : la rue des villas, et celle qui dessert l'hôtel */
const VILLAS: [number, number][] = [[254, 272], [254, 356], [402, 356], [402, 272]], HOTEL: [number, number][] = [[-108, 272], [-108, 342], [-35, 342], [-35, 402], [63, 402], [63, 272]], ALLEY: [number, number][] = [[-130, 327], [-108, 327]];

/** Aéroport international : terminal en V vu de face, arche de verre à l'angle, grande tour derrière elle, six places, la mer au-delà de la piste. */
export function international(): Model {
  const m = new Model(), plan = PLANS.international, RY = plan.runway, { c, hall, cut, wing, east, south, drum } = VEE;
  const half = { widebody: 55, jet: 34, turboprop: 29, tourism: 20, superjumbo: 0, supersonic: 0 }, nose = { widebody: 56, jet: 36, turboprop: 28, tourism: 18, superjumbo: 0, supersonic: 0 };

  m.box(-700, -700, -6, 700, 700, 0, M('#8fd273', { ns: 1, o: 0, hl: 0, tex: (x, y) => {
    const strip = runway(x, y - RY, 22);
    if (strip !== undefined) return strip;
    if (y > RY && y < 120 && (x < 0 || y < 0)) { const t = tarmac(x, y); if (t !== undefined) return t; }
    if (abs(y - RY) < 25) return S(G.conc, -1);
    if (x > -260 && x < -150 && y > -56 && y < 70) return y < -54.4 || y > 68.4 ? S(G.conc, -1) : slab(x, y, 26); // devant les hangars
    if (x > -240 && x < -176 && y > 163 && y < 186) return y < 164.4 || y > 184.4 || x < -238.4 ? S(G.conc, -1) : slab(x, y, 26); // devant la caserne
    if (x < -174 && y > 90 && y < 110) { const k = lane(x, y, FUEL, 5); if (k !== undefined) return k; }
    if (y < RY - 40) { const w = sea(x, y); if (w !== undefined) return w; const k = town(x, y); if (k !== undefined) return k; }
    if (y >= 216 && y < 284) return boulevard(x, y);
    if (x > 302 && y >= 0 && y < 216) {
      const d = near(x, y, SERVICE), park = x < 312 && y > 63 && y < 153;
      if (d < 8) return d < .7 && mod(y, 10) < 6 ? G.white : G.road;
      if (d < 9.4 && !park) return G.side;
    }
    if (x > 206 && x < 304 && y > 62 && y < 154) return x < 207.4 || y < 63.4 || y > 152.6 ? G.side : G.asph;
    if (x > 210 && x < 306 && y > 192 && y < 216) { const k = lane(x, y, RANK, 6.4); if (k !== undefined) return k === G.asph && abs(y - 203) < .6 && x > 232 && mod(x, 8) < 4 ? G.white : k; } // station de taxis
    if (x > -180 && x <= 0 && y >= 120 && y < 198) return x < -178 && !(y > 164 && y < 185) || y > 196 ? S(G.conc, -1) : slab(x, y, 26);
    const garden = parc(x, y);
    if (garden !== undefined) return garden;
    if (x > 0 && y > 0 && y < 216 && x < 330) return pave(x, y);
    return grass(x, y);
  } }));

  /** jardin à la française, de l'autre côté du boulevard */
  function parc(x: number, y: number): number | undefined {
    const dx = x - PARK[0], dy = y - PARK[1], d = hypot(dx, dy), a = atan2(dy, dx);
    if (d > 66 && !(abs(dx) < 4 && y > 283 && dy < 0)) return y > 283 ? lanes(x, y, [[VILLAS, 5.5], [HOTEL, 5.5], [ALLEY, 3.4]]) : undefined;
    if (d < 21) return d > 19 ? G.side : hash(floor(x / 5), floor(y)) > .87 ? G.water2 : G.water;
    if (d < 29 || d > 60 || (abs(dx) < 4 || abs(dy) < 4) || abs(abs(dx) - abs(dy)) < 5) return mod(x + y, 7) < 1 ? S(sandy, -1) : sandy;
    if (d < 32 || d > 57) return lawnL;
    const k = floor(mod(a / (PI / 4), 8)), h = hash(floor(x / 1.7), floor(y / 1.7));
    return d < 42 && h > .34 ? flowerbed[[1, 4, 0, 2, 1, 4, 0, 2][k]!]! : d > 45 && d < 47 ? S(lawn, -1) : lawnL;
  }

  /** tarmac et voies de roulage */
  function tarmac(x: number, y: number): number | undefined {
    const on = (y < 0 ? x < 372 : x > -176) && y > -132 && (y > -132 && x > -176) && x + y > -178;
    for (const s of plan.stands) {
      const a = s.yaw ?? PI / 2, along = (x - s.x) * cos(a) + (y - s.y) * sin(a), off = abs((x - s.x) * sin(a) - (y - s.y) * cos(a)), stop = nose[s.plane];
      if (off < .8 && along < stop) return G.yel;
      if (abs(along - stop) < .8 && off < 8) return G.yel;
      if (!on && along < 0 && off < (s.plane === 'widebody' ? 15 : 11)) return G.asph;
      if (on && abs(off - half[s.plane] - 1.2) < .7 && along > -half[s.plane] * .9 && along < stop + 6 && mod(along, 6) < 4) return s.bridge ? violet : G.red;
    }
    if (!on) return undefined;
    return y < -130 || x > 370 || x < -174 && !(y > -55 && y < 69) && !(y > 95 && y < 105) || x + y < -175 && !(y > -55 && x < -120) ? S(G.conc, -1) : slab(x, y, 26);
  }
  function pave(x: number, y: number): number {
    const u = x - y, v = x + y;
    const ring = hypot(x - 184, y - 184);
    if (ring < 21) return ring > 19.6 || ring < 13 ? S(soft, -1) : softL;
    if (v > cut && v < 368 && abs(u) < 20) return mod(v, 11) < 2 ? softL : soft; // tapis d'accueil, dans l'axe du portail
    if (mod(x, 12) < 1 || mod(y, 12) < 1) return S(paveB, -1);
    return (floor(x / 12) + floor(y / 12)) & 1 ? paveA : paveB;
  }
  function boulevard(x: number, y: number): number {
    const k = y < 229 ? mouth(x, y, 304, 320, 229) ?? lane(x, y, RANK, 6.4) : y < 274 ? undefined : [254, 402, -108, 63].reduce<number | undefined>((v, c) => v ?? mouth(x, y, c - 5.5, c + 5.5, 274, -1, 10, 6), undefined);
    if (k !== undefined) return k;
    if (y < 228) return x > -70 && x < 330 ? pave(x, y) : mod(x, 9) < 1 || mod(y - 216, 6) < 1 ? S(G.side, -1) : G.side;
    if (y < 229) return S(G.conc, 1);
    if (y < 240) return y > 239 && mod(x, 8) < 5 ? G.white : G.asph;
    if (y < 253 || (y >= 261 && y < 274)) return y >= 252 && y < 262 ? S(G.white, -1) : hash(floor(x), floor(y)) < .03 ? G.asph : G.road;
    if (y < 261) return y < 254 || y >= 260 ? G.conc : hash(floor(x / 2), floor(y / 2)) > .8 ? flowerbed[floor(mod(x, 90) / 18)]! : lawnL;
    return mod(x, 9) < 1 ? S(G.side, -1) : G.side;
  }

  // ——— sol du terminal
  const land = (x: number, y: number) => x > 50 && y > 50 && x + y > 160;
  const floorTex: Tex = (x, y, _z, _nx, _ny, nz) => {
    if (nz < .9) return S(violet, 1);
    const u = (x - y) * SQRT1_2, w = (x + y - c) * SQRT1_2;
    if (land(x, y)) {
      const cx = x - 118, cy = y - 118, d = hypot(cx, cy), a = atan2(cy, cx) + PI / 4; // rose des vents
      if (d < 19) {
        if (d > 17.6 || (d > 14.4 && d < 15.2)) return gilt;
        const k = mod(a, PI / 2) - PI / 4, big = abs(d * sin(k)) < (14.6 - d * cos(k)) * .3 && cos(k) > 0;
        const j = mod(a + PI / 4, PI / 2) - PI / 4, small = abs(d * sin(j)) < (10 - d * cos(j)) * .42;
        return big ? (k > 0 ? violet : deep) : small ? gilt : marbleA;
      }
      if (abs(u) < 11 && x + y > 172) return abs(u) > 9.8 ? gilt : mod(x + y, 9) < 1.4 ? S(soft, -1) : softL;
      return tiles(x, y, marbleA, marbleB, 11);
    }
    // le reflet de l'arche : un soleil au sol
    const d = hypot(u, w * 1.25);
    if (d < 62 && x + y < 160) { const a = atan2(w, u); return abs(mod(a, PI / 9) - PI / 18) * d < .8 && d > 14 ? marbleA : d < 14 ? sunFloor[0]! : abs(d - 30) < .7 || abs(d - 46) < .7 ? marbleA : sunFloor[d < 30 ? 1 : d < 46 ? 2 : 3]!; }
    if (y < wing && x > 60 && abs(y - 34) < 4) return abs(y - 34) < .8 && mod(x, 9) < 5 ? violet : tiles(x, y, marbleA, marbleB, 8);
    if (x < wing && y > 60 && abs(x - 34) < 4) return abs(x - 34) < .8 && mod(y, 9) < 5 ? violet : tiles(x, y, marbleA, marbleB, 8);
    if (y > 38 || x > 38 && x < 50) return tiles(x, y, marbleB, marbleC, 8);
    if (x > 157 && x < 221 && y < 30) return tiles(x, y, marbleA, softL, 8); // duty free
    if ((x > 114 && x < 144) || x > 234) return tiles(x, y, terraA, terraB, 7);
    if (y > 136 && y < 174) return tiles(x, y, terraA, terraB, 7);
    return tiles(x, y, softL, marbleB, 7);
  };
  m.at(0, 0, 0, () => {
    const mat = M('#f4f1fa', { ns: 1, tex: floorTex });
    m.ext('z', [[27, 27], [46, 12], [68, 3], [c, 0], [hall, 0], [hall, cut - hall], [cut - hall, hall], [0, hall], [0, c], [3, 68], [12, 46]], 0, 1, mat);
    m.box(hall, 0, 0, east, wing, 1, mat); m.box(0, hall, 0, wing, south, 1, mat); m.cyl('z', drum.x, drum.y, drum.r, 0, 1, mat);
  });

  shell(m, DAWN, deep);

  // ——— ailes : façades de verre, toits en vagues
  const pane = (u: number, z: number) => z < 3 ? deep : z < 4 ? r.white : mod(u, 11) < 1.2 || abs(z - 20) < .6 ? r.white : mod(u + z * .8, 31) < 4 || mod(u + z * .8 + 9, 31) < 1.6 ? paleL : pale;
  const lintel = A('main', '#7a5cf0', { tex: (_x, _y, z) => z > 21 && z < 22.4 ? gilt : undefined });
  const wall = M('#f8f6fd', { tex: (x, y, z, nx, ny) => ny > .9 ? pane(x - c, z) : nx > .9 ? pane(y - c, z) : undefined });
  m.at(0, 0, 0, () => {
    let from: number = c;
    for (const x of [106, 150, 228, 270]) { m.box(from, 0, 0, x - 6, 3, 30, wall); m.box(x - 6, 0, 20, x < 270 ? x + 6 : x, 3, 30, lintel); from = x + 6; }
    m.box(0, c, 0, 3, 100, 30, wall); m.box(0, 100, 20, 3, 112, 30, lintel); m.box(0, 112, 0, 3, south, 30, wall);
  });
  const arc = (mid: number): [number, number][] => Array.from({ length: 9 }, (_, i): [number, number] => [mid + 11 * cos(PI * i / 8), 31.6 + 10 * sin(PI * i / 8)]);
  const crest = (u: number, z: number, front: boolean, top: boolean): number | undefined => {
    const k = mod(u, 22) - 11, d = hypot(k / 11, (z - 31.6) / 10);
    if (front) return d > .93 ? undefined : d > .74 ? violet : abs(k) < .7 || abs(z - 31.6) < .7 ? r.white : pale;
    return top && abs(k) < 3 ? paleL : undefined;
  };
  m.at(0, 0, 0, () => {
    m.box(c, -10, 29.4, 268, 8, 32, M('#f8f6fd', { tex: (_x, _y, _z, _nx, ny) => ny > .9 ? violet : undefined }));
    m.box(-10, c, 29.4, 8, south + 1, 32, M('#f8f6fd', { tex: (_x, _y, _z, nx) => nx > .9 ? violet : undefined }));
    for (let i = 0; i < 8; i++) m.ext('y', arc(c + 11 + i * 22), -11, 9, M('#fbfaff', { tex: (x, y, z, _nx, ny, nz) => crest(x - c, z, ny > .9, nz > .9 && y < 7 && y > -9) }));
    for (let i = 0; i < 5; i++) m.ext('x', arc(c + 11 + i * 23.2), -11, 9, M('#fbfaff', { tex: (x, y, z, nx, _ny, nz) => { const k = y - c - 11 - i * 23.2; return crest(k + 11, z, nx > .9, nz > .9 && x < 7 && x > -9); } }));
  });

  // ——— tête de jetée ronde : une couronne de verre
  m.at(drum.x, drum.y, 0, (q) => {
    const back = (x: number, y: number) => x + y < 14 && !(x < -20 && y > -19), open = (x: number, y: number) => x < -8 && y > -20 && y < 26;
    const curve: Tex = (x, y, z) => pane((atan2(y, x) + PI) * 28, z);
    q.tube('z', 0, 0, drum.r, 0, 31, M('#f8f6fd', { ns: 1, tex: curve }), (x, y, z) => back(x, y) && (z > 20 || x > -14 || y > 0));
    q.tube('z', 0, 0, drum.r, 0, 7, M('#f8f6fd', { ns: 1, tex: (x, y, z) => z > 1.6 && z < 6 ? (mod((atan2(y, x) + PI) * 28, 14) < 1.2 ? undefined : paleL) : z >= 6 ? violet : undefined }), (x, y) => !back(x, y) && !open(x, y));
    q.tube('z', 0, 0, drum.r + 1, 30, 35, M('#f8f6fd', { ns: 1, hl: 0, tex: (_x, _y, z) => z < 32 ? violet : z > 33.8 ? gilt : undefined }), (x, y) => !(x < -20 && y > -16 && y < 20));
    for (const a of [-.1, .5, 1.1, 1.7]) q.cyl('z', cos(a) * 28, sin(a) * 28, .8, 0, 30, C.white);
  });

  // ——— garde-corps vitrés, cloison entre les deux côtés
  m.at(0, 0, 0, () => {
    const low = M('#f8f6fd', { tex: (x, y, z, nx) => z > 1.6 && z < 6 ? (mod(nx > .9 ? y : x, 14) < 1.2 ? undefined : paleL) : z >= 6 ? violet : undefined });
    m.box(hall - 2, wing, 0, hall, cut - hall, 7, low); m.box(wing, hall - 2, 0, cut - hall, hall, 7, low);
    m.box(hall, wing - 2, 0, 270, wing, 7, low); m.box(wing - 2, hall, 0, wing, south, 7, low); m.box(3, south - 2, 0, wing - 2, south, 7, low);
    const glass = M('#cbc6fa', { ns: 1, tex: (x, y, z, nx) => z < 2.4 || z > 9.4 || mod(nx > .9 ? y : x, 12) < 1 ? r.white : mod((nx > .9 ? y : x) + z, 23) < 4 ? paleL : pale });
    m.box(114, 49, 1, hall - 2, 50, 11, glass); m.box(49, 114, 1, 50, hall - 2, 11, glass);
  });
  portal(m);

  for (const [x, y] of [[90, 8], [8, 90], [180, 56], [56, 180], [180, 122], [122, 180], [42, 202]] as const) m.at(x, y, 1, P.plant);
  for (const [x, y] of [[120, 34], [170, 34], [220, 34], [34, 120], [34, 170], [150, 80], [80, 150], [118, 118]] as const) m.lamp(x, y, 22, 46, [255, 232, 200], x > 60 && y > 60 ? .45 : .5);
  m.lamp(60, 60, 26, 64, [255, 214, 170], .35);

  // ——— passerelles : un couloir depuis le mur, deux bras vers le gros-porteur
  for (const s of plan.stands) if (s.plane === 'jet') m.at(s.bridge![0]![0], 0, 0, (q) => jetty(q, 'y', [s.y + 17]));
  m.at(106, 0, 0, (q) => jetty(q, 'y', [-43, -57], [-35.4, -50.4]));
  m.at(0, 106, 0, (q) => jetty(q, 'x', [-43, -57], [-35.4, -50.4]));

  tower(m, 2, 2);
  surroundings(m);
  // balises bleues des longues voies, en biais
  for (const s of plan.stands) if (s.yaw) for (let k = 0; k < 12; k++) for (const o of [-24, 24]) { const [x, y] = [s.x - 78 - k * 18 + o * SQRT1_2, s.y - 78 - k * 18 - o * SQRT1_2]; if (y > RY + 30) m.at(x, y, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, M('#7fb6ff', { glow: '#7fc4ff', ns: 1 })); q.lamp(0, 0, 1, 7, [110, 170, 255], .7); }); }
  for (let i = -36; i < 34; i++) for (const s of [-1, 1]) m.at(i * 18, RY + s * 24, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  return m;
}

/** Portail de face : deux pylônes et une poutre cintrée, dans le pan coupé du hall. */
function portal(m: Model): void {
  const { cut, hall } = VEE, mid = cut / 2, at = (u: number, w = 0): [number, number] => [mid + (u + w) * SQRT1_2, mid + (w - u) * SQRT1_2], W = (hall - mid) / SQRT1_2;
  const flat = (u0: number, u1: number, w0: number, w1: number): [number, number][] => [at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)];
  m.at(0, 0, 0, () => {
    const low = M('#f8f6fd', { tex: (x, y, z) => z > 1.6 && z < 6 ? (mod((x - y) * SQRT1_2, 9) < 1 ? undefined : paleL) : z >= 6 ? violet : undefined });
    for (const s of [-1, 1]) {
      m.ext('z', flat(s * 22, s * W, -2, 0), 0, 7, low);
      m.ext('z', flat(s * 20, s * 23.4, -2.6, 1), 0, 25, main);
    }
    // poutre cintrée, plus haute au milieu
    for (let i = -6; i < 6; i++) {
      const z = (k: number) => 32 - (k / 6) ** 2 * 7, [a, b] = [i * 4.4, (i + 1) * 4.4];
      m.slab([[...at(a, -3), z(i) - 5], [...at(b, -3), z(i + 1) - 5], [...at(b, -3), z(i + 1)], [...at(a, -3), z(i)]], [4.4 * SQRT1_2, 4.4 * SQRT1_2, 0], A('main', '#7a5cf0', { glow: '#8d70ff', tex: (x, y, h, _nx, _ny, nz) => { const k = (x - y) * SQRT1_2, top = 32 - (k / 26.4) ** 2 * 7; return nz > .5 ? r.white : h < top - 3.8 ? gilt : h > top - 3.4 && h < top - 1 && mod(k + 20, 4) < 2.6 && abs(k) < 18 ? r.white : undefined; } }));
    }
    m.lamp(mid, mid, 16, 54, [225, 214, 255], .9);
  });
}

const oct = (R: number, n = 8) => Array.from({ length: n }, (_, i): [number, number] => [R * cos(PI / n + i * 2 * PI / n), R * sin(PI / n + i * 2 * PI / n)]);

/** Grande tour de contrôle : fût évasé, deux anneaux, cabine en couronne. Elle dépasse derrière l'arche, dans l'axe. */
function tower(m: Model, x: number, y: number): void {
  m.at(x, y, 0, (q) => {
    q.ext('z', oct(17), 0, 12, M('#f8f6fd', { tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? (hypot(a, b) > 14.6 ? undefined : marbleB) : z < 2 ? deep : z > 4 && z < 9 && mod(atan2(b, a) * 14, 5) > 1.2 ? r.glass : undefined }));
    [[11, 12, 20], [9.4, 20, 34], [8, 34, 56], [7.2, 56, 84]].forEach(([R, a, b]) => q.ext('z', oct(R!, 12), a!, b!, M('#fbfaff', { tex: (p, t, z, _nx, _ny, nz) => nz > .9 ? undefined : abs(p - t) < 3.6 ? (mod(z, 8) < 1 ? r.white : r.glass) : undefined })));
    q.cyl('z', 0, 0, 10, 60, 62.4, main); q.cyl('z', 0, 0, 9.4, 68, 70.4, main);
    [[8.6, 84, 87], [11.4, 87, 90], [14.4, 90, 93], [17, 93, 96]].forEach(([R, a, b], i) => q.cyl('z', 0, 0, R!, a!, b!, i & 1 ? main : M('#fbfaff')));
    q.cyl('z', 0, 0, 15.4, 96, 108, M('#a9def4', { glow: '#bfe6ff', tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? undefined : z < 97.6 || mod(atan2(b, a) * 12 / PI, 2) < .24 ? r.white : z > 105 ? r.glassL : undefined }));
    q.cyl('z', 0, 0, 18, 108, 111, M('#fbfaff', { tex: (a, b, _z, _nx, _ny, nz) => nz < .9 ? violet : hypot(a, b) > 16.4 ? gilt : undefined }));
    q.cyl('z', 0, 0, 10, 111, 114, M('#fbfaff')); q.ell(0, 0, 114, 7, 7, 4, main);
    q.cyl('z', -9, 7, 2.4, 111, 113, C.steel); q.ell(-9, 7, 115, 3.2, 3.2, 2.8, C.white);
    q.box(-.7, -.7, 117, .7, .7, 138, M('#f8f6f1', { tex: (_a, _b, z) => mod(z, 6) < 3 ? r.coral : undefined }));
    q.ell(0, 0, 138.6, 1.6, 1.6, 1.6, C.red);
    q.lamp(0, 0, 102, 46, [160, 200, 255], .9); q.lamp(0, 0, 138, 14, [255, 90, 80], .9);
  });
}

function surroundings(m: Model): void {
  const at = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f), { hall } = VEE;
  coast(m);
  // fontaine du monde, dans l'axe du portail
  at(184, 184, (q) => {
    q.cyl('z', 0, 0, 12, 0, 2.6, M('#fbfaff', { tex: (a, b, _z, _nx, _ny, nz) => nz > .9 && hypot(a, b) < 10.4 ? (hash(floor(a / 3), floor(b)) > .8 ? G.water2 : G.water) : undefined }));
    q.cyl('z', 0, 0, 3.4, 2, 7, M('#fbfaff')); q.cyl('z', 0, 0, 5, 7, 8.4, main);
    q.ell(0, 0, 17, 8.8, 8.8, 8.8, M('#5fb8f2', { glow: '#6fb4ff', hl: 0, tex: (x, y, z) => { const a = atan2(y, x), v = z - 17; return hash(floor((a + 9) * 2.6), floor(v / 2.8) + 9) + (hash(floor((a + 9) * 5.2), floor(v / 1.5)) - .5) * .5 > .56 ? ramp('#7fd069', { glow: '#7fe07a' }) : undefined; } }));
    q.tube('z', 0, 0, 11.4, 16, 18, M('#f0c463', { ns: 1, glow: '#ffd98a' }), () => true);
    q.lamp(0, 0, 16, 34, [190, 205, 255], .9);
  });
  // mâts aux couleurs du monde, le long des deux côtés du hall
  const world = [['#ff6d57', '#f8f6f1'], ['#4b93e6', '#ffc93a'], ['#1fb3a7', '#f8f6f1'], ['#ffc93a', '#ff6d57'], ['#7a5cf0', '#f8f6f1'], ['#5cb85f', '#ffc93a']] as const;
  world.forEach(([a, b], i) => { for (const left of [false, true]) at(left ? 62 + i * 11 : hall + 5, left ? hall + 5 : 62 + i * 11, (q) => { q.cyl('z', 0, 0, .7, 0, 32, C.steel); q.ell(0, 0, 32.4, 1.1, 1.1, 1.1, C.yellow); q.ext('y', [[.6, 31], [10, 30], [10, 24.4], [.6, 24]], -.3, .3, M(a, { tex: (x, _y, z) => i % 3 === 0 ? (abs(z - 27.4) < 1.1 ? ramp(b) : undefined) : i % 3 === 1 ? (x < 3.6 ? ramp(b) : undefined) : x > 3.6 && x < 7 ? ramp(b) : undefined })); }); });
  // massifs fleuris contre le hall
  const bed = (x: number, y: number, w: number, d: number) => at(x, y, (q) => {
    q.box(0, 0, 0, w, d, 2.2, M('#fbfaff'));
    q.box(.8, .8, 2.2, w - .8, d - .8, 3.8, M('#5cb85f', { hl: 0, tex: (a, b, z) => { const h = hash(floor(a / 1.6) + x, floor((b - z) / 1.6)); return h > .6 ? flowerbed[floor((a + b) / 9 + h * 1.4) % 5] : h < .2 ? lawn : undefined; } }));
  });
  for (let i = 0; i < 3; i++) { bed(54 + i * 24, hall + 2, 20, 4.6); bed(hall + 2, 54 + i * 24, 4.6, 20); }
  const bench = (x: number, y: number) => at(x, y, (q) => { q.box(0, 0, 2.2, 12, 3.4, 3.2, C.wood); q.box(0, 0, 3.2, 12, .8, 6, C.wood); for (const a of [1, 10]) q.box(a, .6, 0, a + 1, 2.8, 2.2, C.dark); });
  for (const [x, y] of [[66, 198], [86, 198], [214, 168], [232, 168], [250, 168]] as const) bench(x, y);
  // taxis à la station, et leur abri
  for (const x of [226, 249, 272]) for (const p of CAR.car('#ffc93a').p) m.solid(p, x, 200, 0);
  for (const x of [226, 249, 272]) at(x - 1, 200, (q) => q.box(-1.6, -1, 9, 1.6, 1, 10.8, C.lampOn));
  at(222, 183, (q) => { q.box(0, 0, 13, 56, 9, 14.6, main); q.box(0, 0, 14.6, 56, 9, 15.4, M('#fbfaff', { tex: (x) => mod(x, 11) > 3 && mod(x, 11) < 9 ? paleL : undefined })); for (const x of [2, 27, 52]) q.box(x, 3.6, 0, x + 1.4, 5, 13, C.steel); for (const x of [8, 34]) q.box(x, 2, 2.4, x + 14, 4.4, 3.6, C.wood); q.lamp(28, 8, 11, 40); });
  // bouche de métro : on y descend, sous un auvent de verre
  at(40, 206, (q) => { q.box(0, 0, 0, 20, 1.2, 7, M('#fbfaff')); q.box(0, 14, 0, 20, 15.2, 7, M('#fbfaff')); q.box(0, 1.2, 0, 1.2, 14, 13, main); q.box(1.2, 1.2, 0, 20, 14, .5, M('#59667f', { ns: 1, tex: (x) => mod(x, 3) < 1 ? r.ink : x < 6 ? r.ink : undefined })); q.ext('y', [[-1, 15], [18, 19], [18, 20.4], [-1, 16.4]], -1, 16.4, M('#cbc6fa', { glow: '#d3c4ff', tex: (x) => mod(x, 6) < 1 ? r.white : undefined })); for (const y of [0, 14]) q.box(15, y, 7, 16, y + 1.2, 18, C.steel); q.lamp(10, 8, 10, 30, [215, 205, 255], .9); });

  // ouest : hangars, citernes, caserne
  for (const [x, y] of [[-292, -26], [-292, 40]] as const) at(x, y, (q) => q.cyl('x', 0, 2, 29, -34, 34, A('main', '#8a72f2', { tex: (a, b, z, nx) => nx > .9 ? (abs(b) < 21 && z < 22 ? (mod(b, 10.5) < 1 ? S(r.steel, -1) : r.steel) : r.white) : mod(a, 8) < 1 ? S(tone('main', '#8a72f2'), -1) : z > 26 ? paleL : undefined })));
  for (const [x, y] of [[-216, 88], [-216, 112], [-240, 100]] as const) at(x, y, (q) => { q.cyl('z', 0, 0, 9.6, 0, 15, M('#fbfaff', { tex: (_a, _b, z, _nx, _ny, nz) => nz < .9 && z > 9 && z < 11.6 ? violet : undefined })); q.ell(0, 0, 15, 9.4, 9.4, 2.6, M('#fbfaff')); q.box(9, -1, 0, 10.4, 1, 17, C.steel); });
  at(-238, 142, (q) => { q.box(0, 0, 0, 44, 22, 17, M('#f0564f', { tex: (x, _y, z, nx, ny) => ny > .9 && z < 13 && mod(x, 14.6) > 2 && mod(x, 14.6) < 12.6 ? (mod(z, 3.4) < .8 ? r.steel : r.white) : nx > .9 && z > 5 && z < 12 ? r.glass : undefined })); q.box(-1, -1, 17, 45, 23, 19, C.white); q.box(4, 2, 19, 14, 12, 34, M('#f0564f', { tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 27 && z < 32 ? r.glass : undefined })); q.box(3, 1, 34, 15, 13, 36, C.white); });

  // éclairage public et palmiers du boulevard
  for (const x of [-250, -186, -122, -58, 6, 246, 290, 356, 420]) at(x, 225, (q) => P.lamp(q, 22));
  for (let i = -8; i < 17; i++) at(i * 34 + 6, 257, (q) => (i & 1 ? palm(q, .8) : P.bush(q, i & 2 ? 1 : 2)));
  for (const x of [-210, -138, -66, 6, 92, 158, 224, 300, 372, 450, 530]) at(x, 281, (q) => P.lamp(q, 22));
  for (const [x, y] of [[-206, -62], [374, -132], [374, -2], [-178, 118], [-178, 196], [325, 108], [324, 168]] as const) at(x, y, (q) => P.lamp(q, 26));

  // sud : grand jardin, hôtel, villas
  at(PARK[0], PARK[1], (q) => { q.cyl('z', 0, 0, 5, 0, 2, M('#fbfaff')); for (const [R, z] of [[4.4, 6], [3, 12], [1.5, 18]] as const) q.ell(0, 0, z, R, R, 6, M('#d5f1fb', { o: 0, ns: 1, glow: '#a9d8ff' })); for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; q.at(cos(a) * 14, sin(a) * 14, 0, (d) => d.ell(0, 0, 2, 1.1, 1.1, 5, M('#d5f1fb', { o: 0, ns: 1, glow: '#a9d8ff' }))); q.at(cos(a) * 52, sin(a) * 52, 0, (d) => palm(d, .8)); } q.lamp(0, 0, 5, 40, [170, 200, 255], .9); });
  for (const [x, y] of [[-29, -8], [-29, 8], [26, -8], [26, 8]] as const) at(PARK[0] + x - 6, PARK[1] + y, (q) => { q.box(0, 0, 2.2, 12, 3.4, 3.2, C.wood); q.box(0, 0, 3.2, 12, .8, 6, C.wood); });
  at(14, 372, (q) => { // hôtel : trois terrasses décalées et une piscine
    const rooms: Tex = (x, y, z, nx, ny, nz) => { if (nz > .9) return undefined; const u = nx > .9 ? y : x, k = mod(z, 9), h = hash(floor(u / 7) + 5, floor(z / 9) * 3 + (ny > .9 ? 0 : 9)); return k < 1.4 ? r.white : mod(u, 7) < 1 ? undefined : k < 4 ? violet : h > .4 ? r.glass : dimmed; };
    q.box(-40, -14, 0, 40, 14, 27, M('#f6efe6', { tex: rooms })); q.box(-40, -14, 27, 22, 8, 45, M('#f6efe6', { tex: rooms })); q.box(-40, -14, 45, 0, 2, 63, M('#f6efe6', { tex: rooms }));
    q.box(-41, -15, 63, 1, 3, 65, main); q.box(24, -11, 27, 38, 11, 27.6, M('#7cc8f2', { glow: '#8fdcff', tex: (x, y) => x < 25 || x > 37 || y < -10 || y > 10 ? r.white : undefined }));
    for (const [x, y] of [[4, 11], [14, 11], [-6, 11]] as const) q.at(x, y, 27, (d) => { d.box(-.3, -.3, 0, .3, .3, 5, C.white); d.ell(0, 0, 4.6, 3.4, 3.4, 2, C.yellow); });
    q.lamp(0, 22, 10, 50);
  });
  const house = (x: number, y: number, c: string, w = 24, d = 20) => at(x, y, (q) => {
    q.box(0, 0, 0, w, d, 12, M('#fbf1e4', { tex: (a, b, z, nx, ny) => { const u = ny > .9 ? a : nx > .9 ? b : -1, n = ny > .9 ? w : d; if (u < 0) return; if (ny > .9 && abs(u - n / 2) < 2 && z < 8) return C.woodD.r; return z > 4 && z < 9 && (abs(u - n * .22) < 2.4 || abs(u - n * .78) < 2.4) ? r.glass : z < 1.4 ? r.steel : undefined; } }));
    q.ext('x', [[-2.4, 11], [d + 2.4, 11], [d / 2, 21]], -2, w + 2, M(c, { tex: (a, _b, z, nx) => nx > .9 ? C.cream.r : mod(z, 2.6) < .8 ? S(ramp(c), -1) : mod(a, 9) < .8 ? S(ramp(c), 1) : undefined })); q.lamp(w / 2, d + 4, 6, 20);
  });
  house(268, 312, '#ff8a4d'); house(312, 326, '#7a5cf0'); house(360, 308, '#1fb3a7', 28); house(286, 366, '#ff6d57'); house(336, 376, '#ffc93a', 28); house(416, 322, '#4b93e6'); house(-98, 310, '#ff6d57', 28); house(-144, 300, '#4b93e6'); house(-76, 354, '#1fb3a7');
  // est : champ de panneaux solaires
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) at(352 + j * 40, 60 + i * 26, (q) => { for (const x of [3, 30]) q.box(x, 7, 0, x + 1.4, 8.4, 8, C.steel); q.ext('x', [[0, 12], [16, 3], [16, 4.2], [0, 13.2]], 0, 34, M('#2d4f86', { tex: (x, y, _z, _nx, _ny, nz) => nz > .5 ? (mod(x, 7) < .8 || mod(y, 5.4) < .8 ? r.steel : mod(x + y, 23) < 3 ? S(ramp('#2d4f86'), 2) : undefined) : r.white })); });

  const trees: [number, number, number?][] = [
    [-30, 208, 1], [-56, 206], [-88, 208, 2], [-120, 206, 1], [-152, 208], [-196, 190, 2], [-206, 206], [-222, 184, 1], [-250, 190, 3], [-270, 150, 1], [-278, 118], [-210, 78, 1], [-240, 76], [-186, 144, 3], [-250, 194, 2], [-292, -84, 2], [-264, -76, 3], [-306, 96, 2], [-340, 90], [-346, -66, 1], [-318, -78], [-336, -112, 2], [-352, -138, 3],
    [352, 10], [372, 26, 2], [350, 38, 1], [336, 176, 2], [350, 192], [338, 206, 1], [372, 184, 3], [392, 200], [414, 178, 1], [440, 192, 2], [446, 60, 1], [452, 96], [446, 132, 2], [470, 80, 3], [396, 12, 1], [420, -4], [444, 20, 2], [400, -40, 1], [392, -80], [410, -110, 2], [430, -60, 1], [396, -140], [470, 30, 1], [380, 40],
    [20, 300, 1], [40, 316], [84, 300, 3], [92, 326, 1], [84, 354], [80, 386, 2], [98, 396, 1], [-24, 304, 2], [-14, 322], [-54, 392, 1], [-98, 374, 3], [-122, 356], [-146, 344, 1], [-168, 320, 2], [-10, 418], [36, 420, 1], [66, 424, 2], [104, 430], [238, 300, 1], [238, 340, 3], [250, 384], [240, 414, 1], [212, 430, 2], [168, 440], [136, 436, 1], [276, 404, 2], [306, 416], [350, 412, 1], [380, 386, 2], [420, 362], [430, 300, 1], [470, 310, 2], [450, 350], [340, 300, 1], [388, 340, 3], [-196, 300], [-176, 296, 1], [306, 298, 2], [240, 440, 1], [430, 384, 3],
  ];
  trees.forEach(([x, y, v = 0], i) => at(x, y, (q) => (hash(i, 23) > .84 ? P.pine(q, 1.1) : P.tree(q, .8 + hash(i, 5) * .35, v))));
  for (const [x, y, v] of [[-10, 200, 0], [-20, 203, 1], [328, 72, 1], [326, 94, 0], [326, 122, 2], [200, 66, 1], [200, 84, 0], [200, 104, 2], [200, 124, 1], [214, 158, 0], [232, 158, 1], [250, 158, 0], [268, 158, 2], [286, 158, 1], [-184, 114, 1], [-186, 84, 0]] as const) at(x, y, (q) => P.bush(q, v));
}
const dimmed = ramp('#9fc4e4', { glow: '#4a5a92' });

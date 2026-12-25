import { PLANS } from '../../src/scene/routes.ts';
import { RING } from '../../src/scene/plans/megahub.ts';
import { tone } from '../decor.ts';
import { hash, M, Model, ramp, S, type Mat, type Tex } from '../engine.ts';
import { motorboat, sailboat } from './coast.ts';
import { G, grass, mouth, runway, slab } from '../ground.ts';
import { AQUA, at, beacon, bed, bench, bloom, bud, crest, crew, dawn1, dawn2, deep, face, front, gild, gilt, glazing, glint, gold, hedge, ivory, jet, jetty, lotus, low, main, pad, palm, pane, paneL, partition, pearl, petal, snow, soft, softL, tower, tree, WARM, WATER } from '../kit-megahub.ts';
import { C, CAR, mod, P, r } from '../props.ts';

const { abs, PI, cos, sin, atan2, exp, floor, hypot } = Math;
const marbleA = ramp('#fdf9f0'), marbleB = ramp('#f6efe1'), marbleC = ramp('#efe5d2'), pool = [ramp('#fff0c4'), tone('pool1', '#ffe3ba'), tone('pool2', '#ffd3cb'), tone('pool3', '#fff3e0')], paveA = ramp('#f3ebdd'), paveB = ramp('#e9dfce');
const FLOWERS = ['#ff8fa6', '#ffc4cf', '#ffd257', '#fff0b0', '#ffffff', '#ffd0a0', '#ff6f7d', '#ffb08a'].map((c) => ramp(c));

/** Mégahub : un anneau de verre et d'or autour d'un lac, une couronne de pétales au fond, douze places, et la lagune tout autour. */
export function megahub(): Model {
  const m = new Model(), plan = PLANS.megahub, RY = plan.runway, { size, cut, air, customs, lake, rail, west, east } = RING;
  const half = { widebody: 55, jet: 34, turboprop: 29, tourism: 20, superjumbo: 62, supersonic: 28 }, nose = { widebody: 56, jet: 36, turboprop: 28, tourism: 18, superjumbo: 64, supersonic: 59 };

  m.box(-1100, -1100, -6, 1100, 1100, 0, M('#8fd273', { ns: 1, o: 0, hl: 0, tex: (x, y) => {
    for (const [axis, wide] of [[RY, 22], [RY - 118, 20]] as const) {
      const strip = runway(x, y - axis, wide);
      if (strip !== undefined) return strip;
      if (abs(y - axis) < wide + 3 && (axis !== RY || y < RY)) return S(G.conc, -1);
    }
    const sea = waters(x, y);
    if (sea !== undefined) return sea;
    if (y > RY && (y < 345 || x > 395 && y < 424) && (x < 0 || y < 0 || x - y > size - cut || x + y < cut || x > 395) && !(x < 507 && y > 326)) { const t = tarmac(x, y); if (t !== undefined) return t; }
    if (y > RY && y < RY + 25) return S(G.conc, -1);
    const g = garden(x, y);
    if (g !== undefined) return g;
    if (y >= 424 && y < SHORE.quay) return boulevard(x, y);
    if (x > -238 && x < -44 && y > 346 && y < 424) return y > 422 && !(x > -66 && x < -50) || x > -46 || y < 347.6 && x < -198 ? S(G.conc, -1) : slab(x, y, 26);
    if (x > -20 && y > 0 && y < 424 && x < 507) return pave(x, y);
    return grass(x, y);
  } }));

  /** entre les voies de roulage : le bassin d'honneur, dans l'axe de la couronne, et des parterres en pétales */
  function garden(x: number, y: number): number | undefined {
    const u = x - y, v = (x + y) / 2;
    if (y > RY + 26 && v < -100) {
      if (abs(u) < 30 && v > -226) { const e = Math.min(30 - abs(u), v + 226, -100 - v); return e < 1.4 ? gilt : e < 4 ? (mod(u + v, 9) < 1 ? paveB : paveA) : e < 5 ? gilt : hash(floor(x / 5), floor(y / 2)) > .95 ? WATER.foam : e < 9 ? WATER.light : WATER.mid; }
      for (const [c, w] of [[-512, 19], [-346, 23], [-182, 15]] as const) if (abs(u - c) < w) return parterre(u - c, v + 700, w, 66, floor((v + 700) / 66));
    }
    if (abs(y - RY + 59) < 17 && x > -760 && x < 700) return parterre(y - RY + 59, x + 900, 15, 104, floor((x + 900) / 104));
    return undefined;
  }
  function parterre(a: number, b: number, w: number, step: number, k: number): number | undefined {
    const t = mod(b, step) / step, wide = w * sin(PI * Math.min(1, t / .88)) ** .8;
    if (t > .88 || abs(a) > wide) return undefined;
    if (abs(a) > wide - 1.2) return ramp('#5bb865');
    if (abs(a) < .8) return softL;
    return hash(floor(a / 1.5) + k * 31, floor(b / 1.5)) > .3 ? FLOWERS[mod(k, 4) * 2 + (abs(a) > wide * .55 ? 1 : 0)] : ramp('#5bb865');
  }
  /** tarmac et voies de roulage */
  function tarmac(x: number, y: number): number | undefined {
    const u = x - y, v = (x + y) / 2, on = u > -622 && u < 604 && v > -96 && v < 400 && y > -188;
    for (const s of plan.stands) {
      const a = s.yaw ?? PI / 2, along = (x - s.x) * cos(a) + (y - s.y) * sin(a), off = abs((x - s.x) * sin(a) - (y - s.y) * cos(a)), stop = nose[s.plane];
      if (off < .8 && along < stop) return G.yel;
      if (abs(along - stop) < .8 && off < 8) return G.yel;
      if (!on && along < 0 && off < (nose[s.plane] > 50 ? 15 : 11)) return off > (nose[s.plane] > 50 ? 13.6 : 9.6) ? S(G.conc, -1) : G.asph;
      if (on && abs(off - half[s.plane] - 1.2) < .7 && along > -half[s.plane] * .9 && along < stop + 6 && mod(along, 6) < 4) return s.cabs?.length === 0 ? G.red : gold;
    }
    if (!on) return undefined;
    return y < -186 || u > 602 || u < -620 || v < -95 || v > 399 ? S(G.conc, -1) : slab(x, y, 26);
  }
  function pave(x: number, y: number): number {
    const u = x - y, v = (x + y) / 2, d = hypot(x - 356, y - 356);
    if (d < 32) return d > 30 ? gilt : mod(atan2(y - 356, x - 356) / PI * 12, 2) < 1 ? softL : soft;
    if (abs(u) < 26 && v > 307 && v < 340) return abs(u) > 24 ? gilt : mod(v, 6) < 1 ? softL : soft; // tapis d'accueil, dans l'axe du portail
    if (mod(x, 12) < 1 || mod(y, 12) < 1) return S(paveB, -1);
    return (floor(x / 12) + floor(y / 12)) & 1 ? paveA : paveB;
  }
  function boulevard(x: number, y: number): number {
    const v = y - 208, k = v < 229 ? mouth(x, y, -66, -50, 437) : undefined; // sortie des camions du tri
    if (k !== undefined) return k;
    if (v < 228) return pave(x, y);
    if (v < 229) return S(G.conc, 1);
    if (v < 246) return v > 245 && mod(x, 8) < 5 ? G.white : G.asph;
    if (v < 262 || (v >= 268 && v < 284)) return v < 247 || v >= 283 ? S(G.white, -1) : hash(floor(x), floor(y)) < .03 ? G.asph : G.road;
    if (v < 268) return v < 263 || v >= 267 ? G.conc : bloom(x, y, 2) ?? ramp('#7cc566');
    return mod(x, 12) < 1 || mod(y - 492, 8) < 1 ? S(paveB, -1) : paveA;
  }

  // ——— sol de l'anneau : un pavage en éventail autour du lac
  const floorTex: Tex = (x, y, _z, _nx, _ny, nz) => {
    if (nz < .9) return S(gold, 1);
    const dx = x - lake.x, dy = y - lake.y, d = hypot(dx, dy), a = atan2(dy, dx), u = x - y, v = (x + y) / 2;
    if (d < lake.r) return lakeAt(x, y, d);
    if (d < lake.r + 6) return d > lake.r + 5 ? gilt : mod(a * 32 / PI, 1) < .08 ? S(ivory, -1) : ivory;
    if (x > 208 && x < 260 && y > air + 2 && y < 110) return x < 210 || x > 258 ? ivory : hash(floor(x / 4), floor(y)) > .9 ? WATER.light : WATER.mid; // le canal, sous les rames
    if (y > rail.y - 11 && y < rail.y + 11 && x > 160 && x < 340) return abs(y - rail.y) > 9.6 ? gilt : mod(x, 8) < 1 ? softL : marbleA;
    if (y > 60 && y < 110 && x > 160 && x < 332) return marbleC;
    if (x + y < customs && x >= air - 8 && y >= air - 8 || x + y < 150) { // le salon : un soleil qui se lève sous la couronne
      const w = v - 52, far = hypot(u, w * 2), k = atan2(w * 2, u), petals = 34 + 13 * abs(sin(k * 6)), wide = petals + 34;
      if (abs(far - petals) < 1 || abs(far - wide) < 1) return marbleA;
      return far < petals ? pool[0]! : far < wide ? (mod(k * 6 / PI, 1) < .05 ? marbleA : pool[1]!) : far < 118 ? pool[2]! : pool[3]!;
    }
    if (y < air) return y > 36 && y < 45 ? (abs(y - 40.4) < .8 && mod(x, 9) < 5 ? gold : marbleA) : (floor(x / 8) + floor(y / 8)) & 1 ? marbleB : y < 34 ? softL : marbleC;
    if (x < air) return x > 36 && x < 45 ? (abs(x - 40.4) < .8 && mod(y, 9) < 5 ? gold : marbleA) : (floor(x / 8) + floor(y / 8)) & 1 ? marbleB : x < 34 ? softL : marbleC;
    if (abs(u) < 24 && v > 250) return abs(u) > 22 ? gilt : mod(v, 6) < 1 ? softL : soft;
    const ring = floor((d - lake.r - 6) / 13), sector = floor(mod(a * (24 + ring * 4) / PI + (ring & 1) * .5, 1e3));
    if (abs(d - 104) < .8 || abs(d - 156) < .8) return gilt;
    return (ring + sector) & 1 ? marbleA : marbleB;
  };
  function lakeAt(x: number, y: number, d: number): number {
    const h = hash(floor(x / 4), floor(y / 1.6)), ripple = mod(hypot(x - RING.tower.x, y - RING.tower.y) - 18, 11) < 1.2 && hash(floor(x / 6), floor(y / 6)) > .45;
    return d > lake.r - 1.4 || (ripple && h > .3) || h > .965 ? WATER.foam : h > .9 ? WATER.light : d > lake.r - 9 ? WATER.light : d > lake.r - 24 ? WATER.mid : WATER.deep;
  }
  const octagon: [number, number][] = [[cut, 0], [size - cut, 0], [size, cut], [size, size - cut], [size - cut, size], [cut, size], [0, size - cut], [0, cut]];
  m.at(0, 0, 0, () => { m.ext('z', octagon, 0, 1, M('#fdf9f0', { ns: 1, tex: floorTex })); });

  // ——— murs du fond : verre, bandeau, petits pétales ; et la grande couronne, de face
  const wall = (door: (u: number) => boolean): Mat => M('#fdfaf4', { tex: (x, y, z, nx, ny) => ny > .9 ? (door(x) ? glazing(x, z) : gilt) : nx > .9 ? (door(y) ? glazing(y, z) : gilt) : undefined }), solid = wall(() => true);
  const doors = [[106, 118], [145, 157], [243, 255]] as const;
  m.at(0, 0, 0, () => {
    for (const [k, list] of [[0, doors], [1, [doors[0], doors[2]]]] as const) {
      const part = (a: number, b: number, z: number) => (k ? m.box(0, a, z, 3, b, 30, solid) : m.box(a, 0, z, b, 3, 30, solid));
      let from: number = cut;
      for (const [a, b] of list) { if (a > from) part(from, a, 0); part(a, b, 20); from = b; }
    }
    m.box(cut, -10, 29.6, size - cut, 5, 32, M('#fdfaf4', { tex: (_x, _y, _z, _nx, ny) => ny > .9 ? gold : undefined })); m.box(-10, cut, 29.6, 5, size - cut, 32, M('#fdfaf4', { tex: (_x, _y, _z, nx) => nx > .9 ? gold : undefined }));
    // les deux pans de profil : on n'en voit que la tranche
    for (const s of [0, 1]) { const q = (x: number, y: number): [number, number] => (s ? [y, x] : [x, y]); m.ext('z', [q(255, 0), q(318, 63), q(316, 65), q(253, 2)], 0, 30, M('#fdfaf4', { tex: (_x, _y, z) => z > 27 ? gilt : undefined })); m.ext('z', [q(318, 63), q(360, 105), q(358, 107), q(316, 65)], 0, 7, low); }
  });
  m.at(0, 0, 32, () => { crest(m, 'x', cut, 6, 25, 0, 21); crest(m, 'y', cut, 6, 25, 0, 21); });
  m.at(0, 0, 0, () => {
    face(m, -cut, cut, 51, 53.5, 0, 26, M('#fdfaf4', { tex: front((u, z) => z < 3 ? deep : z < 4 ? snow : z > 23.4 ? gilt : mod(u + 105, 15) < 1.2 ? snow : mod(u + z * .8, 41) < 5 ? paneL : pane) }));
    for (const [u, w, h, turn, v] of [[84, 14, 34, .5, 48], [62, 19, 52, .36, 49], [34, 25, 72, .19, 50]] as const) for (const s of [-1, 1]) petal(m, s * u, v, 24, w, h, s * turn);
    petal(m, 0, 52, 24, 29, 88);
    m.lamp(...at(0, 60), 40, 88, WARM, .5);
  });
  // fines aiguilles aux angles
  for (const [x, y, h] of [[cut - 1, 1, 48], [1, cut - 1, 48], [size - cut, 1, 58], [1, size - cut, 58]] as const) m.at(x, y, 0, (q) => { q.cyl('z', 0, 0, 2.4, 0, h, pearl); q.cyl('z', 0, 0, 3.2, h - 12, h - 10, main); q.ell(0, 0, h + 3, 3.2, 3.2, 5.6, gild); q.box(-.4, -.4, h + 8, .4, .4, h + 14, gild); q.lamp(0, 0, h + 2, 20, WARM, .8); });

  // ——— cloisons entre pistes et ville, garde-corps du côté de la ville
  m.at(0, 0, 0, () => {
    m.box(customs - air, air - 1, 1, size - cut + air - 3, air, 11, partition); m.box(air - 1, customs - air, 1, air, size - cut + air - 3, 11, partition);
    m.box(size - 2, cut, 0, size, size - cut, 7, low); m.box(cut, size - 2, 0, 107, size, 7, low); m.box(123, size - 2, 0, size - cut, size, 7, low);
    for (const s of [-1, 1]) face(m, Math.min(s * 26, s * cut), Math.max(s * 26, s * cut), 306, 307.4, 0, 7, low);
  });
  portal(m);
  lakeside(m);
  tower(m);

  // ——— passerelles et jetées fermées
  jetty(m, 'y', 112, -1, -61, [{ at: -46.8, to: 76.6 }, { at: -61, to: 62.5 }]);
  jetty(m, 'x', 112, -1, -61, [{ at: -46.8, to: 76.6 }, { at: -61, to: 62.5 }]);
  jetty(m, 'y', 151, -1, -78);
  jetty(m, 'y', 249, -1, -92, [{ at: -77, to: 244.4 }, { at: -91, to: 244.4 }]);
  jetty(m, 'x', 249, -1, -85, [{ at: -71, to: 214.3 }, { at: -85.1, to: 200.1 }]);
  jetty(m, 'y', -108, west[1], 246.9, [{ at: 261, to: -141.7 }, { at: 246.9, to: -155.9 }]);
  jetty(m, 'y', -244, west[1], 269.5, [{ at: 269.5, to: -270.8 }]);
  jetty(m, 'x', 104, east[2], 492, [{ at: 477.7, to: 83.6 }, { at: 492, to: 69.5 }]);
  pier(m, west); pier(m, east);
  // galerie de verre au-dessus du jardin, de l'anneau à la jetée de droite
  m.at(0, 0, 0, () => { m.box(size - 4, 140, 12, east[0] + 2, 150, 22, M('#fdfaf4', { tex: (x, _y, z, _nx, ny, nz) => nz > .9 ? (mod(x, 12) < 1.2 ? gold : undefined) : ny > .9 && z > 14 && z < 20 ? (mod(x, 6) < 1 ? undefined : pane) : z < 13 ? gold : undefined })); m.box(376, 143, 0, 379, 147, 12, C.steel); });

  for (const [x, y] of [[100, 14], [14, 100], [238, 52], [52, 238], [253, 194], [352, 150], [352, 210], [246, 116], [64, 224], [128, 352], [240, 352], [92, 316]] as const) m.at(x, y, 1, P.plant);
  for (const [x, y, k] of [[130, 36, .5], [190, 36, .5], [240, 30, .5], [36, 130, .5], [36, 190, .5], [30, 240, .5], [130, 100, .35], [100, 130, .35], [300, 90, .45], [270, 150, .4], [90, 200, .45], [130, 270, .45], [200, 300, .5], [270, 280, .55], [330, 230, .5], [160, 320, .55], [240, 330, .5], [300, 240, .45], [70, 270, .5], [230, 262, .45]] as const) m.lamp(x, y, 24, 52, WARM, k);

  surroundings(m);
  lagoon(m);
  // balises : bleues le long des voies, blanches au bord des pistes
  for (const s of plan.stands) if (s.yaw) { const [c, n] = [cos(s.yaw), sin(s.yaw)]; for (let k = 0; k < 26; k++) for (const o of [-20, 20]) { const d = 108 + k * 26, [x, y] = [s.x - d * c + o * n, s.y - d * n - o * c]; if (y > RY + 34 && abs(x - y) < 720 && x + y > -790) beacon(m, x, y, '#7fc4ff', [110, 170, 255]); } }
  for (let i = -44; i < 40; i++) for (const s of [-1, 1]) for (const [axis, wide] of [[RY, 24], [RY - 118, 22]] as const) m.at(i * 18, axis + s * wide, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  return m;
}

/** jetée fermée : une longue galerie de verre, son toit nacré percé de verrières en pétales */
function pier(m: Model, [x0, y0, x1, y1]: readonly [number, number, number, number]): void {
  const long = x1 - x0 > y1 - y0, mid = long ? (y0 + y1) / 2 : (x0 + x1) / 2;
  const glass: Tex = (x, y, z, nx, ny, nz) => {
    const [a, b] = long ? [x - x0, y - mid] : [y - y0, x - mid];
    if (nz > .9) { const k = mod(a, 34) - 17, w = 11 * Math.sqrt(Math.max(0, 1 - (k / 14) ** 2)); return abs(b) < w ? (abs(b) > w - 1.6 ? gilt : abs(k) < .7 || abs(b) < .6 ? snow : abs(k) < 5 ? paneL : pane) : undefined; }
    return z < 3 ? deep : z > 18 ? gold : mod(nx > .9 ? y : x, 9) < 1 || abs(z - 12) < .6 ? snow : mod((nx > .9 ? y : x) + z, 29) < 4 ? paneL : pane;
  };
  m.at(0, 0, 0, () => { m.box(x0, y0, 0, x1, y1, 20, M('#fdfaf4', { tex: glass })); m.box(x0 - 1.4, y0 - 1.4, 20, x1 + 1.4, y1 + 1.4, 22, M('#fdfaf4', { tex: (x, y, _z, _nx, _ny, nz) => nz > .9 ? glass(x, y, 20, 0, 0, 1) : gold })); });
  for (let k = 20; k < (long ? x1 - x0 : y1 - y0); k += 48) m.lamp(long ? x0 + k : x1 + 6, long ? y1 + 6 : y0 + k, 10, 34, WARM, .8);
}

/** Portail de face : deux grands pétales penchés l'un vers l'autre, et une enseigne suspendue. */
function portal(m: Model): void {
  m.at(0, 0, 0, () => {
    for (const s of [-1, 1]) {
      face(m, s * 30 - 4, s * 30 + 4, 305, 308.6, 0, 9, pearl);
      petal(m, s * 34, 307.4, 5, 10, 44, -s * .34); petal(m, s * 44, 306, 5, 8, 28, s * .12);
    }
    face(m, -15, 15, 306.4, 307.6, 34, 44, { ...main, r: tone('main', '#efa524', '#ffb83a'), tex: front((u, z) => { const q = floor(u + 4.5), k = floor(44 - z); return z < 35 || z > 43 || abs(u) > 14 ? glint.r : ['....#....', '....#....', '...###...', '.#######.', '#########', '....#....', '...###...'][k - 1]?.[q] === '#' ? snow : undefined; }) });
    m.lamp(...at(0, 314), 16, 60, WARM, .9);
  });
}

/** le lac : margelle, fleurs de lotus, jets d'eau, et la passerelle qui mène à la tour */
function lakeside(m: Model): void {
  const { lake: { x, y, r: R }, tower: { y: ty } } = RING;
  m.at(x, y, 1, (q) => {
    // margelle basse, ouverte là où passe la passerelle
    q.tube('z', 0, 0, R + 4, 0, 2.4, M('#fdfaf4', { ns: 1, tex: (_a, _b, z) => z > 1.6 ? gilt : undefined }), (a, b) => !(b > 0 && a > -7 && a < 11));
    for (const [a, b, s] of [[-34, 12, 1.5], [-20, 34, 1.2], [26, 26, 1.4], [40, 4, 1.1], [-44, -14, 1.1], [-14, 8, 1], [30, -24, 1.2]] as const) q.at(a, b, 0, (d) => { d.at(-6 * s, 3 * s, 0, (e) => pad(e, 3.6 * s)); d.at(5 * s, 4 * s, 0, (e) => pad(e, 2.6 * s)); lotus(d, s); d.lamp(0, 0, 3, 16, [255, 170, 190], .7); });
    for (const a of [.15, .55, 2.5, 2.9, 3.4, 5.9]) q.at(cos(a) * 46, sin(a) * 46, 0, (d) => { jet(d, 9); d.lamp(0, 0, 2, 14, AQUA, .8); });
    for (const [a, b] of [[-30, -28], [44, 26], [-42, 30]] as const) q.lamp(a, b, 2, 34, AQUA, .8);
  });
  // passerelle
  m.at(182, 0, 1, (q) => {
    q.box(-5, ty + 14, 0, 5, 246, 1.2, M('#e0a468', { tex: (_a, b, _z, _nx, _ny, nz) => nz > .9 ? (mod(b, 3) < .8 ? S(C.wood.r, -1) : undefined) : gilt }));
    for (const s of [-5.6, 4.8]) { q.box(s, ty + 20, 0, s + .8, 243, 4.6, M('#fdfaf4', { ns: 1, tex: (_a, b, z) => z > 3.6 ? gold : mod(b, 8) < 1.4 ? undefined : z < 1.4 ? gilt : paneL })); for (let k = ty + 24; k < 243; k += 23) q.at(s + .4, k, 0, (d) => { d.ell(0, 0, 5.4, 1.2, 1.2, 1.4, glint); d.lamp(0, 0, 4, 13, WARM, .7); }); }
  });
}

function surroundings(m: Model): void {
  const put = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f), { size } = RING;
  // parvis : la grande fontaine lotus
  put(356, 356, (q) => {
    q.cyl('z', 0, 0, 19, 0, 2.8, M('#fdfaf4', { tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? (hypot(a, b) < 17.4 ? (hash(floor(a / 3), floor(b)) > .84 ? WATER.foam : hypot(a, b) > 12 ? WATER.light : WATER.mid) : gilt) : z > 2 ? gilt : undefined }));
    q.at(0, 0, 2.8, (d) => lotus(d, 2.5)); q.at(0, 0, 10, (d) => jet(d, 20, 1.4));
    for (let i = 0; i < 8; i++) { const a = PI / 8 + i * PI / 4; q.at(cos(a) * 14, sin(a) * 14, 2.6, (d) => jet(d, 6, .8)); }
    q.lamp(0, 0, 8, 50, AQUA, 1);
  });
  // allées de palmiers, massifs et bancs
  for (const [x, y] of [[338, 402], [286, 396], [374, 330], [394, 366], [376, 400]] as const) put(x, y, (q) => palm(q, .95));
  for (let i = 0; i < 4; i++) bed(m, 130 + i * 30, size + 3, 26, 6, i);
  for (let i = 0; i < 4; i++) bed(m, size + 3, 156 + i * 26, 6, 22, i + 1);
  bed(m, 336, 380, 5, 14, 1); bed(m, 380, 336, 14, 5, 2);
  for (const [x, y] of [[132, 400], [156, 400], [250, 384], [176, 384]] as const) bench(m, x, y);
  for (const [x, y] of [[126, 376], [160, 378], [196, 376], [240, 372], [272, 372], [392, 320], [384, 296], [380, 270]] as const) put(x, y, (q) => bud(q, 20, 40));
  // embarcadère couvert, d'où l'on repart
  put(196, 402, (q) => { q.box(0, 0, 0, 28, 1.2, 14, M('#ffe4bd', { ns: 1, tex: (x, _y, z) => mod(x, 9) < 1 || z < 1.4 ? snow : pane })); q.box(0, 1.2, 0, 1.2, 14, 14, main); q.ext('y', [[-2, 14], [30, 17], [30, 18.6], [-2, 15.6]], -2, 16, M('#fdfaf4', { tex: (x, _y, _z, _nx, _ny, nz) => nz > .5 ? (mod(x, 11) > 3 && mod(x, 11) < 9 ? paneL : undefined) : gold })); for (const y of [2, 13]) q.box(26, y, 0, 27.2, y + 1.2, 17, C.steel); q.box(5, 2, 2.4, 19, 4.6, 3.6, C.wood); q.lamp(14, 9, 11, 36, WARM, .9); });
  // taxis
  for (const x of [250, 273]) for (const p of CAR.car('#ffc93a').p) m.solid(p, x, 446, 0);
  // jardin entre l'anneau et la jetée de droite : un ruisseau et des cerisiers
  for (const [x, y, s, v] of [[380, 112, .8, 3], [384, 172, .75, 3], [378, 196, .6, 0], [386, 236, .8, 3], [380, 258, .65, 2]] as const) tree(m, x, y, s, v);
  hedge(m, 372, 278, 22, 4); for (const y of [126, 180, 220]) put(378, y, (q) => P.bush(q, 1));

  // bassin d'honneur : une file de lotus et de jets d'eau
  for (let v = -212; v < -108; v += 17) { const [x, y] = at(0, v); put(x, y, (q) => { lotus(q, 1.2, ...(mod(v, 34) < 17 ? ['#ffd9a0', '#ffc878'] : ['#ff9fb4', '#ff8fae']) as [string, string]); q.lamp(0, 0, 3, 24, AQUA, .8); }); for (const s of [-1, 1]) put(...at(s * 10, v + 7), (q) => { jet(q, 12); q.lamp(0, 0, 2, 13, AQUA, .7); }); }
  for (const [u, v, z, a, b, s] of [[-626, -270, 34, '#ff8fa6', '#fdfaf4', 1.15], [-512, -330, 44, '#efa524', '#fdfaf4', 1], [250, -292, 40, '#1fb3a7', '#ffd257', 1], [-182, -345, 60, '#ffd257', '#ff6d57', .9]] as const) balloon(m, ...at(u, v), z, [a, b], s);
  crew(m, 4, PLANS.megahub.stands.filter((s) => s.plane === 'superjumbo')[2]!, 451, 17, true, true);
  control(m, 420, -196);
  // zone technique, à gauche : caserne, citernes, hangars en pétales
  for (const [x, y] of [[-268, 372], [-268, 404]] as const) put(x, y, (q) => { for (const [k, R] of [[0, 15], [1, 13]] as const) q.cyl('x', 0, 0, R, -34 + k * 4, 30 + k * 4, M('#fdfaf4', { tex: (a, b, z, nx) => nx > .9 ? (abs(b) < 10 && z < 11 ? (mod(b, 5) < .8 ? S(r.steel, -1) : r.steel) : z > 11.4 && abs(b) < 7 ? pane : undefined) : mod(a, 13) < 2 ? gold : z > 11 && mod(a, 13) > 4 && mod(a, 13) < 11 ? paneL : undefined })); });
  for (const [x, y] of [[-206, 356], [-206, 380], [-206, 404]] as const) put(x, y, (q) => { q.cyl('z', 0, 0, 8, 0, 13, M('#fdfaf4', { tex: (_a, _b, z, _nx, _ny, nz) => nz < .9 && z > 8 && z < 10.4 ? gold : undefined })); q.ell(0, 0, 13, 7.8, 7.8, 2.4, pearl); q.box(7.4, -1, 0, 8.8, 1, 15, C.steel); });
  // éclairage public et palmiers du boulevard
  for (let i = -9; i < 19; i++) { put(i * 34 + 6, 473, (q) => (i & 1 ? palm(q, .85) : P.bush(q, i & 2 ? 1 : 2))); }
  for (const x of [-330, -266, -202, -138, -78, -10, 54, 118, 182, 400, 464, 528, 580]) put(x, 432, (q) => bud(q, 22));
  for (let x = -330; x < 600; x += 62) put(x, 496, (q) => bud(q, 20));
  for (const [x, y] of [[-36, 352], [-206, 416], [507, 338], [509, 412], [604, 4], [330, -182], [180, -184], [-344, 306], [446, 330]] as const) put(x, y, (q) => bud(q, 26, 44));

  // jardins : de larges bosquets en fleurs
  const trees: [number, number, number?][] = [
    [-20, 350, 3], [-30, 372], [-14, 396, 1], [-34, 410, 3], [-352, 350, 1], [-366, 380], [-340, 410, 3], [-374, 420, 2], [-404, 396, 1],
    [512, 352, 3], [530, 372], [520, 396, 1], [548, 344, 2], [560, 392, 3], [580, 360], [574, 412, 1], [604, 380, 2], [546, 418], [600, 414, 3], [596, 330, 1], [630, 340], [640, 300, 3], [668, 270, 1], [690, 220], [660, 224, 2], [636, 256], [612, 288, 1], [700, 170, 3], [724, 140, 1], [676, 190], [570, 318, 2], [540, 312, 1],
    [-420, 252, 1], [-440, 220], [-410, 290, 3], [-452, 190, 2], [-436, 268], [-398, 330, 1], [-470, 232, 3], [-450, 300], [-424, 350, 2],
    [-300, 90, 1], [-280, 70, 3], [-318, 72], [-330, 110, 2], [-296, 46], [-352, 80, 1], [-344, 40, 3], [-320, 20], [-372, 56, 2], [-196, -8, 1], [-214, -30], [-230, 4, 3], [-250, -20, 1], [-206, -58, 2], [-240, -56], [-268, -44, 1], [-222, -86, 3], [-262, -82], [-290, -70, 2], [-244, -112, 1], [-284, -104], [-312, -98, 3], [-300, -132, 1], [-334, -124],
    [-60, -136, 1], [-76, -160], [-52, -182, 3], [-94, -176, 1], [-84, -204, 2], [-118, -200], [-46, -214, 1], [-140, -222, 3], [-108, -228], [-20, -204, 2], [6, -216, 1], [30, -206], [58, -218, 3], [88, -208, 1], [112, -222], [164, -214, 2], [192, -224, 1], [260, -212, 3], [290, -222], [316, -208, 1], [345, -224, 2],
    ...([[-560, -300], [-548, -200], [-470, -220], [-474, -290, 1], [-556, -250, 3], [-468, -150, 2], [-640, -230, 1], [-660, -180, 3], [-648, -120], [-672, -250, 2], [-640, -300, 1], [-386, -190, 1], [-388, -260, 3], [-304, -215, 1], [-302, -280], [-384, -330, 2], [-306, -340, 3], [-66, -240, 3], [66, -238, 3], [-48, -262, 1], [48, -258, 1], [-140, -268], [-226, -292, 3], [-136, -350, 1], [-230, -230, 2]] as const).map(([u, v, k]): [number, number, number] => [...at(u, v), k ?? 0]),
    [470, -214, 1], [500, -222], [526, -206, 3], [456, -232, 2], [552, -218, 1], [398, -228], [372, -212, 3],
  ];
  trees.forEach(([x, y, v = 0], i) => { if (!clear(x, y)) return; put(x, y, (q) => (hash(i, 23) > .86 ? palm(q, 1) : P.tree(q, .85 + hash(i, 5) * .35, v))); });
}
/** ni sur une piste, ni sur une voie de roulage */
function clear(x: number, y: number): boolean {
  return PLANS.megahub.stands.every((s) => { const a = s.yaw ?? PI / 2, along = (x - s.x) * cos(a) + (y - s.y) * sin(a), off = abs((x - s.x) * sin(a) - (y - s.y) * cos(a)); return along > 80 || off > (s.plane === 'superjumbo' || s.plane === 'widebody' ? 64 : 40); });
}

/** Tour de contrôle : un bouton de lotus au bout de sa tige. */
function control(m: Model, x: number, y: number): void {
  m.at(x, y, 0, (q) => {
    q.cyl('z', 0, 0, 15, 0, 9, M('#fdfaf4', { tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? (hypot(a, b) > 13.4 ? gilt : bloom(a, b, 1) ?? ramp('#7cc566')) : z > 3 && z < 7 && mod(atan2(b, a) * 15, 6) > 1.2 ? pane : z < 1.6 ? deep : undefined }));
    [[7, 9, 24], [5.6, 24, 46], [4.6, 46, 70]].forEach(([R, a, b]) => q.cyl('z', 0, 0, R!, a!, b!, M('#fdfaf4', { tex: (p, t, z, _nx, _ny, nz) => nz > .9 ? undefined : abs(p - t) < 2.6 ? (mod(z, 7) < 1 ? snow : r.glass) : undefined })));
    [[7, 70, 73], [10, 73, 76], [12.6, 76, 79]].forEach(([R, a, b], i) => q.cyl('z', 0, 0, R!, a!, b!, i & 1 ? main : pearl));
    q.cyl('z', 0, 0, 11.4, 79, 88, M('#a9def4', { glow: '#bfe6ff', tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? undefined : z < 80.4 || mod(atan2(b, a) * 10 / PI, 2) < .24 ? snow : z > 85.6 ? r.glassL : undefined }));
    q.cyl('z', 0, 0, 13.4, 88, 90.4, M('#fdfaf4', { tex: (_a, _b, _z, _nx, _ny, nz) => nz < .9 ? gold : undefined })); q.ell(0, 0, 90, 9, 9, 9, M('#fdfaf4', { tex: (a, b, z) => mod(atan2(b, a) / PI * 5, 1) < .14 || z > 97 ? gilt : dawn2 && z > 95 ? dawn1 : undefined }));
    q.box(-.5, -.5, 98, .5, .5, 114, gild); q.ell(0, 0, 114.6, 1.5, 1.5, 1.5, C.red); q.lamp(0, 0, 84, 40, [160, 205, 255], .9); q.lamp(0, 0, 114, 14, [255, 90, 80], .9);
  });
}

/* ---------- la lagune ---------- */
/** La lagune : l'aéroport est une île. Au premier plan, la cité et sa grande roue ; à droite, le pont à haubans ; au fond, un atoll de villas sur pilotis. */
const seas = ['#b9f0e6', '#86e2e4', '#58cbe4', '#3fb3e0', '#37a3d8'].map((c) => ramp(c)), glow = ramp('#c9f5f4'), foam = ramp('#ffffff'), sand = ramp('#f7e6bd'), sandD = ramp('#ecd5a2'), quayA = ramp('#f3ebdd'), quayB = ramp('#e2d6c2');
const SHORE = { quay: 508 };
/** le rivage : un quai tout droit, puis une côte qui remonte à droite */
const south = (x: number): number => 520 - 470 / (1 + exp((690 - x) / 34)) + (x > 540 ? 5 * sin(x * .06) : 0);
const north = (x: number): number => -424 - 8 * sin(x * .015 + 2) - 5 * sin(x * .043);
const CITY = { x: 262, y: 806, r: 92 }, ISLES: [number, number, number][] = [[-120, -560, 22], [-20, -610, 15], [-10, -520, 13], [110, -560, 26], [60, -660, 14], [210, -510, 14], [-210, -500, 12], [170, -640, 17]];

function waters(x: number, y: number): number | undefined {
  if (y > 300) {
    const d = y - south(x);
    if (y >= 424 && y < SHORE.quay) return undefined; // le boulevard, puis le pont
    if (d < 0) { if (y >= SHORE.quay) return d > -1.4 ? gilt : mod(x, 12) < 1 || mod(y - 508, 6) < 1 ? quayB : quayA; return d > -13 && x > 590 ? (d > -4 ? sandD : sand) : undefined; }
    const isle = hypot((x - CITY.x) / 1.35, y - CITY.y) - CITY.r;
    if (isle < 0) return isle > -3 ? gilt : mod(x, 34) < 9 || mod(y, 38) < 9 ? (mod(x, 34) < 1 || mod(y, 38) < 1 ? quayB : quayA) : ramp('#86cf72');
    return wave(x, y, Math.min(d, isle), d < 6);
  }
  if (y < -300) {
    const d = north(x) - y;
    if (d < -10) return undefined;
    if (d < 0) return d < -8 ? sandD : sand;
    let near = d;
    for (const [a, b, R] of ISLES) { const k = hypot((x - a) / 1.25, y - b) - R; if (k < 0) return k > -2.4 ? sandD : k > -5 ? sand : hash(floor(x), floor(y)) > .8 ? ramp('#9fdb80') : ramp('#86cf72'); near = Math.min(near, k); }
    return wave(x, y, near, d < 8);
  }
  if (x > 560 && y > 40) { const d = y - south(x); if (d < 0) return d > -12 ? (d > -4 ? sandD : sand) : undefined; return wave(x, y, d, d < 8); }
  return undefined;
}
function wave(x: number, y: number, d: number, edge: boolean): number {
  const h = hash(floor(x / 5), floor(y / 2)), k = d + 7 * sin(x * .045 + y * .02) + 5 * sin(y * .07);
  if (d < 1.4 || (d > 5 && d < 6.2 && mod(x + 7 * sin(y), 23) < 14 && !edge)) return foam;
  return h > .965 ? glow : seas[k < 12 ? 0 : k < 32 ? 1 : k < 72 ? 2 : k < 130 ? 3 : 4]!;
}

const lit = ramp('#a9c9dc', { glow: '#ffd68c' }), warm = ramp('#c6d4d8', { glow: '#ffb35f' }), dim = ramp('#98b8d2', { glow: '#3a4a86' });
/** façade de tour : bandes de fenêtres, une sur trois éteinte la nuit */
const windows = (c: string, seed: number, w = 4, strips = false): Tex => (x, y, z, nx, ny, nz) => {
  if (nz > .75) return undefined;
  const u = nx > .9 ? y : ny > .9 ? x : atan2(y, x) * 12, h = hash(floor(u / w) + seed, floor(z / 5) * 3 + (nx > .9 ? 40 : 0));
  return z < 3 ? ramp(c) : mod(z, 5) > 1.7 && (strips || mod(u, w) > 1.2) ? (h > .62 ? lit : h > .36 ? warm : dim) : undefined;
};
function city(m: Model): void {
  const t = (x: number, y: number, f: (q: Model) => void) => m.at(CITY.x + x, CITY.y + y, 0, f);
  const block = (q: Model, w: number, d: number, z0: number, z1: number, c: string, seed: number, strips = false) => { q.box(-w, -d, z0, w, d, z1, M(c, { tex: windows(c, seed, 4, strips) })); q.box(-w - .8, -d - .8, z1, w + .8, d + .8, z1 + 1.4, pearl); };
  const round = (q: Model, R: number, z0: number, z1: number, c: string, seed: number) => { q.cyl('z', 0, 0, R, z0, z1, M(c, { tex: windows(c, seed, 4, true) })); q.cyl('z', 0, 0, R + 1, z1, z1 + 1.6, main); };
  // la tour-pétale, la tour d'or et leurs voisines : chacune sa coiffe
  t(-20, -30, (q) => { round(q, 13, 0, 64, '#f4ead8', 3); round(q, 10, 65.6, 92, '#fbf3e4', 9); q.ell(0, 0, 93, 9, 9, 13, M('#fdfaf4', { glow: '#ffd9a0', tex: (a, b) => mod(atan2(b, a) / PI * 4, 1) < .16 ? gilt : undefined })); q.box(-.5, -.5, 104, .5, .5, 118, gild); q.lamp(0, 0, 96, 34, WARM, .9); });
  t(32, -44, (q) => { block(q, 13, 11, 0, 52, '#e8d9c0', 13); block(q, 9, 8, 53, 74, '#f1e5cf', 15); q.ext('y', [[-9, 75], [9, 75], [0, 92]], -7, 7, M('#f0b64a', { glow: '#ffcf7a', tex: (_a, _b, z) => mod(z, 4) < 1 ? S(gilt, -1) : undefined })); q.lamp(0, 8, 78, 26, WARM, .8); });
  t(12, 8, (q) => { block(q, 15, 12, 0, 40, '#dfe9ec', 19, true); q.box(-10, -8, 41.4, 10, 8, 42.4, M('#7ccf6d', { ns: 1 })); q.at(-4, 0, 42, (d) => P.tree(d, .5, 3)); q.at(5, 2, 42, (d) => P.tree(d, .45, 0)); });
  t(-54, -8, (q) => { block(q, 12, 14, 0, 46, '#f3e3d6', 23); q.cyl('z', 0, 0, 7, 47, 53, main); q.ell(0, 0, 53, 6.6, 6.6, 5, M('#ffc9c2', { glow: '#ff9fa0' })); });
  t(62, -10, (q) => { round(q, 12, 0, 46, '#e6eef0', 29); round(q, 8, 47.6, 60, '#f3f7f7', 31); q.box(-.4, -.4, 61, .4, .4, 72, C.steel); });
  t(-34, 32, (q) => block(q, 14, 10, 0, 28, '#f7ecd9', 37)); t(-78, 22, (q) => block(q, 10, 12, 0, 22, '#e9dfe6', 41)); t(44, 36, (q) => block(q, 14, 10, 0, 32, '#fbf0dc', 43)); t(84, 26, (q) => block(q, 10, 9, 0, 20, '#e4ecee', 47)); t(-4, 54, (q) => block(q, 12, 9, 0, 18, '#f3e3d6', 53)); t(-52, -48, (q) => block(q, 11, 9, 0, 34, '#e6eef0', 59)); t(78, -46, (q) => block(q, 11, 10, 0, 30, '#f7ecd9', 61)); t(-92, -14, (q) => block(q, 9, 9, 0, 26, '#fbf0dc', 67)); t(104, -8, (q) => block(q, 9, 10, 0, 24, '#f3e3d6', 71));
  for (const [x, y] of [[-66, 48], [22, 60], [-104, 12], [112, 16], [-26, -70], [6, -78], [54, -72], [66, 54], [-16, 74], [34, 78]] as const) t(x, y, (q) => palm(q, .8));
  for (const [x, y] of [[-46, 66], [96, 44], [-88, 46], [16, -58]] as const) t(x, y, (q) => bud(q, 14, 30));
}

/** Grande roue, de face : un cercle parfait à l'écran, et seize nacelles en boutons de lotus. */
function wheel(m: Model, x: number, y: number): void {
  const R = 41, hub = 47;
  m.at(x, y, 0, (q) => {
    const p = (u: number, z: number, w = 0): [number, number, number] => [u / 2 + w, -u / 2 + w, z], on = (a: number, k: number): [number, number] => [k * cos(a), hub + k * sin(a)];
    const bar = (a: [number, number], b: [number, number], wide: number, w: number, mt = pearl) => { const l = hypot(b[0] - a[0], b[1] - a[1]), dx = (b[1] - a[1]) / l * wide / 2, dz = -(b[0] - a[0]) / l * wide / 2; q.slab([p(a[0] + dx, a[1] + dz, w), p(b[0] + dx, b[1] + dz, w), p(b[0] - dx, b[1] - dz, w), p(a[0] - dx, a[1] - dz, w)], [1, 1, 0], mt); };
    q.cyl('z', 0, 0, 27, 0, 3, M('#fdfaf4', { tex: (a, b, _z, _nx, _ny, nz) => nz < .9 ? gilt : mod(a, 5) < .8 ? quayB : hypot(a, b) > 25 ? gilt : quayA }));
    for (const s of [-1, 1]) { bar([s * 21, 2], [0, hub], 2.6, 4); bar([s * 21, 2], [0, hub], 2.6, -5); }
    const rim = M('#fdfaf4', { glow: '#ffe2ac', ns: 1 }), rim2 = M('#efa524', { glow: '#ffbf52', ns: 1 }), spoke = M('#f6e2b6', { glow: '#ffcf8a', ns: 1, o: 0 });
    for (let i = 0; i < 16; i++) bar(on(i * PI / 8, 5), on(i * PI / 8, R - 1), .9, 0, spoke);
    for (let i = 0; i < 48; i++) { const [a, b] = [i * PI / 24, (i + 1) * PI / 24]; bar(on(a, R), on(b, R), 2.2, 0, rim); bar(on(a, R - 7), on(b, R - 7), 1.1, 0, rim2); }
    for (let i = 0; i < 16; i++) { const [u, z] = on(i * PI / 8 + PI / 16, R + 1); q.at(...p(u, z - 3.4, 2), (d) => { const c = ['#ff8fa6', '#ffd257', '#8de3e6', '#fdfaf4'][i % 4]!; d.ell(0, 0, 0, 2.7, 2.7, 2.9, M(c, { glow: c, hl: 0, tex: (_a, _b, k) => abs(k) < .9 ? r.dglass : undefined })); }); }
    q.ell(...p(0, hub, 3), 4, 4, 5, gild); q.ell(...p(0, hub, 6), 1.8, 1.8, 2.2, glint);
    q.lamp(0, 0, hub, 70, [255, 214, 170], .8); q.lamp(6, 6, 4, 44, WARM, .9);
  });
}

/** Pont à haubans : le boulevard quitte l'île entre deux mâts en pétale. */
function bridge(m: Model): void {
  const x = 700, y0 = 426, y1 = 505, top = 104, cable = M('#fff0c8', { glow: '#ffd98a', ns: 1, o: 0, hl: 0 });
  m.at(0, 0, 0, () => {
    for (const y of [y0, y1]) m.box(612, y - 1, 0, 900, y + 1, 4, M('#fdfaf4', { tex: (a, _b, z) => z > 3 ? gilt : mod(a, 6) < 1.6 ? undefined : dawn1 }));
    for (const s of [-1, 1]) { const foot = s < 0 ? y0 - 6 : y1 + 6, mid = (y0 + y1) / 2; // chaque mât se penche vers l'autre
      m.slab([[x - 4, foot, 0], [x + 4, foot, 0], [x + 2, mid + s * 5, top], [x - 2, mid + s * 5, top]], [0, 6 * -s, 0], pearl);
      m.box(x - 7, foot - 5, 0, x + 7, foot + 5, 3, M('#fdfaf4', { tex: (_a, _b, z) => z > 2 ? gilt : undefined }));
      for (const way of [-1, 1]) for (let i = 1; i < 7; i++) { const z = top - 8 - i * 7, y = foot + (mid - foot) * z / top, far = x + way * (12 + (7 - i) * 12); m.slab([[x, y, z + 1], [far, s < 0 ? y0 : y1, 4], [far + way, s < 0 ? y0 : y1, 4], [x, y, z - .4]], [0, .7, 0], cable); }
    }
    m.box(x - 3, 455, 62, x + 3, 477, 66, main); m.ell(x, (y0 + y1) / 2, top + 2, 5, 7, 8, gild); m.box(x - .5, 465, top + 8, x + .5, 466, top + 18, gild); m.ell(x, 465.5, top + 19, 1.5, 1.5, 1.5, C.red);
    m.lamp(x, 440, 40, 46, WARM, .8); m.lamp(x, 500, 40, 46, WARM, .8);
    for (let k = 630; k < 860; k += 30) { m.lamp(k, y0, 5, 20, WARM, .8); m.lamp(k, y1 + 6, 3, 24, [255, 190, 130], .8); }
  });
}

/** villa sur pilotis : toit de palmes, terrasse et lanterne */
function villa(m: Model, x: number, y: number, c = '#d9a35c'): void {
  m.at(x, y, 0, (q) => {
    for (const a of [-6, 6]) for (const b of [-5, 6]) q.box(a - .6, b - .6, 0, a + .6, b + .6, 3, C.woodD);
    q.box(-8, -7, 3, 8, 9, 4, C.wood); q.box(-6, -5, 4, 6, 4, 10, M('#fff6e6', { tex: (a, b, z, nx, ny) => (ny > .9 && abs(a) < 3.6 || nx > .9 && abs(b) < 3) && z > 4.8 && z < 9 ? r.glass : undefined }));
    for (let i = 0; i < 4; i++) q.box(-8.4 + i * 2, -7.4 + i * 1.7, 10 + i * 2, 8.4 - i * 2, 6.4 - i * 1.7, 12 + i * 2, M(c, { tex: (a, b) => mod(a + b, 3) < .9 ? S(ramp(c), -1) : undefined }));
    q.lamp(0, 9, 6, 22, WARM, .9);
  });
}
function atoll(m: Model): void {
  ISLES.forEach(([x, y, R], i) => m.at(x, y, 0, (q) => {
    for (let k = 0; k < R / 4; k++) { const a = k * 2.4 + i, d = R * .62 * hash(k, i + 3) ** .5; q.at(cos(a) * d * 1.2, sin(a) * d, 0, (e) => (k % 3 === 2 ? P.tree(e, .7, 3) : palm(e, .8 + hash(k, i) * .3))); }
  }));
  const walk = (x0: number, y0: number, x1: number, y1: number) => m.box(x0, y0, 1.4, x1, y1, 2.6, M('#e0a468', { tex: (a, b, _z, _nx, _ny, nz) => nz > .9 ? (mod(x1 - x0 > y1 - y0 ? a : b, 3) < .8 ? S(C.wood.r, -1) : undefined) : C.woodD.r }));
  // deux allées de pilotis, bordées de villas
  walk(-88, -561, 78, -558); for (const [i, x] of [-70, -46, 26, 50].entries()) { villa(m, x, -574, i & 1 ? '#d9a35c' : '#c98a58'); villa(m, x + 6, -543, i & 1 ? '#c98a58' : '#d9a35c'); }
  walk(142, -562, 236, -559); for (const x of [160, 186, 212]) { villa(m, x, -576); villa(m, x + 4, -544, '#c98a58'); }
  walk(110, -626, 113, -586); for (const y of [-618, -600]) { villa(m, 96, y, '#c98a58'); villa(m, 128, y); }
}

/** Mongolfières : elles flottent au-dessus des jardins, lumineuses la nuit. */
function balloon(m: Model, x: number, y: number, z: number, c: [string, string], s = 1): void {
  m.at(x, y, z, (q) => {
    q.box(-2 * s, -2 * s, 0, 2 * s, 2 * s, 3.4 * s, C.woodD); for (const a of [-1.8, 1.4]) for (const b of [-1.8, 1.4]) q.box(a * s, b * s, 3.4 * s, (a + .4) * s, (b + .4) * s, 8 * s, C.dark);
    q.ell(0, 0, 17 * s, 9 * s, 9 * s, 10.5 * s, M(c[0], { glow: c[0], hl: 0, tex: (a, b, k) => k < 9 * s ? gold : mod(atan2(b, a) / PI * 6, 2) < 1 ? ramp(c[1], { glow: c[1] }) : abs(k - 17 * s) < 1.4 ? gilt : undefined })); q.lamp(0, 0, 6 * s, 26 * s, WARM, .7);
  });
}

function lagoon(m: Model): void {
  const put = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  city(m); wheel(m, 176, 634); bridge(m); atoll(m);
  // ponton de la roue
  m.at(0, 0, 0, () => { m.box(173, 520, 0, 179, 612, 1.6, M('#f3ebdd', { tex: (_a, b, _z, _nx, _ny, nz) => nz < .9 ? gilt : mod(b, 5) < .8 ? quayB : undefined })); });
  for (const y of [536, 562, 588]) for (const x of [172, 180]) put(x, y, (q) => bud(q, 9, 18));
  // port de plaisance, contre le quai
  put(396, 520, (q) => {
    const wood = M('#e0a468', { tex: (_a, b) => mod(b, 4) < 1 ? S(C.wood.r, -1) : undefined });
    q.box(-3, -5, 1, 3, 70, 2.4, wood); for (const y of [22, 44, 66]) q.box(-28, y - 1.4, 1, 28, y + 1.4, 2.2, wood);
    for (const [x, y, c, sail] of [[-16, 13, '#ff8fa6', 0], [16, 13, '#efa524', 1], [-16, 35, '#1fb3a7', 1], [16, 35, '#4b93e6', 0], [-16, 57, '#efa524', 0], [16, 57, '#ff6d57', 1]] as const) q.at(x, y, 0, (b) => (sail ? sailboat(b, c) : motorboat(b, c)));
    q.at(0, 68, 0, (b) => bud(b, 12, 26)); q.at(0, 6, 0, (b) => bud(b, 12, 26));
  });
  // le lotus géant : un ballet de jets d'eau autour d'une fleur de lumière
  put(480, 662, (q) => {
    for (let i = 0; i < 14; i++) { const a = i * PI / 7; q.at(cos(a) * 34, sin(a) * 34, 0, (d) => jet(d, i & 1 ? 22 : 13, 1.1)); }
    q.at(0, 0, 0, (d) => lotus(d, 5, '#ff9fb4', '#ff86a8')); q.at(0, 0, 16, (d) => jet(d, 44, 1.8)); for (let i = 0; i < 6; i++) { const a = PI / 6 + i * PI / 3; q.at(cos(a) * 22, sin(a) * 22, 0, (d) => pad(d, 6)); }
    q.lamp(0, 0, 12, 74, [255, 160, 200], 1); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; q.lamp(cos(a) * 36, sin(a) * 36, 4, 34, AQUA, .9); }
  });
  for (let i = 0; i < 26; i++) { const x = 60 + hash(i, 2) * 560, y = 548 + hash(i, 8) * 170; if (hypot(x - 480, y - 662) < 60 || hypot((x - CITY.x) / 1.35, y - CITY.y) < CITY.r + 14 || hypot(x - 176, y - 634) < 44 || (x > 350 && x < 440 && y < 604) || abs(x - 176) < 14) continue; put(x, y, (q) => { lotus(q, .8 + hash(i, 4) * .5, ...(i & 1 ? ['#ffd9a0', '#ffc878'] : ['#ff9fb4', '#ff8fae']) as [string, string]); q.lamp(0, 0, 2, 15, i & 1 ? WARM : [255, 170, 190], .8); }); }
  for (const [x, y, c] of [[60, 566, '#ff8fa6'], [310, 640, '#efa524'], [560, 600, '#4b93e6'], [-60, 590, '#1fb3a7'], [90, 690, '#efa524'], [420, 760, '#ff6d57'], [-330, -470, '#ff8fa6'], [-260, -560, '#efa524'], [20, -470, '#4b93e6'], [270, -580, '#ff6d57'], [300, -470, '#1fb3a7'], [-80, -650, '#efa524'], [760, 200, '#efa524']] as const) put(x, y, (q) => sailboat(q, c));
  for (const [x, y, c] of [[250, 580, '#ff6d57'], [600, 560, '#efa524'], [-140, 560, '#ff8fa6'], [180, -470, '#efa524'], [-160, -470, '#1fb3a7'], [720, 330, '#ff8fa6']] as const) put(x, y, (q) => motorboat(q, c));
  for (const x of [-300, -210, -120, -30, 60, 240, 330, 470, 560]) put(x, 512, (q) => palm(q, .8));
}

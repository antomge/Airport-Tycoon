import { PLANS } from '../../src/scene/routes.ts';
import { HUB } from '../../src/scene/plans/hub.ts';
import { A, tone } from '../decor.ts';
import { hash, M, Model, ramp, S, type Tex } from '../engine.ts';
import { G, grass, lane, mouth, near, runway, slab, tiles } from '../ground.ts';
import { at, copper, deep, dome, face, front, jade, jettyFace, main, pane, paneL, pearl, snow, soft, softL, timber, timberD, title, tower, viaduct } from '../kit-hub.ts';
import { jetty } from '../kit-international.ts';
import { C, CAR, mod, P, r } from '../props.ts';
import { bay, corner, district, gardens, park, quarter, skyline } from './metropolis.ts';

const { abs, PI, cos, sin, floor, hypot, atan2 } = Math;
const marbleA = ramp('#f3f6f2'), marbleB = ramp('#e6ece8'), oakA = ramp('#ecc99b'), oakB = ramp('#e2ba88'), paveA = ramp('#efe9e2'), paveB = ramp('#e3dcd5'), lawn = ramp('#74c25f'), lawnL = ramp('#86cf6b'), tar = ramp('#7c879c');
const seatR = tone('seat', '#ff9640'), petals = ['#ff8a4d', '#ffc93a', '#ff9fb0', '#ffffff', '#7fe0bd'].map((c) => ramp(c)), hedge = M('#3f9d5e', { hl: 0, tex: (x, y, z) => { const h = hash(floor(x / 1.6) + 5, floor((y - z) / 1.6)); return h > .78 ? ramp('#5cbd60') : h < .14 ? S(ramp('#3f9d5e'), -1) : undefined; } });
/** promenade du terminal 2 à l'hôtel, tournée des chariots, étang */
const WALKWAY: [number, number][] = [[236, 95], [262, 112], [372, 176], [392, 182]], POND = { x: 296, y: 170, a: 27, b: 22 };
/** station de taxis : une contre-allée qui quitte le boulevard et le rejoint ; route des citernes aux hangars */
const RANK: [number, number][] = [[107, 430], [107, 393], [158, 393], [158, 430]], FUEL: [number, number][] = [[-452, 114], [-430, 122], [-250, 122], [-250, 156]];
/** arrivée des voitures à l'hôtel, le long du jardin : une allée et sa boucle */
const DRIVE = { x: 398, y: 264, r: 12 };

/** Grand hub : terminal 2 en croissant au fond, terminal 1 le long du boulevard, et le dôme-jardin que le train traverse entre les deux. */
export function hub(): Model {
  const m = new Model(), plan = PLANS.hub, RY = plan.runway, { mid, cut, edge, wing, east, south, hall, one, rail, gourmet, dome: D } = HUB;
  const half = { widebody: 55, jet: 34, turboprop: 29, tourism: 20, superjumbo: 62, supersonic: 0 }, nose = { widebody: 56, jet: 36, turboprop: 28, tourism: 18, superjumbo: 64, supersonic: 0 };

  m.box(-900, -900, -6, 1000, 1000, 0, M('#8fd273', { ns: 1, o: 0, hl: 0, tex: (x, y) => {
    const strip = runway(x, y - RY, 22);
    if (strip !== undefined) return strip;
    if (y > RY && (x < 0 || y < 0 || x + y < mid)) { const t = tarmac(x, y); if (t !== undefined) return t; }
    if (abs(y - RY) < 25) return S(G.conc, -1);
    if (x < -212 && y > 114) { // devant les hangars et la caserne
      const k = lane(x, y, FUEL, 5); if (k !== undefined) return k;
      if (x > -284 && y > 150 && y < 272 || x > -272 && y > 318 && y < 342) return y < 151.6 || y > 340.4 || y > 270.4 && y < 272 ? S(G.conc, -1) : slab(x, y, 26);
    }
    return bay(x, y) ?? (y >= 412 && y < 480 ? boulevard(x, y) : quarter(x, y) ?? gardens(x, y) ?? court(x, y) ?? grass(x, y));
  } }));

  function tarmac(x: number, y: number): number | undefined {
    const on = y > -150 && x > -215 && x + y > -124 && x < 560 && y < 404;
    for (const s of plan.stands) {
      const a = s.yaw ?? PI / 2, along = (x - s.x) * cos(a) + (y - s.y) * sin(a), off = abs((x - s.x) * sin(a) - (y - s.y) * cos(a)), stop = nose[s.plane];
      if (off < .8 && along < stop) return G.yel;
      if (abs(along - stop) < .8 && off < 8) return G.yel;
      if (!on && along < 0 && off < (s.yaw ? 15 : 11)) return G.asph;
      if (on && abs(off - half[s.plane] - 1.2) < .7 && along > -half[s.plane] * .9 && along < stop + 6 && mod(along, 6) < 4) return s.bridge ? jade : G.red;
    }
    if (!on) return undefined;
    return y < -148 || x > 558 || x < -213 && !(y > 151 && y < 271) && !(y > 319 && y < 341) || x + y < -121 || y > 402 ? S(G.conc, -1) : slab(x, y, 26);
  }
  const pave = (x: number, y: number) => mod(x, 12) < 1 || mod(y, 12) < 1 ? S(paveB, -1) : (floor(x / 12) + floor(y / 12)) & 1 ? paveA : paveB;
  const meadow = (x: number, y: number) => { const h = hash(floor(x / 1.6), floor(y / 1.6)); return h > .985 ? petals[floor(h * 9000) % 5]! : h > .8 ? lawnL : h < .06 ? S(lawn, -1) : lawn; };
  /** tout ce qui est entre les terminaux, le boulevard et l'hôtel */
  function court(x: number, y: number): number | undefined {
    if (x < 50 || y < 50 || x > 508 || y > 412 || x + y < mid) return undefined;
    if (x < 180 && y > 376) { const k = lane(x, y, RANK, 7.4); if (k !== undefined) return k === G.asph && abs(y - 393) < .6 && x > 116 && x < 150 && mod(x, 8) < 4 ? G.white : k; }
    if (y > 386 && x > 160) return x > 334 && x < 370 && y < 412 ? (mod(y, 8) < 1.6 ? softL : soft) : pave(x, y);
    if (x < 165 && y > 300) { // place des arrivées
      const d = hypot(x - 116, y - 348), a = atan2(y - 348, x - 116);
      if (d < 24) return d > 22.4 ? r.white : meadow(x, y);
      if (d < 38) return d > 36.6 || d < 25.4 ? soft : mod(a, PI / 8) < PI / 16 ? softL : paveA;
      return pave(x, y);
    }
    if (x > 499 && y > 340 && y < 356) return y < 341.4 || y > 354.6 ? G.side : G.asph; // entrée du parking
    if (x > 400 && y > 294 && y < 391) return x < 401.6 || y < 295.6 || x > 502 || y > 389.6 ? G.side : tar;
    if (y >= 290) return pave(x, y);
    const d = hypot(x - D.x, y - D.y);
    if (d < D.r + 13) return d > D.r + 11.4 ? jade : mod(atan2(y - D.y, x - D.x), PI / 12) < .02 ? S(paveB, -1) : softL;
    const drive = hypot(x - DRIVE.x, y - DRIVE.y), lawn = drive < 4.4;
    if (drive < DRIVE.r + 1.4 || x > DRIVE.x && abs(y - DRIVE.y) < 8) return lawn ? (drive > 3.2 ? G.side : meadow(x, y)) : drive < DRIVE.r || x > DRIVE.x && abs(y - DRIVE.y) < 6.6 ? (abs(y - DRIVE.y) < .6 && x > DRIVE.x + 16 && mod(x, 9) < 5 ? G.white : G.road) : G.side;
    if (x > 392 && x < 470 && y > 250 && y < 257) return pave(x, y);
    const w = near(x, y, WALKWAY);
    if (w < 9) return x > 335 && x < 355 ? (mod(x, 5) < 2.6 ? G.white : G.asph) : w > 7.6 ? timberD : mod(x * .86 + y * .5, 5) < .8 ? S(timber, -1) : timber;
    if (x > 334 && x < 356 && y > 50 && y < 226) return x < 335 && y < 204 || x > 355 || y > 224.6 ? G.conc : abs(x - 345) < .6 && mod(y, 9) < 5 && y < 206 ? G.white : G.asph; // chariots à bagages, jusqu'au tri
    if (x > 256 && x < 334 && y > 196 && y < 262) return x < 257.4 || y < 197.4 || y > 260.6 ? S(G.conc, -1) : slab(x, y, 13);
    const p = hypot((x - POND.x) / POND.a, (y - POND.y) / POND.b) - .07 * sin(atan2(y - POND.y, x - POND.x) * 3);
    if (p < 1.12) return p > 1 ? r.white : p > .84 ? G.water2 : hash(floor(x / 4), floor(y)) > .9 ? G.water2 : G.water;
    if (x > 378 && x < 470 && y > 128 && y < 256) return hypot(x - 424, y - 214) < 37 ? (hypot(x - 424, y - 214) > 35.4 ? soft : meadow(x, y)) : pave(x, y);
    if (abs(x - 147) + abs(y - 268) < 5) return softL;
    return meadow(x, y);
  }
  function boulevard(x: number, y: number): number {
    const v = y - 196, k = v < 229 ? mouth(x, y, 508, 526, 425) ?? (x < 180 ? lane(x, y, RANK, 7.4) : undefined) : v >= 274 ? corner(x, y) : undefined;
    if (k !== undefined) return k;
    if (v < 228) return x > 40 && x < 505 ? pave(x, y) : mod(x, 9) < 1 || mod(v, 6) < 1 ? S(G.side, -1) : G.side;
    if (v < 229) return S(G.conc, 1);
    if (v < 240) return v > 239 && mod(x, 8) < 5 ? G.white : G.asph;
    if (v < 253 || (v >= 261 && v < 274)) return v >= 252 && v < 262 ? S(G.white, -1) : hash(floor(x), floor(y)) < .03 ? G.asph : G.road;
    if (v < 261) return v < 254 || v >= 260 ? G.conc : hash(floor(x / 2), floor(y / 2)) > .8 ? petals[floor(mod(x, 90) / 18)]! : lawnL;
    return mod(x, 9) < 1 ? S(G.side, -1) : G.side;
  }

  // ——— terminal 2 : plancher, murs, toits
  const floor2: Tex = (x, y, _z, _nx, _ny, nz) => {
    if (nz < .9) return S(jade, 1);
    const u = x - y, v = (x + y) / 2;
    if (hypot(x - gourmet.x, y - gourmet.y) < gourmet.r && y > 46) return mod(x, 5) < .8 ? S(timber, -1) : timber;
    if (x + y < 203 && abs(u) < 172) return v < 94 ? softL : tiles(x, y, marbleA, marbleB, 8);
    if (x + y < cut && x > 34 && y > 34) { // salon : un éventail de feuilles
      const d = hypot(u, (v - 90) * 2.2), a = atan2((v - 90) * 2.2, u);
      return abs(mod(a, PI / 11) - PI / 22) * d < 1.1 && d > 30 ? soft : abs(mod(d, 42) - 1) < 1 ? soft : d < 30 ? softL : (floor(d / 42) + floor(a / (PI / 11))) & 1 ? marbleA : softL;
    }
    if (y < 34 && x > mid) return x < 262 ? tiles(x, y, marbleA, softL, 8) : tiles(x, y, oakA, oakB, 7);
    if (x < 34 && y > mid) return y > 282 && y < 372 ? tiles(x, y, oakA, oakB, 7) : tiles(x, y, marbleA, softL, 8);
    if (x < wing || y < wing) return abs((y < wing ? y : x) - 41) < .8 && mod(y < wing ? x : y, 9) < 5 && x + y > 260 ? jade : tiles(x, y, marbleB, marbleA, 8);
    return tiles(x, y, marbleA, marbleB, 11);
  };
  m.at(0, 0, 0, () => {
    const mat = M('#f3f6f2', { ns: 1, tex: floor2 });
    m.ext('z', [[mid, 0], [edge - 86, 0], [236, edge - 236], [hall.x1, edge - hall.x1], [0, edge - hall.x1], [0, mid]], 0, 1, mat);
    m.box(236, 0, 0, east, wing, 1, mat); m.box(0, 204, 0, wing, south, 1, mat); m.box(wing, 204, 0, hall.x1, hall.y1, 1, mat); m.cyl('z', gourmet.x, gourmet.y, gourmet.r, 0, 1, mat);
  });
  /** grandes vitres à croisillons : losanges blancs, reflets obliques */
  const glaze = (u: number, z: number) => z < 3 ? deep : z < 4.2 ? r.white : abs(mod(u + z * .54, 15) - 7.5) < .75 || abs(mod(u - z * .54, 15) - 7.5) < .75 ? r.white : mod(u + z * .8, 43) < 6 || mod(u + z * .8 + 10, 43) < 2 ? S(paneL, 1) : S(pane, 1);
  const wall = M('#f7faf8', { tex: (x, y, z, nx, ny) => nx + ny > 1.3 ? glaze((x - y) * .72, z) : ny > .9 ? glaze(x, z) : nx > .9 ? glaze(y, z) : undefined }), lintel = M('#f7faf8', { tex: (_x, _y, z) => z > 21 && z < 23 ? copper.r : z < 21 ? undefined : jade });
  m.at(0, 0, 0, () => {
    const v = mid / 2;
    for (const [a, b] of [[-mid, -57], [-39, 39], [57, mid]] as const) face(m, a, b, v, v + 2, 0, 30, wall);
    for (const s of [-1, 1]) face(m, Math.min(s * 39, s * 57), Math.max(s * 39, s * 57), v, v + 2, 20, 30, lintel);
    let from: number = mid;
    for (const x of [271, 315, 393, 435]) { m.box(from, 0, 0, x - 6, 3, 30, wall); m.box(x - 6, 0, 20, x + 6, 3, 30, lintel); from = x + 6; }
    m.box(from, 0, 0, east, 3, 30, wall);
    from = mid;
    for (const y of [271, 379]) { m.box(0, from, 0, 3, y - 6, 30, wall); m.box(0, y - 6, 20, 3, y + 6, 30, lintel); from = y + 6; }
    m.box(0, from, 0, 3, south, 30, wall);
  });
  // toits : une longue lame blanche bordée d'émeraude, percée de lucarnes en feuille
  const leaf = (k: number, w: number, step: number) => { const q = mod(k, step) / step, d = abs(w); return q > .12 && q < .88 && d < 5.4 * sin((q - .12) / .76 * PI) ** .7 ? (d < .7 ? snow : (w < 0) === (mod(k, step * 2) < step) ? paneL : pane) : undefined; };
  const blade = (along: 'x' | 'y') => M('#f7faf8', { tex: (x, y, z, nx, ny, nz) => nz > .9 ? (along === 'x' ? leaf(x, y + 1.4, 24) : leaf(y, x + 1.4, 24)) : (along === 'x' ? ny : nx) > .9 ? (z > 34.4 ? snow : jade) : undefined });
  m.at(0, 0, 0, () => { m.box(mid - 4, -12, 30.6, east + 5, 9, 35.6, blade('x')); });
  m.at(0, 0, 0, () => { m.box(-12, mid - 4, 30.6, 9, south + 5, 35.6, blade('y')); });
  m.at(0, 0, 0, () => { // au centre, la lame se cintre au-dessus du salon
    const n = 24, z = (u: number) => 31 + 14 * (1 - (u / 192) ** 2);
    for (let i = 0; i < n; i++) {
      const a = -192 + i * 384 / n, b = a + 384 / n, back = mid / 2 - 10, fore = mid / 2 + 8;
      m.slab([[...at(a, back), z(a)], [...at(b, back), z(b)], [...at(b, fore), z(b)], [...at(a, fore), z(a)]], [0, 0, 4.6], M('#f7faf8', { ns: 0, tex: (x, y, h, nx, ny, nz) => { const u = x - y, k = (x + y) / 2 - mid / 2; return nz > .7 ? leaf(u + 192, (k + 1) * 1.1, 32) : nx + ny > 1 ? (h > z(u) + 3.6 ? snow : jade) : undefined; } }));
      if (abs(a + b) < 340) m.slab([[...at(a, mid / 2), 30], [...at(b, mid / 2), 30], [...at(b, mid / 2), z(b)], [...at(a, mid / 2), z(a)]], [1, 1, 0], M('#dcf8ee', { ns: 1, tex: (x, y) => mod(x - y, 8) < 1.2 ? r.white : S(paneL, 1) }));
    }
    const [x, y] = at(0, mid / 2 + 3);
    m.at(x, y, 47, (q) => { for (const u of [-19, 17]) face(q, u, u + 2, -1, 1, 0, 4, C.steel); face(q, -26, 26, -1.4, 1.4, 4, 29, M('#f7faf8', { glow: '#eafff5', tex: front((u, z) => abs(u) > 24.4 || z < 5.6 || z > 27.4 ? jade : undefined) })); q.at(1.4, 1.4, 7.4, (g) => title(g, 'T2', 2.6, A('main', '#0c9a70', { glow: '#0a7f5c', o: 0 }), 1, 1)); q.lamp(4, 4, 14, 44, [150, 255, 215], .7); });
  });
  // cloison et garde-corps
  m.at(0, 0, 0, () => {
    const span = (x: number, y: number, nx: number, ny: number) => nx + ny > 1.3 ? (x - y) * .72 : nx > .9 ? y : x;
    const glass = M('#b2ebd8', { ns: 1, tex: (x, y, z, nx, ny) => { const u = span(x, y, nx, ny); return z < 2.4 || z > 9.6 || mod(u, 11) < 1 ? r.white : mod(u + z, 23) < 4 ? paneL : pane; } });
    const low = M('#f7faf8', { tex: (x, y, z, nx, ny) => z > 1.6 && z < 6 ? (mod(span(x, y, nx, ny), 13) < 1.2 ? undefined : paneL) : z >= 6 ? jade : undefined });
    face(m, 66, cut - 2 * wing, cut / 2 - .5, cut / 2 + .5, 1, 11, glass); face(m, -(cut - 2 * wing), -66, cut / 2 - .5, cut / 2 + .5, 1, 11, glass);
    m.box(wing - 1, cut - wing, 1, wing, hall.y1, 11, glass);
    m.box(cut - wing, wing - 1, 0, 276, wing, 7, low); m.box(324, wing - 1, 0, east, wing, 7, low); m.box(east - 1, 3, 0, east, wing, 7, low);
    m.box(wing - 1, hall.y1, 0, wing, south, 7, low); m.box(3, south - 1, 0, wing, south, 7, low);
    m.box(wing, hall.y1 - 1, 0, 80, hall.y1, 7, low); m.box(102, hall.y1 - 1, 0, hall.x1, hall.y1, 7, low); m.box(hall.x1 - 1, edge - hall.x1, 0, hall.x1, hall.y1, 7, low);
    m.ext('z', [[hall.x1, edge - hall.x1 - 1.4], [166, edge - 166 - 1.4], [166, edge - 166], [hall.x1, edge - hall.x1]], 0, 7, low);
    // sortie des arrivées, vers la place
    for (const x of [79, 101]) m.box(x, hall.y1 - 3, 0, x + 2, hall.y1 + 1, 21, main);
    m.box(77, hall.y1 - 3.4, 21, 105, hall.y1 + 1.4, 26, M('#0c9a70', { tex: (_x, _y, z, _nx, ny, nz) => nz > .9 || (ny > .9 && z > 24.6) ? snow : ny > .9 && z < 22.2 ? copper.r : jade }));
    // rotonde du grand restaurant : verre bas, colonnes et couronne
    const { x: gx, y: gy, r: R } = gourmet, curve = (x: number, y: number) => (atan2(y - gy, x - gx) + PI) * R;
    m.tube('z', gx, gy, R, 0, 7, M('#f7faf8', { ns: 1, tex: (x, y, z) => z > 1.6 && z < 6 ? (mod(curve(x, y), 13) < 1.2 ? undefined : paneL) : z >= 6 ? copper.r : undefined }), (x, y) => y > wing && (y > gy || abs(x - gx) > 11));
    for (let i = 0; i < 6; i++) { const a = -.18 + i * .7; m.cyl('z', gx + cos(a) * (R - .6), gy + sin(a) * (R - .6), .8, 0, 28, C.white); }
    m.tube('z', gx, gy, R + 1, 27, 31, M('#f7faf8', { ns: 1, hl: 0, tex: (_x, _y, z) => z < 28 ? copper.r : z > 30 ? jade : undefined }), (_x, y) => y > wing - 6);
  });
  for (const [x, y] of [[190, 12], [12, 190], [410, 10], [10, 366], [448, 20], [230, 44], [44, 230], [448, 44], [44, 388]] as const) m.at(x, y, 1, P.plant);
  for (const [x, y, k] of [[220, 34, 46], [300, 34, 46], [360, 34, 46], [420, 34, 44], [34, 220, 46], [34, 300, 46], [34, 360, 46], [84, 250, 44], [150, 140, 44], [104, 178, 40]] as const) m.lamp(x, y, 22, k, [255, 236, 205], .5);
  for (const u of [-120, -40, 40, 120]) { const [x, y] = at(u, 110); m.lamp(x, y, 26, 52, [225, 255, 235], .42); }

  // passerelles
  for (const s of plan.stands) if (s.plane === 'jet') m.at(s.bridge![0]![0], 0, 0, (q) => jetty(q, 'y', [s.y + 17], undefined, jade));
  m.at(271, 0, 0, (q) => jetty(q, 'y', [-44, -58], [-35.4, -50.4], jade));
  m.at(0, 271, 0, (q) => jetty(q, 'x', [-44, -58], [-35.4, -50.4], jade));
  m.at(0, 379, 0, (q) => jetty(q, 'x', [-94, -108], [-35.4, -50.4], jade));
  for (const s of [-1, 1] as const) m.at(0, 0, 0, (q) => jettyFace(q, s * 48, s, mid / 2, [22.5, 13], 21.6));

  terminal1(m);
  viaduct(m); dome(m); tower(m, 55, 55);
  surroundings(m);
  for (let i = -30; i < 45; i++) for (const s of [-1, 1]) m.at(i * 18, RY + s * 24, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  for (const s of plan.stands) if (s.yaw) for (let k = 0; k < 34; k++) for (const o of [-24, 24]) { const [x, y] = [s.x - 84 - k * 18 + o * .707, s.y - 84 - k * 18 - o * .707]; if (y > RY + 30 && !(y > -150 && x > -215 && x + y > -124)) m.at(x, y, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, M('#7fffc4', { glow: '#7fffc4', ns: 1 })); q.lamp(0, 0, 1, 7, [110, 255, 190], .7); }); }
  void front; void pearl; void rail;
  return m;

  /** rose des vents incrustée au milieu de la halle */
  function rose(x: number, y: number): number | undefined {
    const d = hypot(x, y), a = mod(atan2(y, x), PI / 2) - PI / 4, b = mod(atan2(y, x) + PI / 4, PI / 2) - PI / 4;
    if (d > 23) return undefined;
    if (d > 21.4) return copper.r;
    if (d > 19.4) return mod(atan2(y, x), PI / 12) < .06 ? copper.r : marbleA;
    if (d < 2) return copper.r;
    const point = (k: number, long: number) => d < long && abs(k) < .62 * (1 - d / long) * (long / (d + 4));
    return point(b, 19) ? (b > 0 ? jade : S(jade, -1)) : point(a, 13) ? (a > 0 ? seatR : copper.r) : softL;
  }
  /** Terminal 1 : une halle de bois et de verre ; le train y entre par un grand portail. */
  function terminal1(q: Model): void {
    const { x0, x1, y0, y1 } = one;
    q.at(0, 0, 0, (d) => {
      d.box(x0, y0, 0, x1, y1, 1, M('#f3f6f2', { ns: 1, tex: (x, y, _z, _nx, _ny, nz) => nz < .9 ? copper.r : x > 334 && x < 370 && y > 352 ? (mod(y, 8) < 1.6 ? softL : soft) : x < 236 ? tiles(x, y, marbleA, softL, 9) : rose(x - 286, y - 346) ?? tiles(x, y, oakA, oakB, 9) }));
      const glass = M('#f7faf8', { tex: (x, y, z, nx, ny) => ny > .9 || nx > .9 ? glaze(ny > .9 ? x : y, z) : undefined });
      d.box(237, y0, 0, x1, y0 + 3, 28, glass); d.box(x0, y0, 0, x0 + 3, y1, 28, glass); d.box(x0 - 1, y0 - 1, 28, x0 + 5, y1 + 1, 31, M('#f7faf8', { tex: (_x, _y, _z, nx, ny) => nx > .9 || ny > .9 ? jade : undefined }));
      const low = M('#f7faf8', { tex: (x, y, z, nx) => z > 1.6 && z < 6 ? (mod(nx > .9 ? y : x, 13) < 1.2 ? undefined : paneL) : z >= 6 ? copper.r : undefined });
      d.box(x0 + 3, y1 - 1.6, 0, 336, y1, 7, low); d.box(368, y1 - 1.6, 0, x1, y1, 7, low); d.box(x1 - 1.6, y0 + 3, 0, x1, y1 - 1.6, 7, low);
    });
    // verrière : des arcs de bois en porte-à-faux, une feuille de verre entre deux
    q.at(0, 0, 0, (d) => {
      const n = 9, curve = (k: number): [number, number] => [y0 - 7 + k * 40, 28 + 17 * sin(k * PI * .6)];
      for (let i = 0; i < 6; i++) { const [ya, za] = curve(i / n), [yb, zb] = curve((i + 1) / n); d.slab([[239, ya, za], [x1 + 2, ya, za], [x1 + 2, yb, zb], [239, yb, zb]], [0, 0, 2.2], M('#f7faf8', { tex: (x, _y, _z, _nx, ny, nz) => { const k = mod(x - 239, 21.4); return nz > .4 ? (k < 1.6 || i === 0 ? undefined : i === 5 ? (abs(k - 11) < 5 ? paneL : undefined) : mod(k + i * 3, 21) < 6 ? S(paneL, 1) : pane) : ny > .5 ? jade : undefined; } })); }
      for (let j = 0; j < 8; j++) for (let i = 0; i < n; i++) { const x = 238.4 + j * 21.4, [ya, za] = curve(i / n), [yb, zb] = curve((i + 1) / n), w = 2.6 - i * .16; d.slab([[x, ya, za - w], [x, yb, zb - w], [x, yb, zb + 2.6], [x, ya, za + 2.6]], [2, 0, 0], M('#e9b57c', { o: 0, tex: (_x, _y, _z, nx, _ny, nz) => nx > .9 ? S(timber, 1) : nz > .4 ? undefined : S(timber, 0) })); }
    });
    // portail du train
    q.at(0, 0, 0, (d) => {
      const post = M('#f7faf8', { tex: (_x, _y, z, nx, ny) => ny > .9 || nx > .9 ? (z < 3 ? deep : jade) : undefined });
      for (const x of [165, 231]) d.box(x, y0 - 2, 0, x + 5, y0 + 4, 33, post);
      const n = 12, z = (k: number) => 33 + 13 * sin(k * PI);
      for (let i = 0; i < n; i++) { const a = 164 + i * 73 / n, b = 164 + (i + 1) * 73 / n; d.slab([[a, y0 - 2.4, z(i / n) - 5], [b, y0 - 2.4, z((i + 1) / n) - 5], [b, y0 - 2.4, z((i + 1) / n)], [a, y0 - 2.4, z(i / n)]], [0, 7, 0], M('#0c9a70', { tex: (_x, _y, _z, _nx, ny, nz) => nz > .4 ? snow : ny > .9 ? undefined : deep })); }
      d.at(200.5, y0 + 2, 53, (e) => { for (const x of [-12, 10.6]) e.box(x, -1.4, -12, x + 1.4, 0, 0, C.steel); e.box(-16, -2, 0, 16, 1, 21, M('#f7faf8', { glow: '#eafff5', tex: (x, _y, z, _nx, ny) => ny > .9 && (abs(x) > 14.6 || z < 1.4 || z > 19.6) ? jade : undefined })); e.at(0, 1.5, 3.4, (g) => title(g, 'T1', 2, A('main', '#0c9a70', { glow: '#0a7f5c', o: 0 }), 0, 1)); e.lamp(0, 6, 8, 40, [150, 255, 215], .7); });
    });
    // entrée : deux pylônes et une poutre de bois
    q.at(0, 0, 0, (d) => {
      for (const x of [334, 366]) d.box(x, y1 - 3, 0, x + 4, y1 + 1, 25, main);
      d.box(330, y1 - 3.6, 25, 374, y1 + 1.6, 31, M('#f7faf8', { tex: (x, _y, z, _nx, ny, nz) => nz > .9 ? undefined : ny > .9 ? (z > 29.6 ? snow : z < 26.4 ? copper.r : abs(x - 352) < 15 && mod(x, 4) < 2.6 && z > 27 && z < 29.2 ? r.white : jade) : jade }));
      d.lamp(352, y1 - 4, 18, 50, [255, 232, 205], .85);
    });
    for (const [x, y] of [[331, 380], [373, 380], [384, 296], [384, 340], [172, 380]] as const) q.at(x, y, 1, P.plant);
    for (const [x, y, k] of [[200, 340, 50], [262, 340, 46], [320, 330, 46], [366, 330, 40]] as const) q.lamp(x, y, 24, k, [255, 228, 190], .5);
  }
}

function surroundings(m: Model): void {
  const put = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  skyline(m); district(m); park(m);
  // ——— la cour : arbres, étang, lanternes de la promenade
  put(POND.x, POND.y, (q) => { for (const [x, y, c] of [[-12, 4, 0], [6, 9, 1], [12, -6, 0], [-4, -9, 1]] as const) { q.cyl('z', x, y, 2.6, 0, .6, M('#5cb85f', { ns: 1 })); if (c) q.ell(x, y, 1.4, 1.4, 1.4, 1.4, C.pink); } q.lamp(0, 0, 3, 34, [120, 225, 235], .8); });
  for (const [x, y] of [[250, 116], [284, 135], [318, 155], [364, 184], [262, 98], [296, 118], [326, 136], [362, 157]] as const) put(x, y, (q) => { q.box(-.5, -.5, 0, .5, .5, 8, C.woodD); q.box(-1.6, -1.6, 8, 1.6, 1.6, 11, C.lampOn); q.lamp(0, 0, 6, 20, [255, 215, 150], .8); });
  const trees: [number, number, number, number?][] = [[270, 150, 1], [320, 178, 0], [262, 186, 2], [324, 122, 3], [246, 134, 1, .7], [366, 128, 1], [372, 104, 0], [396, 92, 3], [420, 104, 1], [444, 88, 0], [470, 100, 2], [488, 74, 1], [492, 120, 0], [478, 142, 3], [494, 168, 1], [480, 196, 0], [494, 222, 2], [482, 226, 1], [374, 214, 1], [366, 236, 3], [372, 266, 0], [358, 250, 1], [384, 284, 1, .7], [424, 284, 1, .7], [452, 283, 2, .75], [482, 284, 0, .7], [484, 244, 1, .8], [400, 68, 1], [430, 66, 2], [460, 66, 0], [372, 70, 2],
    [132, 262, 1], [150, 278, 0], [130, 284, 3], [138, 240, 2, .7], [132, 212, 1, .6], [268, 276, 0, .8], [252, 278, 1, .7], [60, 320, 1], [62, 346, 3], [60, 374, 0], [148, 314, 0], [152, 372, 2], [156, 340, 1, .8], [96, 376, 1, .7]];
  trees.forEach(([x, y, v, s], i) => put(x, y, (q) => (hash(i, 31) > .86 ? P.pine(q, 1) : P.tree(q, s ?? .8 + hash(i, 5) * .3, v))));
  // quai à bagages sous l'aile
  put(345, 50, (q) => { q.box(-13, 0, 0, 13, 2, 15, M('#4c5873', { tex: (x, _y, z, _nx, ny) => ny > .9 && z < 13 && abs(x) < 10 ? (mod(x, 3) < 1 ? r.ink : r.dark) : r.white })); q.box(-15, 0, 15, 15, 7, 17, main); });

  // ——— place des arrivées : un avion taillé dans le buis, les taxis, le métro
  put(116, 348, (q) => {
    q.cyl('z', 0, 0, 5, 0, 4, M('#f7faf8')); q.cyl('z', 0, 0, 1.4, 4, 12, C.steel);
    q.ell(0, 0, 16, 5, 16, 4.6, hedge); q.ell(0, -13, 21, 1.6, 4, 6.4, hedge); q.ell(0, 2, 15.4, 17, 4.4, 1.8, hedge); q.ell(0, -13, 17.6, 7, 2.4, 1.4, hedge); q.ell(0, 12.4, 17.4, 2.8, 2.6, 2, M('#dcf8ee', { glow: '#b4f7da' }));
    for (let i = 0; i < 10; i++) { const a = i * PI / 5 + .3; q.at(cos(a) * 17, sin(a) * 17, 0, (d) => { d.ell(0, 0, 1.6, 3.4, 3.4, 2.6, C.leaf); d.ell(0, 0, 3.2, 2.4, 2.4, 1.9, [C.coral, C.yellow, C.pink][i % 3]!); }); }
    q.lamp(0, 8, 6, 44, [190, 255, 215], .9);
  });
  for (const x of [122, 144]) { for (const p of CAR.car('#ffc93a').p) m.solid(p, x, 393, 0); put(x - 1, 393, (q) => q.box(-1.6, -1, 9, 1.6, 1, 10.8, C.lampOn)); }
  const bench = (x: number, y: number) => put(x, y, (q) => { q.box(0, 0, 2.2, 12, 3.4, 3.2, C.wood); q.box(0, 0, 3.2, 12, .8, 6, C.wood); for (const a of [1, 10]) q.box(a, .6, 0, a + 1, 2.8, 2.2, C.dark); });
  for (const [x, y] of [[106, 318], [124, 318], [240, 389], [262, 389]] as const) bench(x, y);
  put(40, 401, (q) => { q.box(0, 0, 0, 20, 1.2, 7, M('#f7faf8')); q.box(0, 14, 0, 20, 15.2, 7, M('#f7faf8')); q.box(0, 1.2, 0, 1.2, 14, 13, main); q.box(1.2, 1.2, 0, 20, 14, .5, M('#59667f', { ns: 1, tex: (x) => mod(x, 3) < 1 ? r.ink : x < 6 ? r.ink : undefined })); q.ext('y', [[-1, 15], [18, 19], [18, 20.4], [-1, 16.4]], -1, 16.4, M('#b2ebd8', { glow: '#b4f7da', tex: (x) => mod(x, 6) < 1 ? r.white : undefined })); for (const y of [0, 14]) q.box(15, y, 7, 16, y + 1.2, 18, C.steel); q.lamp(10, 8, 10, 30, [205, 255, 225], .9); });

  // ——— parvis du terminal 1 : oriflammes et massifs
  [A('main', '#0c9a70'), copper, C.white, C.yellow].forEach((c, i) => { for (const k of [0, 1]) put(176 + i * 15 + k * 74, 391, (q) => { q.cyl('z', 0, 0, .7, 0, 30, C.steel); q.ell(0, 0, 30.4, 1.1, 1.1, 1.1, C.yellow); q.box(.7, -.3, 11, 6.4, .3, 29, { ...c, tex: (x, _y, z) => abs(x - 3.4) < 1 && z > 14 && z < 26 && mod(z, 4) < 2.4 ? (c === C.white ? jade : r.white) : undefined }); }); });
  const bed = (x: number, y: number, w: number, d: number) => put(x, y, (q) => { q.box(0, 0, 0, w, d, 2.2, M('#f7faf8')); q.box(.8, .8, 2.2, w - .8, d - .8, 3.8, M('#5cb85f', { hl: 0, tex: (a, b, z) => { const h = hash(floor(a / 1.6) + x, floor((b - z) / 1.6)); return h > .6 ? petals[floor((a + b) / 9 + h * 1.4) % 5] : h < .2 ? lawn : undefined; } })); });
  for (let i = 0; i < 5; i++) bed(172 + i * 32, 386.4, 26, 3.6);

  // ——— ouest : hangars, citernes, radar
  for (const [x, y] of [[-318, 176], [-318, 246]] as const) put(x, y, (q) => q.cyl('x', 0, 2, 31, -36, 36, A('main', '#1aa67c', { tex: (a, b, z, nx) => nx > .9 ? (abs(b) < 23 && z < 23 ? (mod(b, 11.5) < 1 ? S(r.steel, -1) : r.steel) : r.white) : mod(a, 9) < 1 ? S(tone('main', '#1aa67c'), -1) : z > 27 ? paneL : undefined })));
  for (const [x, y] of [[-465, 95], [-439, 95], [-452, 72]] as const) put(x, y, (q) => { q.cyl('z', 0, 0, 10, 0, 15, M('#f7faf8', { tex: (_a, _b, z, _nx, _ny, nz) => nz < .9 && z > 9 && z < 11.6 ? jade : undefined })); q.ell(0, 0, 15, 9.8, 9.8, 2.6, M('#f7faf8')); q.box(9.4, -1, 0, 10.8, 1, 17, C.steel); });
  put(-404, 104, (q) => { q.box(-5, -5, 0, 5, 5, 16, M('#f7faf8', { tex: (_x, _y, z) => mod(z, 8) < 4 ? r.coral : undefined })); q.box(-7, -1.4, 18, 7, 1.4, 26, C.steel); q.box(-1, -1, 16, 1, 1, 18, C.dark); q.ell(0, 0, 27, 1.2, 1.2, 1.2, C.red); });
  put(-272, 296, (q) => { q.box(0, 0, 0, 44, 22, 15, M('#f0564f', { tex: (x, _y, z, nx, ny) => ny > .9 && z < 12 && mod(x, 14.6) > 2 && mod(x, 14.6) < 12.6 ? (mod(z, 3.4) < .8 ? r.steel : r.white) : nx > .9 && z > 5 && z < 12 ? r.glass : undefined })); q.box(-1, -1, 15, 45, 23, 17, C.white); q.box(4, 2, 17, 14, 12, 30, M('#f0564f', { tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 23 && z < 28 ? r.glass : undefined })); q.box(3, 1, 30, 15, 13, 32, C.white); });

  // champs solaires entre les voies de circulation
  const solar = M('#2f5fae', { tex: (x, y, _z, _nx, _ny, nz) => nz > .4 ? (mod(x, 8) < .9 || mod(y, 6) < .7 ? r.steel : mod(x + y, 27) < 4 ? S(ramp('#2f5fae'), 2) : undefined) : r.white });
  for (const [u, v0, v1] of [[0, -118, -60], [-183, -166, -60], [-337, -186, -74]] as const) for (let v = v0; v < v1; v += 13) for (const o of u ? [-11, 11] : [-18, 0, 18]) { const [x, y] = at(u + o, v + o / 4); put(x, y, (q) => q.ext('x', [[-3.4, 3.6], [3.4, 1.2], [3.4, 2], [-3.4, 4.4]], -5.6, 5.6, solar)); }

  // ——— éclairage public
  for (const x of [-250, -186, -122, -58, 6, 184, 240, 352, 470, 546, 610]) put(x, 421, (q) => P.lamp(q, 22));
  for (let i = -8; i < 21; i++) put(i * 34 + 6, 453, (q) => (i & 1 ? P.tree(q, .66, i % 4 === 1 ? 3 : 1) : P.bush(q, i & 2 ? 1 : 2)));
  for (const x of [-202, -124, -32, 42, 134, 226, 318, 410, 502, 594, 686]) put(x, 477, (q) => P.lamp(q, 22));
  for (const [x, y] of [[-222, 350], [-300, 211], [560, -146], [560, -60], [540, 0], [470, 6], [-150, 402], [-60, 402], [504, 300], [504, 180]] as const) put(x, y, (q) => P.lamp(q, 26));
  const wild: [number, number, number?][] = [[-236, 350, 2], [-262, 380, 1], [-300, 356, 3], [-226, 384], [-420, 150, 1], [-436, 170], [-398, 142, 3], [-374, 150, 1], [-480, 130, 2], [-380, 204, 1], [-366, 280, 1], [-350, 296], [560, 20, 1], [544, 34], [600, -40, 2], [620, -10, 1], [590, -100], [640, -80, 3], [660, -30, 1], [700, 0], [690, -100, 1], [570, -165, 2], [640, -150], [740, -60, 1], [760, -10, 2], [-20, 408, 1], [-70, 410], [-120, 408, 3], [-180, 410, 1], [-240, 408], [8, 404, 1]];
  wild.forEach(([x, y, v = 0], i) => put(x, y, (q) => (hash(i, 23) > .84 ? P.pine(q, 1.1) : P.tree(q, .8 + hash(i, 5) * .35, v))));
}

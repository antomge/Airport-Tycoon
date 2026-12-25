import { PLANS } from '../../src/scene/routes.ts';
import { A, tone } from '../decor.ts';
import { hash, M, Model, ramp, S, type Tex } from '../engine.ts';
import { G, grass, lanes, mouth, planksX, runway, slab, tiles } from '../ground.ts';
import { azure, bridge, pearl } from '../kit.ts';
import { C, mod, P, r } from '../props.ts';

const { abs, PI, cos, sin, atan2, floor, hypot } = Math;
const blue = azure.r, deep = tone('deep', '#2b5fb8'), lawn = ramp('#7cc566'), lawnL = ramp('#89cf6f'), paveA = ramp('#e9e6df'), paveB = ramp('#dedbd5'), stripe = tone('soft', '#a9cbf5');
const hallA = ramp('#eef2f7'), hallB = ramp('#e2e8f0'), loungeA = tone('floor', '#a9c8f4'), loungeB = tone('floorB', '#9dbef0'), terraA = ramp('#f0dfc6'), terraB = ramp('#e8d3b5'), coolA = tone('floor', '#d3e6f3'), coolB = tone('floorB', '#c5dcee');
/** verre de l'aérogare : bleu le jour, bleu clair la nuit */
const pale = tone('tint', '#a9def4', '#7fb6ee'), paleL = tone('tintL', '#d5f1fb', '#b9dcff');
const lit = ramp('#8fb4d8', { glow: '#ffd68c' }), dim = ramp('#86aacf', { glow: '#3a4a78' }), flowerbed = ['#ff6d57', '#ffc93a', '#ff9fb0', '#ffffff'].map((c) => ramp(c));

/** les rues des pavillons, de l'autre côté du boulevard */
const VILLAGE: [[number, number][], number][] = [[[[82, 160], [82, 236], [290, 236], [290, 160]], 5.5], [[[-153, 160], [-153, 236], [-122, 236]], 5.5], [[[-178, 214], [-153, 214]], 3.4], [[[82, 236], [82, 286]], 3.4]];

/** Aéroport national : long terminal de verre bleu, quatre places dont deux à passerelle, grande tour, boulevard et ville au loin. */
export function national(): Model {
  const m = new Model(), plan = PLANS.national, { x0, x1, y1, wall } = plan.terminal, wing = plan.wing!, [d0, d1] = plan.door, [g0, g1] = plan.gateDoor, RY = plan.runway;
  const half = { widebody: 0, jet: 34, turboprop: 29, tourism: 20, superjumbo: 0, supersonic: 0 }, nose = { widebody: 0, jet: 36, turboprop: 28, tourism: 18, superjumbo: 0, supersonic: 0 };

  m.box(-700, -700, -6, 700, 700, 0, M('#8fd273', { ns: 1, o: 0, hl: 0, tex: (x, y) => {
    const strip = runway(x, y - RY, 22);
    if (strip !== undefined) return strip;
    for (const s of plan.stands) if (abs(x - s.x) < 11 && y > RY && y < -144) return abs(x - s.x) < .8 ? G.yel : G.asph;
    if (x > -300 && x < -174 && y > -212 && y < RY) return x < -298.6 || x > -175.4 || y < -210.6 ? S(G.conc, -1) : slab(x, y); // devant les hangars
    if (abs(y - RY) < 25) return S(G.conc, -1);
    if (x > -204 && x < 180 && y >= -146 && y < 0) return apron(x, y);
    if (y >= 104 && y < 172) return boulevard(x, y);
    if (y > 0 && y < 104 && x > -206 && x < 214) {
      if (x > 76 && x < 206 && y > 52) return x < 77.4 || x > 204.6 || y < 53.4 || (y > 102.6 && (x < 188 || x > 203)) ? G.side : G.asph;
      if (y > y1 && x < 76) return pave(x, y);
      if (x > x0 - 8 && x < 76 && y > y1 - 2) return pave(x, y);
    }
    if (y < -244 && x > -150) { // rues de la ville
      const u = mod(x + 150, 52), v = mod(-y - 244, 50);
      if (u < 11 || v < 11) return (abs(u - 5.5) < .7 && v >= 11 && mod(y, 10) < 6) || (abs(v - 5.5) < .7 && u >= 11 && mod(x, 10) < 6) ? G.white : G.road;
      return u < 14 || v < 14 || u > 49 || v > 47 ? G.side : hash(floor((x + 150) / 52), floor((y + 244) / 50)) > .78 ? lawn : G.conc;
    }
    if (y >= 172 && y < 300) { const k = lanes(x, y, VILLAGE); if (k !== undefined) return k; }
    const pond = ((x + 18) / 58) ** 2 + ((y - 232) / 27) ** 2, path = abs(pond - 1.5);
    if (pond < 1) return pond > .9 ? G.side : hash(floor(x / 5), floor(y)) > .87 ? G.water2 : G.water;
    if (path < .13 || (abs(x + 18) < 4 && y > 172 && y < 201)) return mod(x + y, 7) < 1 ? S(G.dirt, 1) : G.dirt;
    return grass(x, y);
  } }));

  function apron(x: number, y: number): number {
    if (y < -144 || x < -202 || x > 178) return S(G.conc, -1);
    for (const s of plan.stands) {
      const dx = abs(x - s.x), stop = s.y + nose[s.plane], w = half[s.plane];
      if (dx < .8 && y < stop) return G.yel;
      if (abs(y - stop) < .8 && dx < 8) return G.yel;
      if (abs(dx - w - 1.2) < .7 && y > -140 && y < stop + 6 && mod(y, 6) < 4) return s.bridge ? blue : G.red;
      if (s.bridge && dx > 4 && dx < 9 && y > -140 && y < -134) return mod(y - x, 4) < 2 ? G.yel : slab(x, y, 26);
    }
    return slab(x, y, 26);
  }
  function pave(x: number, y: number): number {
    if (x > d0 && x < d1) return mod(y, 8) < 1.4 ? S(stripe, 1) : stripe; // tapis d'accueil jusqu'à la porte
    if (mod(x, 12) < 1 || mod(y - 88, 8) < 1) return S(paveB, -1);
    return (floor(x / 12) + floor((y - 88) / 8)) & 1 ? paveA : paveB;
  }
  function boulevard(x: number, y: number): number {
    const k = y < 117 ? mouth(x, y, 188, 203, 117) : y < 162 ? undefined : [82, 290, -153].reduce<number | undefined>((v, c) => v ?? mouth(x, y, c - 5.5, c + 5.5, 162, -1, 10, 6), undefined);
    if (k !== undefined) return k;
    if (y < 116) return x > -206 && x < 76 ? pave(x, y) : mod(x, 9) < 1 || mod(y - 104, 6) < 1 ? S(G.side, -1) : G.side;
    if (y < 117) return S(G.conc, 1);
    if (y < 128) return y > 127 && mod(x, 8) < 5 ? G.white : G.asph;
    if (y < 141 || (y >= 149 && y < 162)) return y >= 140 && y < 150 ? S(G.white, -1) : hash(floor(x), floor(y)) < .03 ? G.asph : G.road;
    if (y < 149) return y < 142 || y >= 148 ? G.conc : hash(floor(x / 2), floor(y / 2)) > .8 ? flowerbed[floor(mod(x, 72) / 18)]! : lawnL;
    return mod(x, 9) < 1 ? S(G.side, -1) : G.side;
  }

  // sol du terminal
  const floorTex: Tex = (x, y, _z, nx, ny) => {
    if (nx > .9 || ny > .9) return S(blue, 1);
    if (x < -58) return tiles(x, y, coolA, coolB, 9);
    if (y > 29.5 && y < 36.5) return abs(y - 33) < .8 && mod(x, 9) < 5 ? blue : tiles(x, y, hallA, hallB, 7); // couloir fléché
    if (y < 30) return x > 88 && x < 126 ? planksX(x, 6) : x >= 140 || x < -12 ? tiles(x, y, terraA, terraB) : tiles(x, y, loungeA, loungeB, 6);
    if (x > d0 && x < d1 && y > 76) return mod(y, 6) < 1 ? S(stripe, 1) : stripe;
    return tiles(x, y, hallA, hallB, 11);
  };
  m.at(0, 0, 0, () => { const mat = M('#eef2f7', { ns: 1, tex: floorTex }); m.box(x0, 0, 0, x1, y1, 1, mat); m.box(x1, 0, 0, wing.x1, wing.y1, 1, mat); });

  // façade de verre, montants blancs, bandeau de toit en porte-à-faux
  const pane = (u: number, z: number) => z < 3 ? deep : z < 4 ? r.white : z > 28 ? r.white : mod(u, 13) < 1.3 || abs(z - 19) < .6 ? r.white : mod(u + z * .8, 31) < 4 || mod(u + z * .8 + 9, 31) < 1.6 ? paleL : pale;
  const glass: Tex = (x, y, z, nx, ny) => ny > .9 ? pane(x - x0 - 3, z) : nx > .9 ? pane(y - 3, z) : undefined;
  m.at(0, 0, 0, () => {
    const back = M('#f4f7fb', { tex: glass });
    let from = x0;
    for (const [a, b] of [[g0, g1], [50, 62], [128, 140]] as const) { // porte de la piste, puis les deux passerelles
      m.box(from, 0, 0, a, 3, wall, back);
      m.box(a, 0, 20, b, 3, wall, A('main', '#3f8cf0', { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 21.5 && z < 23 && x > a + 1 && x < b - 1 ? r.white : ny > .9 && z > 25 ? pane(x - x0 - 3, z) : undefined }));
      from = b;
    }
    m.box(from, 0, 0, wing.x1, 3, wall, back);
    m.box(x0, 3, 0, x0 + 3, y1, wall, back);
  });
  const roof = (u: number): number | undefined => mod(u, 26) < 1.2 ? S(r.white, -1) : mod(u, 26) > 8 && mod(u, 26) < 19 ? paleL : undefined;
  m.at(0, 0, 0, () => {
    m.ext('x', [[-9, wall + 6], [7, wall + 1], [7, wall + 3], [-9, wall + 8]], x0 - 7, wing.x1 + 5, M('#f4f7fb', { tex: (x, y, _z, _nx, _ny, nz) => nz < .5 || y > 4.5 ? blue : y > -7 && y < 2.6 ? roof(x) : undefined }));
    m.ext('y', [[x0 - 7, wall + 5.4], [x0 + 6, wall + 1], [x0 + 6, wall + 3], [x0 - 7, wall + 7.4]], 5, y1 + 3, M('#f4f7fb', { tex: (x, y, _z, _nx, _ny, nz) => nz < .5 || x > x0 + 3.6 ? blue : x > x0 - 5.4 && x < x0 + 2 ? roof(y + 8) : undefined }));
    for (let x = x0 + 29; x < wing.x1; x += 26) m.box(x - .8, 3, wall - 4, x + .8, 13, wall - 1.6, C.white); // poutres coupées
    for (let y = 24; y < y1; y += 21) m.box(x0 + 3, y - .8, wall - 4, x0 + 12, y + .8, wall - 1.6, C.white);
  });
  // garde-corps vitrés côté lecteur
  m.at(0, 0, 0, () => {
    const low = M('#f4f7fb', { tex: (x, y, z, nx) => z > 1.6 && z < 6 ? (mod(nx > .9 ? y : x, 14) < 1.2 ? undefined : paleL) : z >= 6 ? blue : undefined });
    m.box(x0 + 3, y1 - 2, 0, d0 - 3, y1, 7, low);
    m.box(d1 + 3, y1 - 2, 0, x1, y1, 7, low);
    m.box(x1 - 2, wing.y1, 0, x1, y1 - 2, 7, low);
    m.box(x1, wing.y1 - 2, 0, wing.x1, wing.y1, 7, low);
    m.box(wing.x1 - 2, 3, 0, wing.x1, wing.y1 - 2, 7, low);
  });
  // grand portail
  m.at(0, 0, 0, () => {
    for (const x of [d0 - 3, d1]) m.box(x, y1 - 3, 0, x + 3, y1 + 1, 24, azure);
    m.box(d0 - 5, y1 - 4, 24, d1 + 5, y1 + 2, 30, A('main', '#3f8cf0', { glow: '#4f97f5', tex: (x, _y, z, _nx, ny, nz) => nz > .9 ? r.white : ny > .9 && z > 25.4 && z < 28.6 && x > d0 - 2 && x < d1 + 2 && mod(x - d0 + 2, 3.3) < 2.4 ? r.white : undefined }));
    m.lamp(7, 94, 18, 50, [210, 230, 255], .9);
  });
  for (const [x, y] of [[-115, 82], [-60, 83], [-10, 83], [26, 83], [60, 83], [62, 40], [-57, 40], [165, 38]] as const) m.at(x, y, 1, P.plant);
  for (const x of [-90, -30, 30, 90, 150]) m.lamp(x, 34, 22, 46, [255, 232, 190], .75);
  for (const x of [-90, -40, 40]) m.lamp(x, 74, 20, 42, [255, 232, 190], .7);

  for (const s of plan.stands) if (s.bridge) m.at(s.bridge[0]![0], 0, 0, (q) => bridge(q, s.y + 17));
  tower(m, -160, 32);
  // hangars bleus
  for (const [x, y] of [[-268, -236], [-206, -236]] as const) m.at(x, y, 0, (q) => q.cyl('y', 0, 2, 26, -25, 25, A('main', '#4b93e6', { tex: (b, a, z, _nx, ny) => ny > .9 ? (abs(b) < 19 && z < 20 ? (mod(b, 9.5) < 1 ? S(r.steel, -1) : r.steel) : r.white) : mod(a, 7) < 1 ? S(tone('main', '#4b93e6'), -1) : z > 24 ? r.glassL : undefined })));
  m.at(-70, -149.5, 0, (q) => { q.box(-.6, -.6, 0, .6, .6, 17, C.dark); q.cyl('x', 0, 16, 2.4, .6, 4.6, C.coral); q.cyl('x', 0, 16, 2, 4.6, 8, C.white); q.cyl('x', 0, 16, 1.6, 8, 11, C.coral); });
  city(m);
  surroundings(m);
  for (let i = -34; i < 28; i++) for (const s of [-1, 1]) m.at(i * 18, RY + s * 24, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 1.6, C.lampOn); q.lamp(0, 0, 1, 9, [255, 225, 150], .7); });
  return m;
}

const oct = (R: number) => Array.from({ length: 8 }, (_, i): [number, number] => [R * cos(PI / 8 + i * PI / 4), R * sin(PI / 8 + i * PI / 4)]);

/** Tour de contrôle élancée : fût blanc à bandeau vitré, corolle, cabine panoramique. */
function tower(m: Model, x: number, y: number): void {
  m.at(x, y, 0, (q) => {
    q.box(-17, -13, 0, 17, 13, 14, M('#f4f7fb', { tex: (a, b, z, nx, ny, nz) => nz > .9 ? (abs(a) > 15.6 || abs(b) > 11.6 ? undefined : hallB) : ny > .9 || nx > .9 ? (z > 4 && z < 11 && mod(ny > .9 ? a : b, 8) > 1.4 ? r.glass : z < 2 ? deep : undefined) : undefined }));
    q.ext('z', oct(8), 14, 30, pearl);
    q.ext('z', oct(6.4), 30, 82, M('#f4f7fb', { tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? undefined : abs(a - b) < 3.2 && z < 78 ? (mod(z, 8) < 1 ? r.white : r.glass) : z > 72 && z < 76 ? blue : undefined }));
    [[8, 82, 84.6], [10.4, 84.6, 87.2], [12.6, 87.2, 90]].forEach(([R, a, b], i) => q.ext('z', oct(R!), a!, b!, i === 1 ? azure : pearl));
    q.ext('z', oct(11.4), 90, 101, M('#a9def4', { glow: '#bfe6ff', tex: (a, b, z) => z < 91.6 || mod(atan2(b, a) * 8 / PI + .5, 2) < .22 ? r.white : z > 98 ? r.glassL : undefined }));
    q.ext('z', oct(13.4), 101, 103.4, azure);
    q.ext('z', oct(8), 103.4, 105, pearl);
    q.box(-.6, -.6, 105, .6, .6, 124, M('#f8f6f1', { tex: (_a, _b, z) => mod(z, 6) < 3 ? r.coral : undefined }));
    q.ell(0, 0, 124.6, 1.5, 1.5, 1.5, C.red);
    q.cyl('z', 5, 1, 2.2, 105, 107, C.steel); q.ell(5, 1, 109, 3, 3, 2.6, C.white);
    q.box(-7, -1, 105, -2, 0, 110, C.steel);
    q.lamp(0, 0, 95, 40, [150, 205, 255], .9); q.lamp(0, 0, 124, 14, [255, 90, 80], .9);
  });
}

/** La ville, au-delà de la piste : fenêtres allumées la nuit, teintes plus douces que l'aéroport. */
function city(m: Model): void {
  const tints = ['#dfe7f1', '#cfdcec', '#efe4d2', '#e6cdb9', '#c3d5ea', '#ece9e4', '#d9c6cf'];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) {
    const x = -136 + i * 52, y = -258 - j * 50, sx = x - y, sy = (x + y) / 2, h1 = hash(i * 7 + 3, j * 11 + 1);
    if (sx > 440 || sy < -350) continue;
    if (h1 > .86) { for (const [a, b] of [[8, -10], [24, -24], [9, -27], [26, -8]] as const) m.at(x + a, y + b, 0, (q) => P.tree(q, .8, (i + j) % 3)); continue; }
    const block = (a: number, b: number, w: number, d: number, h: number, k: number) => m.at(x + a, y + b, 0, (q) => {
      const c = tints[floor(hash(i + k * 5, j * 3 + k) * tints.length)]!, style = hash(j + k, i * 5) > .55;
      q.box(0, -d, 0, w, 0, h, M(c, { tex: (u, v, z, nx, ny, nz) => {
        if (nz > .9) return u < 1.2 || v > -1.2 || u > w - 1.2 || v < 1.2 - d ? undefined : S(ramp(c), -1);
        const t = ny > .9 ? u : nx > .9 ? -v : -1;
        if (t < 0 || z < 5 || z > h - 3) return z < 5 && t > 0 && mod(t, 6) > 1.4 && z > 1 ? lit : undefined;
        const on = hash(floor(t / (style ? 3.4 : 5)) + i * 31 + k * 7, floor(z / 5) + j * 17 + (ny > .9 ? 0 : 50)) > .42 ? lit : dim;
        return style ? (mod(z, 5) > 1.6 ? on : undefined) : mod(t, 5) > 1.8 && mod(z, 5) > 1.8 ? on : undefined;
      } }));
      if (h > 44) { q.box(w * .25, -d * .75, h, w * .75, -d * .25, h + 5, M(c)); q.box(w / 2 - .4, -d / 2 - .4, h + 5, w / 2 + .4, -d / 2 + .4, h + 13, C.dark); } else if (hash(i, j + k) > .5) { q.box(3, -7, h, 8, -3, h + 3, C.steel); q.cyl('z', w - 6, -d + 6, 2.6, h, h + 4.6, C.woodD); }
    });
    const tall = 20 + h1 * 40 + (hypot(i - 4, j - 1) < 1.8 ? 26 : 0);
    if (hash(i, j) > .45) { block(2, -1, 15, 32, tall * .66, 1); block(19, -1, 14, 15, tall * .5, 2); block(19, -18, 14, 15, tall, 3); }
    else { block(2, -1, 31, 14, tall * .6, 4); block(2, -17, 14, 16, tall * .85, 5); block(18, -17, 15, 16, tall * .5, 6); }
  }
}

function surroundings(m: Model): void {
  const { x0, x1, y1 } = PLANS.national.terminal, at = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  // parvis : massifs fleuris contre la façade, bancs, réverbères, drapeaux
  const bed = (x: number, y: number, w: number, d = 5) => at(x, y, (q) => {
    q.box(0, 0, 0, w, d, 2.2, pearl);
    q.box(.8, .8, 2.2, w - .8, d - .8, 3.6, M('#5cb85f', { hl: 0, tex: (a, b, z) => { const h = hash(floor(a / 1.6) + x, floor((b - z) / 1.6)); return h > .62 ? flowerbed[floor(a / 9 + h * 1.4) % 4] : h < .2 ? lawn : undefined; } }));
  });
  for (const x of [-114, -84, -54]) bed(x, y1 + 2, 24);
  bed(-28, y1 + 2, 16);
  for (const [x, c] of [[-20, '#3f8cf0'], [-26, '#ffc93a'], [-32, '#ff6d57']] as const) at(x + 1, y1 + 4.6, (q) => { q.cyl('z', 0, 0, .7, 0, 34, C.steel); q.ell(0, 0, 34.4, 1.1, 1.1, 1.1, C.yellow); q.ext('y', [[.6, 33], [11, 32], [11, 26.4], [.6, 26]], -.3, .3, M(c, { tex: (_x, _y, z) => abs(z - 29.4) < 1 ? r.white : undefined })); });
  const bench = (x: number, y: number) => at(x, y, (q) => { q.box(0, 0, 2.2, 12, 3.4, 3.2, C.wood); q.box(0, 0, 3.2, 12, .8, 6, C.wood); for (const a of [1, 10]) q.box(a, .6, 0, a + 1, 2.8, 2.2, C.dark); });
  for (const x of [-104, -78]) bench(x, 106);
  // sculpture : un avion de papier bleu sur son socle
  at(-184, 98, (q) => {
    q.cyl('z', 0, 0, 13, 0, 1.6, pearl); q.cyl('z', 0, 0, 11, 1.6, 2.6, M('#5cb85f', { hl: 0, tex: (a, b) => hash(floor(a / 1.6), floor(b / 1.6)) > .5 ? flowerbed[floor(atan2(b, a) + 4) % 4] : undefined })); q.ext('z', oct(4), 2.6, 12, pearl);
    q.ext('y', [[-9, 12], [-5, 12], [13, 25], [-11, 19]], -.8, .8, azure);
    for (const s of [-1, 1]) q.ext('z', [[12, 0], [-11, s], [-13, s * 12]], 19.6, 21, A('main', '#6aa9f7'));
    q.lamp(0, 8, 12, 26, [170, 210, 255], .8);
  });
  // station de navette urbaine, d'où l'on repart
  at(-160, 90, (q) => {
    q.box(0, 0, 0, 26, 1.4, 15, M('#a9def4', { glow: '#ffd68c', tex: (x, _y, z) => mod(x, 8.6) < 1 || z < 1.4 ? r.white : undefined }));
    q.box(0, 1.4, 0, 1.4, 13, 15, M('#a9def4', { glow: '#ffd68c', tex: (_x, y, z) => mod(y, 6) < 1 || z < 1.4 ? r.white : undefined }));
    q.box(-2, -2, 15, 28, 15, 17, M('#f4f7fb', { tex: (_x, y, _z, _nx, _ny, nz) => nz < .9 ? blue : abs(y - 6) < 2 ? r.glassL : undefined }));
    q.box(24.4, 11.6, 0, 25.6, 12.8, 15, C.steel); q.box(4, 2, 2.4, 20, 4.4, 3.6, C.wood);
    q.lamp(13, 8, 11, 34);
  });
  // abords du parking
  const hedge = (x: number, y: number, w: number, d: number) => at(x, y, (q) => q.box(0, 0, 0, w, d, 5, M('#43a866', { hl: 0, tex: (a, b, z) => { const h = hash(floor(a / 1.7) + x, floor(b / 1.7) + floor(z / 1.7) * 9); return h > .8 ? lawnL : h < .2 ? S(ramp('#43a866'), -1) : undefined; } })));
  hedge(70, 46.6, 100, 3.4); hedge(208, 54, 3.4, 48);
  at(87, 92, (q) => { // sortie des piétons
    q.box(0, 0, 0, 13, 1.2, 13, C.glass); q.box(0, 1.2, 0, 1.2, 9, 13, C.glass); q.box(-1, -1, 13, 14, 10, 14.8, azure); q.box(11.8, 7.8, 0, 13, 9, 13, C.steel); q.lamp(7, 8, 10, 24);
  });

  for (const x of [-190, -128, -66, 100, 158, 226]) at(x, 114, (q) => P.lamp(q, 22));
  for (let i = -11; i < 13; i++) at(i * 34 + 6, 145, (q) => (i & 1 ? P.tree(q, .72, i & 2 ? 3 : 0) : P.bush(q, i & 2 ? 1 : 2)));
  for (const x of [-250, -180, -106, -40, 34, 112, 190, 262, 334]) at(x, 169, (q) => P.lamp(q, 22));
  for (const [x, y] of [[-206, -146], [182, -146], [182, -2], [-206, -2]] as const) at(x, y, (q) => P.lamp(q, 26));

  // parc : étang et son jet d'eau, ponton, canards
  at(-18, 232, (q) => { q.cyl('z', 0, 0, 5, 0, 1.6, pearl); for (const [R, z] of [[3.6, 5], [2.4, 9], [1.2, 13]] as const) q.ell(0, 0, z, R, R, 4.6, M('#d5f1fb', { o: 0, ns: 1, glow: '#a9d8ff' })); q.lamp(0, 0, 4, 24, [150, 205, 255], .8); });
  at(-60, 218, (q) => { q.box(-16, -2, 1, 8, 2, 2.2, M('#e0a468', { tex: (x) => mod(x, 3) < .8 ? S(C.wood.r, -1) : undefined })); for (const x of [-15, 6]) for (const s of [-1.8, 1]) q.box(x, s, 0, x + 1, s + .8, 3.6, C.woodD); });
  for (const [x, y] of [[8, 226], [14, 230], [-44, 240]] as const) at(x, y, (q) => { q.ell(0, 0, 1, 2.2, 1.5, 1.3, C.white); q.ell(1.8, 0, 2.8, 1, 1, 1, C.white); q.box(2.5, -.3, 2.4, 3.5, .3, 2.9, C.yellow); });
  for (const [x, y] of [[-26, 197], [38, 206], [-86, 236]] as const) bench(x, y);
  // pavillons
  const house = (x: number, y: number, c: string, w = 24, d = 20) => at(x, y, (q) => {
    q.box(0, 0, 0, w, d, 12, M('#f3e7d0', { tex: (a, b, z, nx, ny) => { const u = ny > .9 ? a : nx > .9 ? b : -1, n = ny > .9 ? w : d; if (u < 0) return; if (ny > .9 && abs(u - n / 2) < 2 && z < 8) return C.woodD.r; return z > 4 && z < 9 && (abs(u - n * .22) < 2.4 || abs(u - n * .78) < 2.4) ? r.glass : z < 1.4 ? r.steel : undefined; } }));
    q.ext('x', [[-2.4, 11], [d + 2.4, 11], [d / 2, 22]], -2, w + 2, M(c, { tex: (a, _b, z, nx) => nx > .9 ? C.cream.r : mod(z, 2.6) < .8 ? S(ramp(c), -1) : mod(a, 9) < .8 ? S(ramp(c), 1) : undefined }));
    q.box(w - 7, d * .3, 15, w - 4, d * .3 + 3, 24, C.coralD); q.lamp(w / 2, d + 4, 6, 20);
  });
  house(96, 196, '#ff6d57'); house(146, 206, '#4b93e6'); house(204, 196, '#ff8a4d', 28); house(110, 252, '#8c5bb5'); house(164, 262, '#1fb3a7', 28); house(254, 200, '#4b93e6'); house(68, 290, '#ff8a4d'); house(-138, 204, '#ff6d57', 28); house(-192, 188, '#4b93e6');

  const trees: [number, number, number?][] = [
    [-214, 14, 1], [-228, 38], [-212, 60, 2], [-240, 6, 3], [-250, 60, 1], [-264, 26], [-280, 70, 2], [-232, 84, 1], [-300, 40], [-222, -30, 1], [-240, -56], [-226, -88, 2], [-254, -96, 1], [-270, -40], [-290, -80, 2], [-310, -20, 1],
    [-130, 14, 2], [-134, 66, 3], [-138, 48], [-196, 58, 1], [-190, 8], [178, 12, 3], [190, 30, 1], [204, 16], [184, -14, 2], [198, -40, 1], [192, -74], [214, -100, 2], [224, -60, 1], [220, 40, 2], [230, 70, 1], [226, 94], [246, 20], [250, -20, 1], [262, 50, 3], [276, 0], [246, 86, 2], [290, 70, 1], [300, 30], [262, -70, 2], [284, -44],
    [-40, -220, 1], [-20, -230], [2, -218, 2], [26, -228, 1], [48, -218], [74, -230, 1], [98, -218, 2], [122, -228], [146, -218, 1], [172, -230, 3], [196, -220], [220, -228, 1], [-62, -230, 2], [-88, -218, 1], [-116, -228], [-140, -216, 2], [-170, -248], [-320, -218, 1], [-346, -234, 2], [-300, -254], [184, -118, 1], [206, -134], [226, -120, 2], [-224, -124], [-246, -140, 1], [-276, -130, 2],
    [-100, 184, 1], [-74, 190, 3], [-98, 216], [-96, 250, 2], [-104, 276, 1], [-74, 268], [-46, 272, 1], [-20, 276, 3], [10, 270], [36, 262, 1], [54, 244, 2], [60, 216], [30, 184, 1], [52, 188, 3], [4, 186], [-46, 186, 2], [-150, 256, 1], [-176, 236], [-216, 214, 2], [-240, 190], [70, 246, 1], [150, 252, 3], [98, 276, 2], [140, 290], [206, 256, 1], [236, 254], [196, 280, 2], [240, 186, 1], [304, 192, 3], [306, 240], [40, 300, 1], [0, 304, 2], [-40, 306], [-80, 300, 1], [100, 320], [160, 316, 2], [224, 300, 1], [260, 262],
  ];
  trees.forEach(([x, y, v = 0], i) => at(x, y, (q) => (hash(i, 17) > .85 ? P.pine(q, 1.1) : P.tree(q, .8 + hash(i, 5) * .35, v))));
  for (const [x, y, v] of [[x0 - 6, 20, 0], [x0 - 6, 34, 1], [x0 - 6, 50, 2], [x0 - 6, 74, 0], [176, 38, 1], [182, 48, 0], [-196, 30, 1], [x1 + 6, 60, 0], [x1 + 6, 74, 1], [x1 + 6, 86, 2], [-60, 252, 1], [26, 248, 0], [40, 232, 2], [94, 224, 1], [138, 222, 0], [198, 224, 1]] as const) at(x, y, (q) => P.bush(q, v));
}

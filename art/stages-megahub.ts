import { RING } from '../src/scene/plans/megahub.ts';
import { PLANS, type StandPlan } from '../src/scene/routes.ts';
import type { ElementId } from '../src/sim/types.ts';
import { A } from './decor.ts';
import { hash, M, Model, ramp, S, type Mat, type Tex } from './engine.ts';
import { AQUA, at, crate, crest, crew, dawn1, dawn2, deep, face, front, gild, gilt, glint, glow, gold, jet, lotus, main, palm, pane, paneL, pearl, petal, place, power, rose, snow, softL, TOWER, WARM, WATER } from './kit-megahub.ts';
import { belts, mast, mat, rope, turned, vending, type Stage } from './kit.ts';
import { C, mod, P, r, sign } from './props.ts';
import { cafeShop, coffeeShop, flag, glassWall, neon, pressShop, row, small, souvenirsShop, trolley, type Tint } from './stages-national.ts';

/** Décors du mégahub : nacre, or et rose lotus. */
const { floor, abs, PI, cos, sin, atan2, hypot, min, max } = Math;
const V: Tint = { mat: main, hex: '#efa524', role: 'main' }, soften = mat('soft', '#ffdc98'), go = ramp('#4cc26a', { glow: '#7dffa0' }), cyan = ramp('#7fe6f4', { glow: '#8ff2ff' });
const bright = A('main', '#efa524', { glow: '#ffb83a' }), night = ramp('#2b3f66', { glow: '#33508a' }), board = M('#26395c', { glow: '#2d4a78' });
/** panneau de face, texte ou dessin en points : ['#..', …] */
const dots = (rows: string[], u0: number, z1: number, c: number) => (u: number, z: number): number | undefined => rows[floor(z1 - z)]?.[floor(u - u0)] === '#' ? c : undefined;
const seatRow = (m: Model, u: number, v: number, c: Mat) => { face(m, u - 4, u + 4, v - 2.4, v + 1.6, 2, 3.4, c); face(m, u - 4, u + 4, v - 3.4, v - 2.4, 2, 8.4, c); face(m, u - 1, u + 1, v - 2, v + 1, 0, 2, C.dark); };
/** tableau des vols de face */
const flights = (m: Model, u0: number, v: number, w: number, h: number, z: number) => face(m, u0 - w / 2, u0 + w / 2, v, v + 1, z, z + h, { ...board, tex: front((p, k) => { const x = p - u0 + w / 2, l = floor((z + h - k - 1.4) / 2.4), q = mod(z + h - k - 1.4, 2.4); if (l < 0 || q > 1.2 || k < z + 1.4 || x < 1.6 || x > w - 1.6) return undefined; if (l === 0) return x < w * .5 ? r.amber : undefined; return x > w - 6 ? (l % 3 === 1 ? dawn2 : go) : hash(floor(x / 1.4), l * 7) > .3 && x < w - 8 ? r.txt : undefined; }) });

/* ---------- parking : des silos de verre où les voitures sont rangées comme des bijoux ---------- */
const PAINT = ['#ff6d57', '#fdfaf4', '#4b93e6', '#ffc93a', '#1fb3a7', '#e8617f', '#8a94a8', '#35435f'].map((c) => ramp(c)), haze = ramp('#cfeaf4', { glow: '#ffe2a8' }), slabG = ramp('#efe6d6', { glow: '#ffd68c' });
function silo(m: Model, x: number, y: number, R: number, levels: number, crown: boolean): void {
  m.at(x, y, 0, (q) => {
    const h = levels * 11 + 3, step = 2 * PI / Math.round(2 * PI * R / 12);
    q.cyl('z', 0, 0, R + 1.6, 0, 3, pearl);
    q.cyl('z', 0, 0, R, 3, h, M('#cfeaf4', { glow: '#ffe2a8', tex: (a, b, z, _nx, _ny, nz) => {
      if (nz > .9) return undefined;
      const lv = floor((z - 3) / 11), k = mod(z - 3, 11), t = mod(atan2(b, a) + lv * .31, step) / step, u = (t - .5) * 12, c = PAINT[floor(hash(floor((atan2(b, a) + lv * .31) / step) + 40, lv * 5 + floor(x)) * 8)]!;
      if (k < 1.4) return k > .8 ? gilt : snow;
      if (abs(u) > 5.4) return snow;
      if (hash(floor((atan2(b, a) + lv * .31) / step) + 9, lv + 70) < .12) return haze;
      return k > 2 && k < 5.4 && abs(u) < 4.6 ? (k < 3 && abs(abs(u) - 2.8) < 1 ? r.ink : c) : k >= 5.4 && k < 7.8 && abs(u) < 3 ? (abs(u) < 2.4 && k < 7.2 ? r.dglass : c) : k > 9.4 ? slabG : haze;
    } }));
    q.cyl('z', 0, 0, R + 1.2, h, h + 2.4, main); q.cyl('z', 0, 0, R - 2, h + 2.4, h + 3.2, M('#7ccf6d', { hl: 0, tex: (a, b) => hash(floor(a / 2), floor(b / 2)) > .76 ? dawn2 : undefined }));
    q.cyl('z', 0, 0, 4.4, h + 3, h + 8, M('#fdfaf4', { tex: (_a, _b, z, _nx, _ny, nz) => nz < .9 && z > h + 4 && z < h + 7 ? pane : undefined }));
    if (crown) for (const [u, w, k, turn] of [[-11, 7, 15, -.34], [11, 7, 15, .34], [0, 9, 21, 0]] as const) petal(q, u, 2, h + 7, w, k, turn);
    q.lamp(R + 4, R + 4, 12, 46, WARM, .9);
  });
}

/* ---------- robots trieurs ---------- */
function robot(m: Model, x: number, y: number, c: string, bag: Mat | null): void {
  m.at(x, y, 0, (q) => { q.cyl('z', 0, 0, 3.4, .6, 3, M('#fdfaf4', { tex: (_a, _b, z, _nx, _ny, nz) => nz < .9 && z < 1.8 ? ramp(c, { glow: c }) : undefined })); q.cyl('z', 0, 0, 2.6, 3, 3.6, C.dark); q.ell(2.6, 1.4, 3.6, .7, .7, .7, glint); if (bag) q.at(0, 0, 3.6, (d) => P.suitcase(d, bag)); });
}

const stands = (p: string): StandPlan[] => PLANS.megahub.stands.filter((s) => s.plane === p);

/* ---------- boutiques ---------- */
const ware = ['#ff8fa6', '#ffd257', '#7fe3d8', '#fdfaf4', '#b79bff', '#ff9d6b'].map((c) => ramp(c, { glow: c }));
/** une boutique de la galerie : vitrine éclairée, store et enseigne ronde */
function boutique(m: Model, x: number, z: number, w: number, h: number, c: string, k: number): void {
  const hue = ramp(c), shine = ramp(c, { glow: c });
  m.at(x, 0, z, (q) => {
    q.box(0, 0, 0, w, 8, h, M('#fff4de', { glow: '#ffe6b0', tex: (a, _b, e, nx, ny, nz) => {
      if (nz > .9) return snow; if (nx > .9) return S(ivoryR, -1); if (ny < .9) return undefined;
      if (a < 1 || a > w - 1 || e < 1.2 || e > h - 5) return e > h - 5 && abs(a - w / 2) < 2.4 && abs(e - h + 2.4) < 1.8 ? snow : hue;
      if (a > w - 6 && e < 11) return a > w - 5.4 && a < w - 1.6 && e < 10.4 ? r.dglass : snow; // porte
      const item = floor(a / 3.6), top = 4 + hash(item + k * 7, k) * 5; // mannequins, sacs et chapeaux
      return mod(a, 3.6) < 2.6 && e < top ? ware[floor(hash(item, k * 3) * 6)] : mod(e, 7) < .8 ? gilt : undefined;
    } }));
    q.ext('x', [[7, h - 3.6], [12, h - 6.6], [12, h - 5.4], [7, h - 2.4]], .6, w - .6, M(c, { tex: (a) => mod(a, 4) < 2 ? snow : undefined }));
    q.box(1, 8, 0, w - 1, 8.6, .8, M(c, { r: shine } as object));
  });
}
const ivoryR = ramp('#f1eadd');
/** table nappée, deux fauteuils */
const table = (m: Model, x: number, y: number, k: number, st: number, cloth = C.white) => m.at(x, y, 0, (d) => {
  d.cyl('z', 0, 0, .9, 0, 5, C.dark); d.cyl('z', 0, 0, 4.2, st >= 4 ? 2.4 : 5, 6.2, cloth); d.box(-1.8, -1, 6.2, -.4, .4, 7, C.white); d.box(.8, .4, 6.2, 2.2, 1.6, 7, C.white);
  if (st >= 3) { d.cyl('z', 0, 0, .5, 6.2, 9, C.white); d.ell(0, 0, 9.6, .9, .9, 1.2, C.lampOn); }
  for (const a of [k, k + PI]) d.at(cos(a) * 6.4, sin(a) * 6.4, 0, (e) => e.box(-1.7, -1.7, 0, 1.7, 1.7, 3.6, st >= 3 ? rose : C.wood));
});
/** parasol en corolle */
const corolla = (m: Model, h: number, R: number, c: string, night = c) => { m.cyl('z', 0, 0, .7, 0, h, C.white); m.ell(0, 0, h, R, R, R * .42, M(c, { glow: night, hl: 0, tex: (a, b, z) => z < h ? S(ramp(c, { glow: night }), -1) : abs(mod(atan2(b, a) / PI * 4, 1) - .5) < .08 ? gilt : mod(atan2(b, a) / PI * 4, 2) < 1 ? snow : undefined })); m.ell(0, 0, h + R * .42, 1, 1, 1.4, gild); };

export const megahub: Partial<Record<ElementId, Stage>> = {
  parking: (m, st) => {
    m.at(326, 420, 0, (q) => { // abri de la navette
      if (st === 1) { q.box(2, 2, 0, 3, 3, 14, C.dark); q.box(-1, 1.6, 13, 6, 3.4, 20, { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && x > .4 && x < 4.6 && z > 14.6 && z < 18.4 ? snow : undefined }); q.box(12, 2, 2.2, 26, 5, 3.4, C.wood); for (const x of [13, 24]) q.box(x, 2.4, 0, x + 1, 4.6, 2.2, C.dark); return; }
      const w = st >= 4 ? 56 : 42;
      q.box(1, 0, 0, w - 1, 1, 13, glassWall(10)); q.box(6, 1.6, 2.4, 26, 4, 3.6, C.wood); q.lamp(20, 8, 11, 34, WARM, .8);
      for (const x of [1, w - 2]) q.box(x, 5, 0, x + 1, 6, 13, C.steel);
      q.box(-1, -1, 13, w + 1, 7, 14.8, st >= 4 ? pearl : main); if (st >= 3) q.at(30, 1, 4, (d) => P.board(d, 10, 8));
      if (st >= 4) q.at(0, 6, 14.6, (d) => crest(d, 'x', 0, 4, w / 4, 0, 9));
    });
    m.at(327.6, 427, 0, (q) => { q.box(-1.6, -1.6, 0, 1.6, 1.6, 9, { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 5 && z < 8 && abs(x) < 1 ? r.txt : undefined }); q.box(-2, -2, 9, 2, 2, 10.4, C.white); });
    m.at(409, 422, 0, (q) => { const h = 8 + st * 3; q.box(-1, -1, 0, 1, 1, h, C.dark); q.box(-6, -1.4, h, 6, 1.4, h + 13, A('main', '#efa524', { glow: '#ffb83a', tex: (x, _y, z, _nx, ny) => { const u = floor(x + 3), v = floor(z - h - 2); return ny > .9 && u >= 0 && u < 6 && v >= 0 && v < 9 && (u < 2 || (v > 2 && u < 5 && (v < 5 || v > 6)) || (u > 3 && v > 3 && v < 8)) ? snow : undefined; } })); });
    m.box(413, 334, 0, 502, 419, .3, M('#74809a', { ns: 1, hl: 0, o: 0, tex: (x, y) => x < 414.2 || y < 335.2 || x > 500.8 || y > 417.8 && x < 493 ? snow : (y < 354 || y > 400 || (st < 3 && y > 368 && y < 386)) && mod(x - 414, 13) < 1.1 ? snow : undefined }));
    m.box(492, 419, 0, 503, 437, .3, M('#74809a', { ns: 1, hl: 0, o: 0, tex: (x, y) => x < 493.2 || x > 501.8 ? snow : y > 425 && y < 431 && mod(x - 493, 4) < 2.2 ? snow : undefined })); // entrée, à travers le trottoir
    row(m, 414, 409, 0, 6, 5, [0, .5, .8, .85, .85, .9][st]!); row(m, 414, 344, 0, 6, 2, [0, .3, .75, .8, .85, .9][st]!);
    if (st < 3) {
      row(m, 414, 377, 0, 6, 9, [0, .25, .7][st]!);
      if (st === 2) for (const [x, v] of [[427, 3], [453, 0], [479, 3]] as const) m.at(x, 362, 0, (q) => { q.box(-7, -1.6, 0, 7, 1.6, 1.4, pearl); q.at(0, 0, 1, (d) => P.tree(d, .6, v)); });
    } else { if (st >= 5) silo(m, 474, 362, 17, 3, false); silo(m, 436, 376, 19, st, st >= 5); if (st >= 4) silo(m, 476, st >= 5 ? 392 : 380, st >= 5 ? 15 : 17, st - 2, false); }
    m.lamp(456, 376, 14, 60, WARM, .7);
  },

  checkin: (m, st) => m.at(272, 204, 1, (q) => {
    const desk = (x: number, w: number) => q.at(x, 0, 0, (d) => {
      d.box(0, 0, 0, w, 6, 7, M('#fdfaf4', { tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? gold : ny > .9 && z < 5.8 ? snow : undefined }));
      d.box(-.5, -.5, 7, w + .5, 6.6, 8.2, st >= 4 ? C.white : C.wood); d.box(w - 5.4, 1.5, 8.2, w - 1.4, 2.6, 11.8, C.ink);
      d.box(w, 0, 0, w + 5, 6, 2.4, M('#59667f', { tex: (a, b, _z, _nx, _ny, nz) => nz > .9 && b > 1 && b < 5 ? S(ramp('#414c63'), mod(a, 3) < 1 ? 1 : 0) : undefined }));
      if (st >= 3) { d.box(1, 1, 8.2, 1.8, 1.8, 13, C.steel); d.box(0, .8, 13, w - 1, 2, 17.4, { ...board, tex: (a, _b, z, _nx, ny) => ny > .9 && z > 14.4 && z < 16.4 && mod(a, 2.4) < 1.6 ? r.amber : undefined }); }
    });
    const kiosk = (x: number, y: number) => q.at(x, y, 0, (d) => { d.box(0, 0, 0, 4, 3.4, 10, main); d.box(.5, 3.4, 5, 3.5, 3.8, 9.2, C.screen); d.box(.4, 3.4, 3, 3.6, 5, 3.8, C.white); });
    for (const x of st === 1 ? [8] : st === 2 ? [8, 32] : st < 5 ? [4, 18, 32] : [4, 18, 32, 46]) desk(x, 9);
    if (st >= 2) { kiosk(39, 13); kiosk(45, 13); }
    if (st >= 3) q.box(10, 7, 0, 32, 30, .4, soften);
    if (st >= 4) { kiosk(39, 22); kiosk(45, 22); kiosk(51, 13); rope(q, [[21.6, 13], [21.6, 22]]); }
    if (st >= 5) { // portique doré, coiffé de pétales
      for (const x of [1, 60]) q.box(x, -3.4, 0, x + 1.6, -2, 24, gild);
      q.box(0, -3.6, 20, 62.6, -1.8, 27, { ...bright, tex: (x, _y, z, _nx, ny) => ny > .9 ? (z < 21 || z > 26 ? glint.r : mod(x, 5) < 3 && z > 22.4 && z < 24.8 && abs(x - 31) > 12 ? snow : undefined) : undefined });
      q.at(0, -2, 27, (d) => crest(d, 'x', .6, 5, 12.3, 0, 10)); q.box(22, -1.8, 15, 40, -.8, 30, sign('#fdfaf4', '#a5521d', 'plane', 22, 15, 18, 15));
      kiosk(51, 22); q.at(6, 18, 0, P.plant); q.at(6, 28, 0, P.plant);
    }
    q.lamp(24, 14, 16, 46, WARM, .8);
  }),

  // Le tri se fait sous les yeux des voyageurs, derrière une vitre basse : chaque robot porte sa valise
  robots: (m, st) => m.at(268, 158, 1, (q) => {
    const w = [0, 44, 62, 82, 82, 82][st]!, line = st >= 3 ? cyan : ramp('#5c79ad', { glow: '#6f9be0' });
    q.box(0, 0, 0, w, 38, .5, M('#2b3f66', { glow: '#2a4478', ns: 1, hl: 0, tex: (x, y) => x < 1.2 || y < 1.2 || x > w - 1.2 || y > 36.8 ? gilt : mod(x, 10) < .9 || mod(y, 9) < .9 ? line : (floor(x / 10) + floor(y / 9)) & 1 ? night : undefined }));
    // glissières de destination, au fond
    const bins = ['#ff8fa6', '#ffd257', '#7fe3d8', '#b79bff', '#ff9d6b', '#9be27f'];
    for (let i = 0; i < [0, 2, 3, 5, 5, 6][st]!; i++) q.at(5 + i * 13, 1.6, .5, (d) => { d.box(0, 0, 0, 9, 7, st >= 3 ? 7 : 4.6, M(bins[i]!, { glow: bins[i]!, tex: (x, y, _z, _nx, _ny, nz) => nz > .9 ? (x > 1.4 && x < 7.6 && y > 1.4 && y < 5.6 ? r.ink : undefined) : S(ramp(bins[i]!, { glow: bins[i]! }), -1) })); if (st >= 4) d.box(2.4, .4, 7, 6.6, 1.4, 12, { ...board, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 8 && z < 11 && x > 3 && x < 6 ? ware[i] : undefined }); });
    const spots: [number, number, number][] = [[14, 26, 0], [32, 17, 1], [52, 27, 2], [24, 31, 3], [70, 18, 4], [45, 15, 5], [62, 32, 0], [75, 29, 1], [8, 17, 2], [38, 27, 3], [57, 19, 4], [17, 14, 5]], bags = [C.coral, C.blue, C.yellow, C.teal, C.woodD, C.plum];
    spots.slice(0, [0, 2, 4, 7, 10, 12][st]!).forEach(([x, y, k], i) => robot(q, x, y, ['#7fe6f4', '#ffd257', '#ff8fa6'][i % 3]!, i % 4 === 3 ? null : bags[k]!));
    // la vitre basse, et le tapis qui vient des comptoirs
    if (st >= 2) { const glass = M('#cdeef2', { ns: 1, glow: '#8fd8ee', tex: (x, y, z, nx) => z > 5.6 ? gilt : mod(nx > .9 ? y : x, 11) < 1 || z < 1 ? snow : mod((nx > .9 ? y : x) + z, 17) < 3 ? r.glassL : undefined }); q.box(0, 38, 0, w, 39, 6.4, glass); q.box(w, 0, 0, w + 1, 39, 6.4, glass); }
    q.at(w > 50 ? 40 : 28, 31, .5, (d) => belts(d, 9, 7, 3));
    if (st >= 4) { // convoyeur suspendu
      for (const x of [3, 41, 79]) q.box(x, 10, 0, x + 1, 11, 17, C.steel);
      q.box(0, 9, 17, w, 12, 18.4, M('#fdfaf4', { tex: (x, _y, _z, _nx, ny, nz) => nz > .9 ? (mod(x, 4) < 1 ? r.steel : undefined) : ny > .9 ? gold : undefined }));
      for (let i = 0; i < 5; i++) q.at(9 + i * 16, 10.5, 11, (d) => { d.box(-.4, -.4, 5, .4, .4, 6, C.dark); P.suitcase(d, bags[(i + 2) % 6]!); });
    }
    if (st >= 5) { // deux bras dorés et l'enseigne : une tête de robot
      for (const x of [28, 68]) q.at(x, 23, .5, (d) => { d.cyl('z', 0, 0, 3, 0, 3, C.ink); d.cyl('z', 0, 0, 1.8, 3, 11, gild); d.ext('y', [[-1, 10], [1.6, 10], [-6, 19], [-8.4, 18]], -1.2, 1.2, gild); d.box(-9.6, -1.4, 11, -6, 1.4, 17.6, C.dark); d.ell(0, 0, 11, 2.4, 2.4, 2.4, rose); });
      q.box(33, 9.4, 18.4, 49, 10.8, 33, M('#fdfaf4', { glow: '#fff0d0', tex: (x, _y, z, _nx, ny) => { if (ny < .9) return gold; const a = abs(x - 41), b = z - 25.6; return a > 6.8 || abs(b) > 6.4 ? gold : abs(b - 1) < 1.6 && a > 1.8 && a < 4.6 ? ramp('#2b3f66', { glow: '#4fe0ff' }) : abs(b + 3.2) < .7 && a < 3.4 ? r.ink : undefined; } })); q.box(40.6, 10, 33, 41.4, 10.8, 37, C.steel); q.ell(41, 10.4, 38, 1.4, 1.4, 1.4, C.red);
    }
    q.lamp(w / 2, 20, 10, 34 + st * 3, [130, 215, 255], .8);
  }),

  // On y marche vers le fond : tapis de contrôle à gauche, portique à droite
  security: (m, st) => {
    const lane = (x: number) => {
      m.at(x, 122, 1, P.scanner); m.at(x + 8, 131, 1, P.arch);
      if (st >= 3) { m.at(x + 6.5, 131, 20, (d) => d.box(0, 0, 0, 15, 4, 5, M('#4cc26a', { glow: '#7dffa0', tex: (a, _b, z, _nx, ny) => ny > .9 && z > 1.6 && z < 3.4 && mod(a, 3) < 2 ? snow : undefined }))); m.box(x + 8, 136, 1, x + 20, 152, 1.4, soften); }
    };
    if (st === 1) { m.at(272, 131, 1, P.arch); m.at(263, 126, 1, (d) => { d.box(0, 0, 0, 6, 14, 6, C.wood); d.at(3, 4, 6, (b) => P.suitcase(b, C.coral)); }); } else lane(264);
    if (st >= 4) lane(289);
    if (st >= 5) {
      lane(314); for (const x of [264, 289, 314]) m.at(x + 14, 133, 25, (d) => crest(d, 'x', -9, 1, 18, 0, 10));
      m.box(258, 120, 1, 264, 121, 11, glassWall(6)); m.at(350, 128, 1, P.plant); m.at(340, 142, 1, (d) => { d.box(0, 0, 0, 8, 5, 7, main); d.box(-.5, -.5, 7, 8.5, 5.5, 8, C.white); d.box(2, 1, 8, 6.4, 2, 12, C.screen); });
    }
    m.lamp(290, 140, 16, 42, [215, 235, 255], .7);
  },

  // Deux voies sur l'eau, un quai central, et des arches qui se multiplient
  train: (m, st) => {
    const { y, gap, x0, x1 } = RING.rail, long = st >= 5;
    for (const s of [-1, 1]) {
      const axis = y + s * gap;
      m.box(x0 - 4, axis - 5, .6, x1 + 4, axis + 5, 1, M('#8794ab', { ns: 1, hl: 0, tex: (x, b, _z, _nx, _ny, nz) => nz < .9 ? snow : abs(abs(b - axis) - 3.4) < .7 ? C.steel.r : abs(b - axis) < .8 ? (st >= 3 ? cyan : r.yellow) : mod(x, 5) < 1.2 ? S(ramp('#8794ab'), -1) : abs(b - axis) > 4.4 ? snow : undefined }));
      for (const x of [x0 - 5, x1 + 4]) m.box(x, axis - 4, 1, x + 1.6, axis + 4, 5, M('#fdfaf4', { tex: (_x, b) => mod(b, 4) < 2 ? r.coral : undefined }));
    }
    m.box(334, y - 15, 1, 336, y - 8, 13, st >= 2 ? main : C.steel); // totem du quai
    m.box(332, y - 15.6, 13, 338, y - 7.4, 21, { ...board, tex: (_x, b, z, nx) => nx > .9 && z > 14.4 && z < 19.6 && mod(b, 3) < 2 ? r.amber : undefined });
    if (st >= 2) { for (const s of [-1, 1]) m.box(262, y + s * 10.6 - .3, 1, 324, y + s * 10.6 + .3, 1.6, neon('#ffd257')); m.at(350, 98, 1, (q) => { q.box(-1, 0, 0, 1, 7, 7, main); }); m.at(330, 121, 1, (q) => q.box(0, 0, 0, 5, 2, 8, { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 4 && z < 6.6 && x > 1 && x < 4 ? go : undefined })); }
    /** arche fine au-dessus des deux voies */
    const arch = (x: number, mt: Mat) => { const n = 18, R = 26.4, H = 27, p = (i: number, k: number): [number, number, number] => [x, y + R * k * cos(PI * i / n), 1 + H * k * sin(PI * i / n)]; m.id++; m.at(0, 0, 0, () => { for (let i = 0; i < n; i++) m.slab([p(i, 1), p(i + 1, 1), p(i + 1, 1.06), p(i, 1.06)], [1.6, 0, 0], mt); }); };
    const rib = M('#fdfaf4', { glow: '#ffe2ac', ns: 1, tex: (_x, _y, _z, nx) => nx < .5 ? gilt : undefined });
    for (const x of st < 3 ? [] : st === 3 ? [262, 322] : st === 4 ? [170, 214, 262, 292, 322] : [170, 192, 214, 240, 262, 282, 302, 322]) arch(x, rib);
    if (st >= 3) for (const x of [262, 322]) m.at(x, y, 28, (q) => { q.cyl('z', 0, 0, 1.6, 0, 2, gild); q.ell(0, 0, 4, 2.2, 2.2, 3.4, M('#ffdfae', { glow: '#ffe2ac', u: 1, ns: 1 })); });
    if (st >= 4) { m.at(292, y, 22, (q) => q.box(-1, -9, 0, 1, 9, 7, { ...board, tex: (_x, b, z, nx) => nx > .9 && z > 1.2 && z < 5.8 ? (mod(z, 2.4) < 1.2 && hash(floor(b), floor(z / 2.4)) > .3 ? r.amber : undefined) : undefined })); for (const s of [-1, 1]) m.box(x0, y + s * 10.6 - .3, 1, 216, y + s * 10.6 + .3, 1.6, neon('#ffd257')); }
    if (long) { // lotus lumineux posés sur le canal
      for (const [x, b, s] of [[222, y, 1.4], [246, y - 4, 1.1], [236, y + 6, .9]] as const) m.at(x, b, 1, (q) => { lotus(q, s); q.lamp(0, 0, 3, 18, [255, 170, 190], .8); });
      m.at(344, 78, 1, (q) => { q.cyl('z', 0, 0, 2, 0, 1.4, gild); q.cyl('z', 0, 0, .9, 1, 22, C.white); q.ell(0, 0, 25, 3, 3, 4.6, M('#ffdfae', { glow: '#ffe2ac', u: 1, ns: 1 })); });
    }
    m.lamp(294, y, 14, 44, [255, 226, 176], .75); m.lamp(194, y, 12, 34, [255, 226, 176], .55); if (st >= 3) m.lamp(236, y, 4, 30, AQUA, .8);
  },

  // Rangée de guérites de face : départs à droite, arrivées à gauche
  customs: (m, st) => m.at(0, 0, 1, (q) => {
    const booth = (u: number, w = 16) => {
      face(q, u - w / 2, u + w / 2, 105.8, 107.6, 0, 7, { ...pearl, tex: front((a, z) => z < 5 ? (abs(a - u) < 2.6 && z > 1 ? snow : gold) : undefined) });
      face(q, u - w / 2 - .6, u + w / 2 + .6, 105.4, 108, 7, 8, st >= 4 ? gild : C.white);
      for (const a of [u - w / 2, u + w / 2 - 1.4]) face(q, a, a + 1.4, 101.6, 107, 0, 15, pearl);
      face(q, u - w / 2, u + w / 2, 101, 101.6, 0, 15, { ...pearl, tex: front((_a, z) => z > 6 && z < 13 ? r.glass : undefined) });
      face(q, u - w / 2 - 1.4, u + w / 2 + 1.4, 100.8, 107.8, 15, 17, { ...main, tex: front((_a, z) => z < 15.8 ? snow : undefined, () => gold) });
      if (st >= 3) petal(q, u, 106, 16, 7, 12);
    };
    const lit = (u: number, on: boolean) => face(q, u - 5, u + 5, 104.4, 105.4, 15.4, 20.4, M(on ? '#4cc26a' : '#5a6b8c', { glow: on ? '#7dffa0' : '#6f86c8', tex: front((a, z) => { const k = a - u; return z > 16 && z < 19.6 && (abs(k) < 1 || abs(abs(k) - (19.6 - z)) < .9) ? snow : undefined; }) }));
    const screen = (a: number, b: number) => face(q, a, b, 104.6, 105.4, 0, 10, A('tint', '#ffe4bd', { ns: 1, glow: '#ffb35a', tex: front((u, z) => z < 1.4 || z > 9 || mod(u, 10) < 1 ? snow : mod(u + z, 23) < 4 ? paneL : undefined) }));
    booth(0);
    if (st === 1) for (const s of [-1, 1]) { for (const u of [20, 34, 48, 62, 76, 90]) face(q, s * u - .8, s * u + .8, 104.6, 105.4, 0, 7, gild); face(q, min(s * 20, s * 90), max(s * 20, s * 90), 104.9, 105.1, 5, 6, C.coral); }
    if (st >= 2) { booth(26); booth(-26); for (const s of [-1, 1]) screen(min(s * (st >= 4 ? 62 : 36), s * 92), max(s * (st >= 4 ? 62 : 36), s * 92)); }
    if (st >= 3) { lit(13, true); lit(-13, true); for (const s of [-1, 1]) face(q, s * 13 - 4.4, s * 13 + 4.4, 98, 116, 0, .4, soften); }
    if (st >= 4) for (const s of [-1, 1]) { // sas automatiques
      for (const u of [38, 46, 54]) face(q, s * u - 1.4, s * u + 1.4, 102, 108, 0, 8, { ...pearl, tex: front((_a, z) => z > 5 && z < 6.6 ? go : undefined) });
      for (const u of [42, 50]) face(q, s * u - 2.6, s * u + 2.6, 104.8, 105.3, 1, 7, M('#a9def4', { glow: '#7dffa0', ns: 1 }));
      face(q, s * 46 - 10, s * 46 + 10, 104.6, 105.8, 13, 18, { ...main, tex: front((u, z) => z > 14.4 && z < 16.6 && mod(u, 4) < 2.6 && abs(u - s * 46) < 8 ? snow : undefined) });
      for (const u of [37, 55]) face(q, s * u - .6, s * u + .6, 104.8, 105.3, 8, 13, C.steel);
    }
    if (st >= 5) { // mappemonde de lumière au-dessus de la guérite centrale
      face(q, -16, 16, 102, 103, 18, 31, A('deep', '#a5521d', { glow: '#7a3a18', tex: front((u, z) => z < 19 || z > 30 || abs(u) > 15 ? gilt : dots(['..###...##.######...', '.####..#############', '..##...###.######.#.', '..#....####..##..#..', '...##...##....#.....', '...##...##.......##.', '...#.....#.......##.'], -10, 28.6, ramp('#ffe3a0', { glow: '#ffeab0' }))(u, z)) }));
      for (const s of [-1, 1]) for (const u of [64, 88]) { face(q, s * u - 3, s * u + 3, 107, 110, 0, 3, gild); q.at(...at(s * u, 108.6), 3, (d) => { d.ell(0, 0, 2.6, 2.4, 2.4, 3.4, C.leaf); d.ell(0, 0, 5.4, 1.7, 1.7, 2, C.pink); }); }
    }
    q.lamp(...at(0, 112), 16, 48, WARM, .5);
  }),

  // Le salon sous la couronne : embarquement au centre, sièges de part et d'autre
  gate: (m, st) => m.at(0, 0, 1, (q) => {
    const c = st >= 3 ? rose : C.steel;
    for (const s of [-1, 1]) { for (let i = 0; i < (st >= 2 ? 6 : 3); i++) seatRow(q, s * (36 + i * 10), 60, c); if (st >= 3) for (let i = 0; i < 5; i++) seatRow(q, s * (31 + i * 10), 69, main); }
    const podium = (u: number) => { face(q, u - 5, u + 5, 64.6, 67.4, 0, 7, { ...pearl, tex: front((_a, z) => z < 5 ? gold : undefined) }); face(q, u - 5.6, u + 5.6, 64.2, 67.8, 7, 8, C.white); face(q, u - 2, u + 2, 65.4, 66, 8, 11.6, C.ink); };
    podium(-14); if (st >= 2) podium(14);
    if (st === 1) { face(q, -1, 1, 60, 60.8, 0, 15, C.dark); face(q, -8, 8, 60, 61, 15, 26, M('#ffc93a', { glow: '#ffd76a', tex: front(dots(['.##...#', '#..#.##', '####..#', '#..#..#', '#..#.###'], -4, 23, r.ink)) })); }
    if (st >= 2) for (const s of st >= 4 ? [-1, 1] : [1]) flights(q, s * (st >= 4 ? 62 : 60), 54, st >= 4 ? 40 : 24, st >= 4 ? 13 : 10, 10);
    if (st >= 3) face(q, -9, 9, 58, 84, 0, .4, soften);
    if (st >= 4) for (const s of [-1, 1]) { face(q, s * 61 - 31, s * 61 + 31, 56, 72.6, 0, .4, mat('soft', '#ffe7bd')); }
    if (st >= 5) { // tourniquets lumineux, et un lustre-lotus suspendu
      for (const u of [-6, 6]) face(q, u - 1, u + 1, 63.6, 66.4, 0, 8, { ...pearl, tex: front((_a, z) => z > 5.4 ? go : undefined) });
      q.at(...at(0, 58), 34, (d) => { lotus(d, 2.6, '#ff8fae', '#ff7fa6'); for (let i = 0; i < 10; i++) { const a = i * PI / 5; d.box(cos(a) * 8 - .2, sin(a) * 8 - .2, -6 - (i % 3) * 2, cos(a) * 8 + .2, sin(a) * 8 + .2, 0, glint); d.ell(cos(a) * 8, sin(a) * 8, -7 - (i % 3) * 2, 1, 1, 1.2, glint); } d.box(-.3, -.3, 8, .3, .3, 40, gild); d.lamp(4, 4, -4, 44, [255, 214, 150], .8); });
    }
    for (const s of [-1, 1]) q.lamp(...at(s * 62, 66), 16, 38, WARM, .5);
  }),

  baggage: (m, st) => m.at(-172, 358, 0, (q) => {
    const w = [0, 44, 68, 100, 100, 100][st]!, bags = [C.coral, C.blue, C.yellow, C.plum, C.teal, C.woodD], top = 17;
    /** magasin automatique : un mur de casiers, chaque valise à sa place */
    const shelves = (x: number, y: number, wide: number, h: number) => q.box(x, y, 0, x + wide, y + 8, h, M('#fdfaf4', { glow: '#ffe2ac', tex: (a, b, z, nx, ny, nz) => { if (nz > .9) return gold; const u = nx > .9 ? b : a - x, k = mod(z, 7), j = mod(u, 6.4), e = hash(floor(u / 6.4) + 11, floor(z / 7) + (ny > .9 ? 0 : 9)); return k < 1 || j < .9 ? undefined : e < .16 ? night : j > 1.5 && j < 5.8 && k < 5.4 ? (k > 3 && k < 3.8 ? snow : PAINT[floor(e * 8)]) : night; } }));
    q.at(4, 32, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < floor((w - 12) / 9); i++) d.at(5 + i * 9, 4.4, 5, (b) => P.suitcase(b, bags[i % 6]!)); });
    if (st < 4) { for (const x of [0, w - 1.6]) for (const y of st < 3 ? [0, 16] : [0]) q.box(x, y, 0, x + 1.6, y + 1.6, top, C.steel); q.box(0, 0, 0, w, 1.4, top, st >= 3 ? glassWall(10) : M('#ece4d6', { tex: (x) => mod(x, 6) < 1 ? C.steel.r : undefined })); }
    if (st < 3) q.box(-1, -1, top, w + 1, 18, top + 1.8, M('#c4ccd8', { tex: (x) => mod(x, 5) < 1 ? S(C.steel.r, -1) : undefined }));
    if (st >= 3) q.at(4, 15, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < 9; i++) d.at(8 + i * 10, 4.4, 5, (b) => P.suitcase(b, bags[(i + 3) % 6]!)); });
    if (st === 3) { q.box(-1, -1, top, w + 1, 12, top + 1.8, main); q.at(0, 11, top + 1.8, (d) => crest(d, 'x', 0, 5, 20, 0, 13)); }
    if (st >= 4) { shelves(0, 0, st >= 5 ? 100 : 62, st >= 5 ? 42 : 28); for (const x of [30, 72]) q.at(x, 29.4, 0, (d) => d.box(0, 0, 0, 11, 14, 15, M('#fdfaf4', { tex: (_a, b, z, nx, ny) => nx > .9 && z > 5 && z < 11 && b > 2 && b < 12 ? r.dglass : ny > .9 && z > 9 && z < 12 && _a > 2 && _a < 9 ? go : z < 2 ? gold : undefined }))); }
    if (st >= 5) { // portique de rangement, enseigne et corniche en pétales
      q.at(0, 6, 42, (d) => crest(d, 'x', 0, 5, 20, 0, 12)); q.box(64, 9, 0, 66, 11, 40, gild); q.box(61, 9, 20, 69, 13, 27, { ...main, tex: (_x, _y, z, _nx, ny) => ny > .9 && z > 21.4 && z < 25.6 ? r.dglass : undefined }); q.box(2, 10, 38.6, 98, 11, 40, gild);
      q.box(20, 8, 14, 38, 9.4, 32, sign('#efa524', '#fdfaf4', 'bag', 20, 14, 18, 18, 'main')); q.box(-1, 45, 0, w + 1, 46, 2.4, gild);
    }
    q.lamp(w * .3, 28, 12, 42, [255, 224, 170], .85); if (w > 60) q.lamp(w * .8, 28, 12, 42, [255, 224, 170], .85);
  }),

  carousel: (m, st) => {
    m.at(66, 236, 1, (q) => {
      if (st === 1) { belts(q, 36, 22); q.box(8, 7.5, 4, 28, 14.5, 8, C.steel); } else P.carousel(q, 36, 22);
      if (st >= 5) for (const [x, y, a, b] of [[-1, -1, 37, 0], [-1, 22, 37, 23], [36, 0, 37, 22]] as const) q.box(x, y, 0, a, b, 5.2, gild);
    });
    if (st >= 3) m.at(66, 272, 1, (q) => { P.carousel(q, 36, 20); [C.coral, C.blue, C.yellow, C.plum].forEach((c, i) => q.at(6 + i * 8, 17, 4, (b) => P.suitcase(b, c))); if (st >= 5) for (const [x, y, a, b] of [[-1, 20, 37, 21], [36, 0, 37, 20]] as const) q.box(x, y, 0, a, b, 5.2, gild); });
    else m.at(68, 276, 1, (q) => { for (let i = 0; i < 1 + st; i++) q.at(i * 11, 0, 0, (d) => trolley(d, main)); });
    if (st >= 4) {
      turned(m, 60, 242, 1, (d) => { for (const x of [2, 31]) d.box(x, 0, 0, x + 1, 1, 13, C.steel); d.at(0, 0, 13, (e) => P.board(e, 34, 12)); });
      m.at(72, 298, 1, (q) => { for (let i = 0; i < 5; i++) q.at(i * 5, 0, 0, (d) => trolley(d, main)); }); m.at(100, 266, 1, P.plant); m.at(64, 265, 1, P.plant);
    }
    if (st >= 5) {
      m.box(62, 259, 1, 114, 271, 1.4, soften); m.box(103, 237, 1, 114, 259, 1.4, soften);
      for (const y of [247, 282]) m.at(84, y, 24, (q) => { q.cyl('z', 0, 0, .3, 3, 20, gild); lotus(q, 1.5); });
    }
    m.lamp(84, 247, 18, 44, WARM, .85); if (st >= 3) m.lamp(84, 282, 18, 40, WARM, .85);
  },

  vending: (m, st) => m.at(186, 300, 1, (q) => vending(q, st)),
  press: (m, st) => m.at(146, 300, 1, (q) => pressShop(q, st, V)),
  coffee: (m, st) => m.at(121, 4, 1, (q) => coffeeShop(q, st, V)),
  cafe: (m, st) => turned(m, 4, 175, 1, (q) => cafeShop(q, st, V)),
  souvenirs: (m, st) => turned(m, 4, 213, 1, (q) => souvenirsShop(q, st, V)),

  // Rotonde de verre : on en fait le tour
  dutyfree: (m, st) => m.at(270, 40, 1, (q) => {
    const R = [0, 9, 11.4, 13, 13.6, 13.6][st]!, h = [0, 8, 12, 17, 17, 19][st]!;
    q.cyl('z', 0, 0, R, 0, h, M('#fff2d8', { glow: '#ffe6b4', tex: (x, y, z, _nx, _ny, nz) => { if (nz > .9) return hypot(x, y) > R - 1.4 ? gilt : undefined; const u = atan2(y, x) * R, k = mod(z - 1.6, 5.2), j = floor(u / 2.8), tall = 1.8 + hash(j + 5, floor(z / 5.2)) * 2.2; return z < 1.6 ? gold : k < .9 ? gilt : mod(u, 2.8) < 2 && k < .9 + tall ? ware[floor(hash(j, floor(z / 5.2) * 5 + 2) * 6)] : undefined; } }));
    if (st >= 2) { q.cyl('z', 0, 0, R + 1, h, h + 1.4, main); q.lamp(-14, 8, 8, 26, WARM, .8); }
    const flask = (d: Model, c: string, s: number) => { d.box(-3.4 * s, -2.2 * s, 0, 3.4 * s, 2.2 * s, 8 * s, M(c, { glow: c, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 2.4 * s && z < 5.4 * s && abs(x) < 2 * s ? snow : z > 6.8 * s ? S(ramp(c, { glow: c }), 1) : undefined })); d.box(-1.2 * s, -1.2 * s, 8 * s, 1.2 * s, 1.2 * s, 9.6 * s, C.white); d.box(-1.8 * s, -1.8 * s, 9.6 * s, 1.8 * s, 1.8 * s, 12.4 * s, gild); };
    if (st === 1) q.at(0, 0, h, (d) => flask(d, '#ff8fa6', .7)); if (st === 2) q.at(0, 0, h + 1.4, (d) => flask(d, '#ff8fa6', 1));
    if (st >= 3) { q.cyl('z', 0, 0, 7, h + 1.4, h + 6, M('#fff2d8', { glow: '#ffe6b4', tex: (x, y, z, _nx, _ny, nz) => nz < .9 && mod(atan2(y, x) * 7, 4) < 2.4 && z < h + 5 ? ware[floor(mod(atan2(y, x) * 7 / 4, 6))] : undefined })); q.at(0, 0, h + 6, (d) => flask(d, '#ff8fa6', st >= 5 ? 1.5 : 1.2)); }
    if (st >= 4) for (let i = 0; i < 6; i++) { const a = PI / 6 + i * PI / 3; q.at(cos(a) * (R - 1.6), sin(a) * (R - 1.6), h + 1.4, (d) => flask(d, ['#b79bff', '#7fe3d8', '#ffd257'][i % 3]!, .55)); }
    if (st >= 5) { for (const [u, w, k, t] of [[-15, 6, 16, -.5], [15, 6, 16, .5], [-9, 7, 21, -.22], [9, 7, 21, .22]] as const) petal(q, u, -5, h + 1, w, k, t); q.lamp(6, 6, h + 14, 34, [255, 190, 200], .9); }
    q.lamp(10, 10, 12, 30 + st * 3, WARM, .8);
  }),

  // La grande galerie : des boutiques sur deux niveaux, sous une verrière
  mall: (m, st) => m.at(159, 3, 1, (q) => {
    const hues = ['#e8617f', '#3f9fc4', '#efa524', '#6aa86b', '#a06bc4'], w = 16.6;
    for (let i = 0; i < [0, 2, 4, 5, 5, 5][st]!; i++) boutique(q, (st === 1 ? 25 : st === 2 ? 8.4 : 0) + i * w, 0, w - .4, st >= 3 ? 16 : 18, hues[i]!, i);
    if (st >= 3) { // coursive à l'étage, escalier mécanique
      q.box(-.6, 0, 16, 83.6, 13, 17.6, M('#fdfaf4', { tex: (x, y, _z, _nx, ny, nz) => ny > .9 ? gold : nz > .9 ? ((floor(x / 5) + floor(y / 5)) & 1 ? softL : undefined) : undefined }));
      q.box(-.6, 12.2, 17.6, 83.6, 13, 21, M('#cdeef2', { ns: 1, glow: '#ffe2a6', tex: (x, _y, z) => z > 20 ? gilt : mod(x, 9) < .9 ? snow : undefined }));
      for (const x of [.6, 41, 81.4]) q.box(x, 11.4, 0, x + 1.2, 12.6, 16, gild);
      q.ext('y', [[61, 0], [81, 0], [81, 1.4], [66, 16.4], [61, 16.4]], 14, 19, M('#8a94a8', { tex: (x, y, _z, _nx, ny, nz) => ny > .9 ? snow : nz > .3 ? (mod(x, 2) < .8 ? r.ink : y < 14.8 || y > 18.2 ? gilt : undefined) : undefined }));
    }
    if (st >= 4) { for (let i = 0; i < 5; i++) boutique(q, i * w, 17.6, w - .4, 15, hues[(i + 2) % 5]!, i + 7); q.box(-.6, 0, 32.6, 83.6, 9, 34, pearl); for (const x of [10, 27, 56]) q.at(x, 20, 0, (d) => { d.box(-5, -2, 0, 5, 2, 2.4, pearl); d.box(-4.4, -1.4, 2.4, 4.4, 1.4, 5, M('#4fae5e', { hl: 0, tex: (a, b) => hash(floor(a + x), floor(b)) > .6 ? dawn2 : undefined })); }); }
    if (st >= 5) { // la verrière : des nervures dorées, du verre au fond, et des lotus suspendus
      const n = 10, R = 22, p = (i: number, k: number): [number, number] => [R * k * cos(PI * i / n / 2) - 4, 34 + R * k * .86 * sin(PI * i / n / 2)];
      for (let i = 4; i < n; i++) q.at(0, 0, 0, (d) => d.ext('x', [p(i, 1), p(i + 1, 1), p(i + 1, 1.05), p(i, 1.05)], -1, 84, M('#ffe4bd', { glow: '#ffb35a', u: 1, ns: 1, tex: (x) => mod(x + 1, 17) < 1.4 ? gilt : mod(x + 1, 17) > 8 && mod(x + 1, 17) < 9 ? snow : i > 7 ? (mod(x + i * 3, 23) < 6 ? paneL : pane) : mod(x + i * 3, 23) < 6 ? S(dawn1, 1) : dawn1 })));
      for (const x of [-1, 24.4, 49.8, 82.6]) q.at(0, 0, 0, (d) => { for (let i = 0; i < n; i++) d.ext('x', [p(i, 1), p(i + 1, 1), p(i + 1, 1.12), p(i, 1.12)], x, x + 1.6, gild); });
      for (const x of [16, 41, 66]) q.at(x, 9, 38, (d) => { d.cyl('z', 0, 0, .3, 3, 14, gild); lotus(d, 1.3); });
      q.box(33, 17.4, 21, 50, 18.8, 38, M('#fdfaf4', { glow: '#fff0d0', tex: (x, _y, z, _nx, ny) => { if (ny < .9) return gold; const a = x - 41.5, b = z - 29.5, d = hypot(a, b); return d > 8.4 ? gold : d > 7 ? gilt : (abs(a) < .8 && b > -1 && b < 5) || (abs(b) < .8 && a > -1 && a < 4) ? r.ink : d > 5.4 && mod(atan2(b, a) / PI * 6 + .1, 1) < .2 ? deep : undefined; } })); for (const x of [36, 46.4]) q.box(x, 13, 28, x + .8, 18, 29, gild); // l'horloge
    }
    q.lamp(20, 20, 14, 38, WARM, .75); q.lamp(62, 20, 14, 38, WARM, .75); if (st >= 4) q.lamp(41, 16, 28, 44, WARM, .7);
  }),

  // Le grand restaurant : un aquarium géant pour décor
  gourmet: (m, st) => turned(m, 3, 121, 1, (q) => {
    const wide = [0, 0, 26, 46, 46, 50][st]!, high = [0, 0, 17, 22, 26, 27][st]!, x0 = (50 - wide) / 2, linen = st >= 4 ? M('#fffaf0') : C.white;
    if (st === 1) q.box(12, 1, 0, 38, 2.4, 16, M('#a5521d', { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 2 && z < 14 ? (mod(z, 4) < .8 ? gilt : mod(x, 2.4) > .7 ? ware[floor(x / 2.4 + floor(z / 4) * 2) % 6] : undefined) : gilt }));
    else q.box(x0, 0, 0, x0 + wide, 4, high, M('#2f9fd0', { glow: '#37b6f0', tex: (x, _y, z, nx, ny, nz) => {
      if (nz > .9) return gold; const u = ny > .9 ? x - x0 : 2, k = z / high; if (u < 1.4 || u > wide - 1.4 || z < 2.4 || z > high - 1.6 || nx > .9) return gilt;
      const cell = floor(u / 7), row = floor(z / 5.4), h = hash(cell + 3, row * 7), fx = mod(u, 7) - 1.4 - h * 2.6, fz = mod(z, 5.4) - 2.6; // poissons
      if (h > .42 && row > 0 && abs(fz) < 1.5 - abs(fx - 1.5) * .6 && fx > -.6 && fx < 3.6) return ware[floor(h * 17) % 6];
      if (z < 2.4 + 2.4 * hash(floor(u / 2), 5) + 1) return hash(floor(u / 2), 8) > .5 ? dawn2 : ramp('#f7e6bd', { glow: '#f7d8a0' });
      return abs(mod(u, 13) - 4) < .7 && z < high * .6 + 3 * sin(z) ? ramp('#3fae6a', { glow: '#46c07a' }) : k > .84 || mod(u + z, 19) < 2 ? WATER.light : hash(floor(u), floor(z)) > .97 ? WATER.foam : undefined;
    } }));
    if (st >= 2) q.lamp(25, 10, 12, 30, AQUA, .8);
    const y = 13;
    table(q, 10, y + 2, .3, st, linen); table(q, 40, y + 2, .3, st, linen); if (st >= 2) table(q, 25, y - 1, .3, st, linen);
    if (st >= 3) q.box(-1, 5, 0, 51, 30, .4, soften);
    if (st >= 4) { for (const x of [10, 25, 40]) q.at(x, 14, 24, (d) => { d.cyl('z', 0, 0, 4.4, 0, 1.2, M('#f3bf4b', { glow: '#ffcf6e', tex: (a, b) => mod(atan2(b, a) * 3, 1) < .5 ? glint.r : undefined })); d.ell(0, 0, -.6, 2, 2, 2, glint); d.cyl('z', 0, 0, .3, 1.2, 8, gild); }); q.at(2, 24, 0, P.plant); q.at(48, 24, 0, P.plant); }
    if (st >= 5) { // trois étoiles, et la cloche d'or
      q.box(10, 1, 27, 40, 3, 39, A('deep', '#a5521d', { glow: '#8a4218', tex: (x, _y, z, _nx, ny) => { if (ny < .9) return gold; if (x < 11 || x > 39 || z < 28 || z > 38) return gilt; const a = abs(mod(x - 11, 9.4) - 4.7), b = z - 33; return a + abs(b) * .5 < 1.7 || (abs(b - .6) < .9 && a < 3.6) || (b < 0 && b > -3 && abs(a - 1.8 + b * .2) < .8) ? ramp('#ffe27a', { glow: '#fff0a0' }) : undefined; } }));
      for (const x of [16, 34]) q.at(x, 25, 0, (d) => { d.cyl('z', 0, 0, .8, 0, 6, gild); d.cyl('z', 0, 0, 3.4, 6, 7, C.white); d.ell(0, 0, 7, 2.9, 2.9, 3.4, gild); d.ell(0, 0, 10.8, .8, .8, .8, C.white); });
    }
    q.lamp(25, 18, 15, 30 + st * 3, WARM, .7);
  }),

  // Terrasse au bord du lac, adossée à la cloison
  restaurant: (m, st) => m.at(60, 150, 1, (q) => {
    if (st >= 3) q.box(0, 0, 0, 42, 64, .6, M('#e0a468', { ns: 1, hl: 0, tex: (x, y) => x > 40.6 || y > 62.8 || y < 1.2 ? gilt : mod(x, 5) < .8 ? S(C.wood.r, -1) : undefined }));
    q.at(3, 24, 0, (d) => { d.box(0, 0, 0, 5, 20, 7.4, st >= 3 ? { ...main, tex: (_x, y, z, nx) => nx > .9 && z > 5.6 ? snow : nx > .9 && mod(y, 5) < .8 ? S(gold, -1) : undefined } : M('#e0a468', { tex: (_x, y, z, nx) => nx > .9 && mod(y, 4) < 1 && z < 6 ? S(C.wood.r, -1) : undefined })); d.box(-.4, -.6, 7.4, 5.6, 20.6, 8.6, C.white); d.box(1, 2, 8.6, 4, 6, 12, C.steel); d.at(3, 14, 8.6, (e) => { e.cyl('z', 0, 0, 2, 0, .8, C.white); e.ell(0, 0, 1, 1.6, 1.6, 1.6, gild); }); });
    const seats: [number, number, number][] = [[27, 14, .4], [27, 50, 1.2], [16, 58, .2], [18, 8, 1.4], [31, 32, .1], [19, 34, 1.5]];
    seats.slice(0, [0, 2, 4, 5, 6, 6][st]!).forEach(([x, y, k], i) => { table(q, x, y, k, st); if (st >= 2 && i < 4) q.at(x + 1, y + 1, st >= 3 ? .6 : 0, (d) => corolla(d, 14, 7, i & 1 ? '#ffd257' : '#ff8fa6', i & 1 ? '#ffcf60' : '#ff8fa0')); });
    if (st >= 3) q.box(1, 26, 11, 2.4, 42, 27, M('#e8617f', { glow: '#ff7d98', tex: (_x, y, z, nx) => nx > .9 ? (y < 27 || y > 41 || z < 12 || z > 26 ? gilt : dots(['##..#.#.#', '##..#.#.#', '##..#.#.#', '##...###.', '.#....#..', '.#....#..', '.#....#..', '.#....#..'], -38.4, 23, snow)(-y, z)) : undefined }));
    if (st >= 4) { for (const [x, y] of [[40, 2], [40, 62]] as const) q.at(x, y, 0, (d) => { d.cyl('z', 0, 0, .8, 0, 20, gild); d.ell(0, 0, 22, 2, 2, 3, glint); }); for (let i = 1; i < 10; i++) q.ell(40, 2 + i * 6, 20 - 4.4 * sin(PI * i / 10), 1, 1, 1.1, glint); q.at(5, 4, 0, P.plant); q.at(5, 60, 0, P.plant); }
    if (st >= 5) { // le piano à queue sur son estrade, et une vasque
      q.at(12, 20, .6, (d) => { d.cyl('z', 0, 0, 7.4, 0, 1.4, M('#fdfaf4', { tex: (a, b, _z, _nx, _ny, nz) => nz < .9 || hypot(a, b) > 6.4 ? gilt : undefined })); d.ext('z', [[-4, -3], [4, -3], [4.6, 0], [2, 3.4], [-4, 3.4]], 4, 6.4, C.ink); d.box(-5.6, -3, 3.6, -4, 3.4, 5, C.white); for (const [a, b] of [[-3, -2], [-3, 2.4], [3, -1]] as const) d.box(a, b, 1.4, a + .8, b + .8, 4, C.ink); d.slab([[-3.6, -3, 6.4], [4.4, -3, 6.4], [3, -6, 12], [-3, -6, 12]], [0, .5, 0], C.ink); });
      q.at(35, 58, .6, (d) => { d.cyl('z', 0, 0, 4, 0, 4, main); d.cyl('z', 0, 0, 5, 4, 5, M('#fdfaf4', { tex: (a, b, _z, _nx, _ny, nz) => nz > .9 && hypot(a, b) < 4 ? WATER.light : undefined })); d.at(0, 0, 5, (e) => lotus(e, .9)); d.at(0, 0, 9, (e) => jet(e, 7, .8)); d.lamp(0, 0, 6, 20, AQUA, .8); });
    }
    q.lamp(24, 20, 14, 32 + st * 2, WARM, .8); q.lamp(24, 50, 14, 32 + st * 2, WARM, .8);
  }),

  // L'hôtel : des terrasses plantées qui montent en gradins, au bord du parvis
  hotel: (m, st) => m.at(90, 420, 0, (q) => {
    const rooms = (k: number): Tex => (x, y, z, nx, ny, nz) => {
      if (nz > .9) return softL; const u = nx > .9 ? y : x, e = mod(z, 10), h = hash(floor(u / 7) + k * 5, floor(z / 10) * 3 + (ny > .9 ? 0 : 9));
      return e < 1.6 ? snow : e < 2.6 ? gilt : mod(u, 7) < 1 ? undefined : e < 4.8 ? paneL : h > .34 ? r.glass : ramp('#9fc4e4', { glow: '#4a5a92' });
    };
    const levels: [number, number, number, number, number][] = st === 1 ? [[-44, -44, 0, 0, 20]] : st === 2 ? [[-60, -46, 0, 0, 20], [-60, -46, -18, -8, 30]] : st === 3 ? [[-78, -48, 0, 0, 20], [-78, -48, -16, -8, 40]] : [[-84, -48, 0, 0, 20], [-84, -48, -14, -7, 40], [-84, -48, -32, -14, 60]];
    let base = 0;
    levels.forEach(([x0, y0, x1, y1, h], i) => {
      q.box(x0, y0, base, x1, y1, h, M('#fdf6ea', { tex: rooms(i) })); q.box(x0 - 1, y0 - 1, h, x1 + 1, y1 + 1, h + 1.4, i < levels.length - 1 ? pearl : { ...main, tex: (x, y, _z, _nx, _ny, nz) => { // toit : un grand pétale de verre entouré d'un jardin
        const a = (x - x0) / (x1 - x0), b = (y - y0) / (y1 - y0), e = Math.min(x - x0, x1 - x, y - y0, y1 - y), wide = .3 * Math.sin(PI * min(1, max(0, (a - .1) / .8))) ** .8, k = abs(b - .5);
        return nz < .9 || e < 1.6 ? undefined : e < 2.8 ? snow : k < wide ? (k > wide - .05 ? gilt : k < .02 || mod(x + abs(b - .5) * 30, 8) < .9 ? snow : mod(x + y, 23) < 5 ? paneL : pane) : hash(floor(x / 1.7), floor(y / 1.7)) > .8 ? dawn2 : hash(floor(x / 1.7), floor(y / 1.7)) < .2 ? ramp('#7ccf6d') : ramp('#5bb865'); } });
      const next = levels[i + 1]; // jardinières débordantes sur chaque terrasse
      const green = M('#4fae5e', { hl: 0, tex: (a, b, z) => { const e = hash(floor(a / 1.6), floor(b / 1.6) + floor(z / 1.6) * 7); return e > .74 ? dawn2 : e > .62 ? snow : e < .2 ? ramp('#7ccf6d') : undefined; } });
      if (next && st >= 3) { q.box(x0 + 2, y1 - 2.4, h - 1.6, x1 - 1, y1 + 1.8, h + 3.4, green); q.box(x1 - 2.4, y0 + 2, h - 1.6, x1 + 1.8, y1 - 2, h + 3.4, green); }
      base = h + 1.4;
    });
    // l'entrée, côté parvis
    q.box(0, -30, 0, 9, -14, 1, soften); q.box(-.4, -28, 1, .6, -16, 12, M('#ffe4bd', { glow: '#ffd68c', tex: (_x, y) => abs(y + 22) < .6 || y < -27 || y > -17 ? snow : undefined }));
    q.box(0, -31, 12, 10, -13, 13.6, st >= 3 ? gild : main); for (const y of [-30, -15]) q.cyl('z', 9, y, .8, 0, 12, C.white);
    if (st >= 2) q.at(-2, -22, 13.6, (d) => d.box(1, -8, 0, 2.4, 8, 9, M('#a5521d', { glow: '#ffb35a', tex: (_x, y, z, nx) => nx > .9 ? (z < 1 || z > 8 || abs(y) > 7 ? gilt : dots(['#...##...', '#...####.', '#.#######', '#########', '#.......#'], -4.5, 7, snow)(-y, z)) : undefined })));
    if (st >= 3) for (const y of [-34, -8]) q.at(6, y, 0, (d) => palm(d, .7));
    if (st >= 4) { // piscine sur le toit, parasols
      q.box(-28, -44, 41.4, -16, -12, 42, M('#7fe0ee', { glow: '#8ff0ff', tex: (x, y) => x < -27 || x > -17 || y < -43 || y > -13 ? snow : hash(floor(x), floor(y / 2)) > .8 ? WATER.foam : undefined })); q.lamp(-20, -28, 44, 30, AQUA, .9);
      for (const x of [-74, -58, -42]) q.at(x, -10.6, 41.4, (d) => corolla(d, 7, 3.6, x & 4 ? '#ffd257' : '#ff8fa6'));
    }
    if (st >= 5) { // la suite en bouton de lotus, sous sa coupole
      q.at(-58, -31, 61.4, (d) => { d.cyl('z', 0, 0, 13, 0, 9, M('#fdf6ea', { glow: '#ffd68c', tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? gilt : z < 1.4 || z > 7.6 || mod(atan2(b, a) * 13, 6) < 1 ? snow : pane })); d.ell(0, 0, 9, 12.4, 12.4, 14, M('#fdfaf4', { glow: '#ffdfb0', tex: (a, b, z) => mod(atan2(b, a) / PI * 5, 1) < .13 ? gilt : z > 18 ? dawn2 : z > 14 ? dawn1 : undefined })); d.box(-.5, -.5, 22, .5, .5, 32, gild); d.lamp(8, 8, 10, 40, WARM, .9); });
      for (const x of [-70, -46, -22]) q.at(x, 5, 0, (d) => palm(d, .75));
    }
    q.lamp(12, -22, 9, 40, WARM, .9); q.lamp(-40, 8, 12, 46, WARM, .7);
  }),

  // Le restaurant panoramique : une corolle au sommet de la tour, qui s'ouvre d'un stade à l'autre
  panorama: (m, st) => m.at(RING.tower.x, RING.tower.y, 1, (q) => {
    const h = [0, 80, 86, 92, 94, 96][st]!, R = [0, 11, 14, 17, 19, 21][st]!, s = TOWER.shaft + .2;
    // l'ascenseur, au pied
    q.box(-5, 8, 2, 5, 13.6, 14, { ...pearl, tex: (x, _y, z, _nx, ny) => ny > .9 && abs(x) < 3.4 && z < 11.6 ? (abs(x) < .5 ? gilt : pane) : ny > .9 && z > 12 ? gold : undefined }); q.box(-5.8, 7.6, 14, 5.8, 14.6, 15.4, main); q.lamp(0, 18, 8, 20, WARM, .8);
    q.cyl('z', 0, 0, s, TOWER.top - 1.4, h, M('#fdfaf4', { tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? undefined : mod(z, 15) < 1.2 ? gilt : abs(a - b) < 3.4 ? (mod(z, 5) < .9 ? snow : r.glass) : undefined }));
    // la salle ronde : baies vitrées, tables et convives
    const deck = (z: number, k: number, tall: number) => {
      q.cyl('z', 0, 0, k * .66, z - 5, z - 2.4, pearl); q.cyl('z', 0, 0, k * .88, z - 2.4, z, main);
      q.cyl('z', 0, 0, k, z, z + tall, M('#ffe4bd', { glow: '#ffd07a', tex: (a, b, e, _nx, _ny, nz) => { if (nz > .9) return undefined; const u = atan2(b, a) * k, w = 2 * PI * k / Math.round(2 * PI * k / 7), j = mod(u, w); return e < z + 1.4 ? snow : e > z + tall - 1 ? gilt : j < 1 ? snow : e < z + 4 && abs(j - w / 2) < 1.6 ? rose.r : e < z + 5.6 && abs(j - w / 2) < .8 ? r.ink : mod(u + e, 17) < 3 ? paneL : undefined; } }));
      q.cyl('z', 0, 0, k + 1.8, z + tall, z + tall + 2, M('#fdfaf4', { tex: (a, b, _z, _nx, _ny, nz) => nz < .9 ? gold : hypot(a, b) > k + .4 ? gilt : undefined }));
    };
    deck(h, R, 9);
    let top = h + 11;
    if (st === 1) q.cyl('z', 0, 0, 5, top, top + 3, main);
    if (st >= 2) for (let i = 0; i < 6; i++) { const a = PI / 6 + i * PI / 3; q.at(cos(a) * (R - 4), sin(a) * (R - 4), top, (d) => corolla(d, 6, 3.6, i & 1 ? '#ffd257' : '#ff8fa6', i & 1 ? '#ffcf60' : '#ff8fa0')); }
    if (st >= 3) { // corolle de pétales sous la salle
      const n = 10; for (let i = 0; i < n; i++) { const a = (i + .5) * 2 * PI / n; q.at(cos(a) * (R - 1), sin(a) * (R - 1), h - 5, (d) => d.ell(0, 0, 0, 2.4 + 2.4 * abs(sin(a)), 2.4 + 2.4 * abs(cos(a)), 6, M('#ffc4c0', { glow: '#ff9f96', hl: 0, tex: (_a, _b, z) => z > 2.4 ? dawn2 : z < -3 ? gilt : undefined }))); }
    }
    if (st >= 4) { q.cyl('z', 0, 0, 9, top, top + 8, M('#ffe4bd', { glow: '#ffd07a', tex: (a, b, z, _nx, _ny, nz) => nz > .9 ? undefined : z > top + 6.6 || mod(atan2(b, a) * 9, 5) < 1 ? snow : undefined })); q.cyl('z', 0, 0, 10.6, top + 8, top + 9.6, main); top += 9.6; for (let i = 0; i < 20; i++) { const a = i * PI / 10; q.at(cos(a) * (R + 1.4), sin(a) * (R + 1.4), h + 12, (d) => d.ell(0, 0, 0, 1, 1, 1.1, glint)); } }
    if (st >= 5) { // le lotus d'or ouvert sur le ciel
      for (const [u, w, k, t] of [[-15, 6, 19, -.62], [15, 6, 19, .62], [-8, 8, 24, -.3], [8, 8, 24, .3]] as const) petal(q, u, 0, top - 1, w, k, t); petal(q, 0, 2, top - 1, 9, 27);
      q.lamp(6, 6, top + 12, 60, [255, 190, 150], .9);
    } else { q.box(-.5, -.5, top, .5, .5, top + 12, gild); q.ell(0, 0, top + 12.6, 1.4, 1.4, 1.4, C.red); }
    q.lamp(0, 0, h + 4, 40, WARM, .7);
  }),

  tourism: (m, st) => stands('tourism').forEach((s) => {
    const p = (a: number, b: number): [number, number] => [s.x + a, s.y + b];
    for (const [a, b] of [[-19, -4], [4, 21], [-26, 14]] as const) m.at(...p(a, b), 0, P.cone);
    if (st >= 2) m.at(...p(6, 26), 0, (q) => { for (const [a, b] of [[0, 0], [5, 1], [2, 5]] as const) q.cyl('z', a, b, 2.3, 0, 6, M('#e8617f', { tex: (_x, _y, z) => mod(z, 3) < .8 ? snow : undefined })); });
    if (st >= 3) place(m, small('#efa524'), ...p(22, 24));
    if (st >= 4) { m.at(...p(-14, 26), 0, (q) => mast(q, 26)); m.box(s.x - 20, s.y + 13, 0, s.x - 5, s.y + 21, .4, soften); }
    if (st >= 5) { [rose, main, C.teal].forEach((c, i) => flag(m, ...p(34 - i * 4, 10 + i * 8), c)); glow(m, s, 21, -30, 6); }
  }),
  turboprop: (m, st) => stands('turboprop').forEach((s) => {
    const p = (a: number, b: number): [number, number] => [s.x + a, s.y + b];
    for (const [a, b] of [[-33, -4], [6, 34], [-30, 22]] as const) m.at(...p(a, b), 0, P.cone);
    if (st >= 2) { crate(m, ...p(-4, 30), rose); crate(m, ...p(-14, 34), main); }
    if (st >= 3) place(m, small('#fdfaf4', gold), ...p(18, 34));
    if (st >= 4) { m.at(...p(28, 26), 0, (q) => mast(q, 34)); m.at(...p(-30, -16), 0, (q) => mast(q, 34)); m.box(s.x - 26, s.y + 14, 0, s.x - 10, s.y + 24, .4, soften); }
    if (st >= 5) { [rose, main, C.teal].forEach((c, i) => flag(m, ...p(38 - i * 5, 14 + i * 9), c, 30)); glow(m, s, 30, -40, 6); }
  }),
  jet: (m, st) => stands('jet').forEach((s) => {
    if (s.yaw) return crew(m, st, s, -324, 291, false, false);
    m.at(118, -82, 0, P.cone); m.at(100, -88, 0, P.cone); power(m, 112, -80);
    if (st >= 2) { crate(m, 170, -72, rose); crate(m, 170, -60, main); }
    if (st >= 3) place(m, small('#fdfaf4', gold), 174, -46);
    if (st >= 4) { m.at(164, -84, 0, (q) => mast(q, 40)); m.cyl('z', 151, -78, 7.7, 18.6, 21.4, main); }
    if (st >= 5) { flag(m, 98, -78, rose, 30); flag(m, 104, -76, main, 30); glow(m, s, 34, -40, 6); }
  }),
  widebody: (m, st) => stands('widebody').forEach((s, i) => { const [x, y, turn] = ([[278, -72, true], [-46, 160, true], [-214, 284, false]] as const)[i]!; crew(m, st, s, x, y, turn, true); }),
  // la troisième place, trop loin des deux autres, est équipée une fois pour toutes dans le décor
  superjumbo: (m, st) => stands('superjumbo').slice(0, 2).forEach((s, i) => { const [x, y, turn] = ([[84, -90, true], [-90, 84, false]] as const)[i]!; crew(m, st, s, x, y, turn, true); }),
  // Tapis doré, passerelle d'honneur : on monte à bord comme à une première
  supersonic: (m, st) => stands('supersonic').forEach((s, i) => {
    const p = (a: number, o: number): [number, number] => [s.x + (o - a) * Math.SQRT1_2, s.y + (a + o) * Math.SQRT1_2];
    for (const [a, o] of [[44, 13], [44, -13], [6, 24]] as const) m.at(...p(a, o), 0, P.cone);
    const strip = (a0: number, a1: number, o0: number, o1: number, mt: Mat, z = .4) => m.at(0, 0, 0, (q) => q.ext('z', [p(a0, o0), p(a1, o0), p(a1, o1), p(a0, o1)], 0, z, mt));
    // escalier mobile, côté spectateur
    m.at(...p(26, 9), 0, (q) => { for (let k = 0; k < 4; k++) { const c = (a: number, o: number): [number, number] => [(o - a) * Math.SQRT1_2, (a + o) * Math.SQRT1_2]; q.ext('z', [c(-3, k * 2.4), c(3, k * 2.4), c(3, k * 2.4 + 2.4), c(-3, k * 2.4 + 2.4)], 0, 9 - k * 2.2, k & 1 ? C.white : gild); } });
    if (st >= 2) strip(22, 30, 19, 27, mat('seat', '#e8617f'));
    if (st >= 3) { power(m, ...p(12, 17)); place(m, small('#35435f', gold), ...p(2, i ? 32 : -30)); }
    if (st >= 4) { for (const o of [-16, 16]) for (const a of [38, 52]) m.at(...p(a, o), 0, (q) => { q.cyl('z', 0, 0, 1, 0, 7, gild); q.ell(0, 0, 8, 1.6, 1.6, 1.6, glint); }); m.at(...p(34, i ? 24 : -22), 0, (q) => mast(q, 36)); }
    if (st >= 5) { glow(m, s, 30, -58, 34, '#ff8fb0'); for (const o of [-9, 9]) for (let a = 62; a < 76; a += 6) m.at(...p(a, o * 1.6), 0, (q) => { q.cyl('z', 0, 0, .5, 0, 16, C.white); q.ext('y', [[.4, 16], [7, 14], [.4, 11]], -.3, .3, a & 4 ? rose : main); }); }
  }),
};

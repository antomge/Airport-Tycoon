import { HUB } from '../src/scene/plans/hub.ts';
import { CAR_DOOR, CAR_LENGTH } from '../src/scene/actors.ts';
import { PLANS, type StandPlan } from '../src/scene/routes.ts';
import type { ElementId } from '../src/sim/types.ts';
import { A, tone } from './decor.ts';
import { hash, M, Model, ramp, S, type Mat, type Tex } from './engine.ts';
import { at, beads, copper, deep, face, front, jade, main, pane, paneL, pearl, seat, soft, timber, timberD } from './kit-hub.ts';
import { belts, lamp, mast, mat, rope, turned, vending, type Stage } from './kit.ts';
import { palm } from './maps/coast.ts';
import { C, mod, P, r, sign, stripes } from './props.ts';
import { BOTTLES, chandelier, crate, helix, perfume, shelves, text, wide } from './stages-international.ts';
import { cafeShop, coffeeShop, copy, deck, flag, glassWall, jetGear, neon, pressShop, row, small, souvenirsShop, tank, tourismGear, trolley, turbopropGear, type Tint } from './stages-national.ts';

/** Décors du grand hub : émeraude, blanc et cuivre. Du bois clair, des feuilles de verre, des guirlandes dorées. */
const { floor, abs, max, PI, cos, sin, hypot, atan2 } = Math;
const T: Tint = { mat: main, hex: '#0c9a70', role: 'main' }, { rail, one, gourmet: G, bags } = HUB;
const gilt = ramp('#f0b45c', { glow: '#ffcf85' }), gold = M('#f5be4e'), goldL = M('#f7c866', { glow: '#ffd98a' }), go = ramp('#4cc26a', { glow: '#7dffa0' }), cream = ramp('#fff3d6', { glow: '#fff3d0' });
const oak = M('#dda066', { tex: (x, y, z, nx, ny, nz) => nz < .9 && z > 1 && mod(nx > .9 ? y : x, 4) < .8 ? timberD : undefined });
const jadeM = M('#f7faf8', { tex: (_x, _y, _z, _nx, _ny, nz) => nz < .9 ? jade : undefined }), lit = A('main', '#0c9a70', { glow: '#18b886' }), leafy = M('#3f9d5e', { hl: 0, tex: (x, y, z) => { const h = hash(floor(x / 1.7) + 3, floor((y - z) / 1.7)); return h > .8 ? ramp('#6cc36c') : h < .14 ? S(ramp('#3f9d5e'), -1) : undefined; } });
/** panneau lumineux émeraude bordé d'or, avec son texte centré ; face à +y */
const label = (m: Model, t: string, x: number, y: number, z: number, w: number, k = 1, h = 5 * k + 5) => m.at(x, y, z, (q) => q.box(0, 0, 0, w, 1.6, h, { ...lit, tex: (a, _b, c, _nx, ny) => ny > .9 ? (c < 1 || c > h - 1 ? gilt : text(t, (w - wide(t) * k) / 2, (h - 5 * k) / 2, cream, k)(a, c)) : undefined }));
const stands = (p: string): StandPlan[] => PLANS.hub.stands.filter((s) => s.plane === p);
/** table ronde nappée jusqu'au sol, deux couverts, bougie */
const dine = (q: Model, x: number, y: number, turn: number, cloth: boolean, chair: Mat, candle = true) => q.at(x, y, 0, (d) => {
  d.cyl('z', 0, 0, .9, 0, 5, C.dark); d.cyl('z', 0, 0, 4.2, cloth ? 1.4 : 5, 6.2, cloth ? M('#fffaf0', { tex: (a, b, _z, _nx, _ny, nz) => nz < .5 && mod(atan2(b, a) * 5, 2) < .5 ? S(ramp('#fffaf0'), -1) : undefined }) : C.wood);
  d.box(-2, -1, 6.2, -.6, .4, 7, C.white); d.box(.8, .4, 6.2, 2.2, 1.6, 7, C.white); if (candle) { d.cyl('z', 0, 0, .5, 6.2, 8.8, gold); d.ell(0, 0, 9.5, .9, .9, 1.3, C.lampOn); }
  for (const a of [turn, turn + PI]) d.at(cos(a) * 6.6, sin(a) * 6.6, 0, (e) => { e.box(-1.7, -1.7, 0, 1.7, 1.7, 3.6, chair); });
});

export const hub: Partial<Record<ElementId, Stage>> = {
  // Parking à étages, planté de jardins verticaux ; navettes et cars le long du boulevard
  parking: (m, st) => {
    m.at(398, 391.6, 0, (q) => {
      if (st === 1) { q.box(28, 1, 0, 29, 2, 14, C.dark); q.box(25, .6, 13, 32, 2.4, 20, { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && x > 26.4 && x < 30.6 && z > 14.6 && z < 18.4 ? r.white : undefined }); q.box(9, 1, 2.2, 23, 4, 3.4, C.wood); for (const x of [10, 21]) q.box(x, 1.4, 0, x + 1, 3.6, 2.2, C.dark); return; }
      const w = st >= 4 ? 56 : 40;
      q.box(1, 0, 0, w - 1, 1, 13, glassWall(10)); q.box(6, 1.6, 2.4, 24, 4, 3.6, C.wood); q.lamp(20, 8, 11, 36);
      for (const x of [1, w - 2]) q.box(x, 4.4, 0, x + 1, 5.4, 13, C.steel);
      q.box(-1, -1, 13, w + 1, 7, 15.4, M('#f7faf8', { tex: (x, _y, z, _nx, ny, nz) => nz > .9 ? (mod(x, 14) > 3 && mod(x, 14) < 11 ? paneL : undefined) : ny > .9 && z < 14.4 ? jade : undefined }));
      if (st >= 3) q.at(28, 1, 4, (d) => P.board(d, 10, 8));
      if (st >= 5) label(q, 'BUS', 9, 4, 15.4, 22);
    });
    if (st >= 3) m.at(st >= 5 ? 278 : 294, 400, 0, (q) => { // quais des cars : des feuilles blanches en équilibre
      for (let i = 0; i < (st >= 5 ? 3 : 2); i++) q.at(i * 21, 0, 0, (d) => {
        d.box(8, 3, 0, 9.4, 4.4, 14, copper); for (const e of [-1, 1]) d.ext('y', [[8.6, 13.6], [8.6 + e * 9.6, 16], [8.6 + e * 9.6, 17.4], [8.6, 15]], -3, 9, M('#f7faf8', { tex: (_x, _y, _z, _nx, ny, nz) => ny > .9 ? jade : nz > .4 && mod(_x + 3, 9.6) > 2 && mod(_x + 3, 9.6) < 7 ? paneL : undefined }));
        if (st >= 4) d.box(4.6, 5, 16.6, 12.6, 6.4, 24.6, M('#ffc93a', { glow: '#ffd257', tex: (x, _y, z, _nx, ny) => ny > .9 ? text('ABD'[i]!, 6.6, 18.2, r.ink)(x, z) : undefined })); d.lamp(9, 8, 11, 26);
      });
    });
    m.at(396, 388, 0, (q) => { const h = 8 + st * 3; q.box(-1, -1, 0, 1, 1, h, C.dark); q.box(-6, -1.4, h, 6, 1.4, h + 13, { ...lit, tex: (x, _y, z, _nx, ny) => { const u = floor(x + 3), v = floor(z - h - 2); return ny > .9 && u >= 0 && u < 6 && v >= 0 && v < 9 && (u < 2 || (v > 2 && u < 5 && (v < 5 || v > 6)) || (u > 3 && v > 3 && v < 8)) ? r.white : undefined; } }); });
    const X = 405, lines = (y0: number, y1: number, x1 = 496) => m.box(X, y0, 0, x1, y1, .3, M('#66738c', { ns: 1, hl: 0, o: 0, tex: (x) => mod(x - X, 13) < 1.1 ? r.white : undefined }));
    if (st < 3) {
      for (const y of [299, 330, 362]) lines(y, y + 18);
      row(m, X, 308, 0, 7, 3, [0, .4, .85][st]!); row(m, X, 339, 0, 7, 11, [0, .35, .8][st]!); row(m, X, 371, 0, 7, 6, [0, .3, .8][st]!);
      if (st === 2) for (const [x, y, v] of [[418, 324, 0], [444, 324, 3], [470, 324, 1], [431, 355, 2], [457, 355, 0]] as const) m.at(x, y, 0, (q) => { q.box(-7, -1.6, 0, 7, 1.6, 1.4, pearl); q.at(0, 0, 1, (d) => P.tree(d, .6, v)); });
      m.at(494, 356, 0, (q) => { q.box(-3, -3, 0, 3, 3, 9, M('#f7faf8', { tex: (_x, _y, z, nx, ny) => (nx > .9 || ny > .9) && z > 4 && z < 8 ? r.glass : undefined })); q.box(-4, -4, 9, 4, 4, 10.4, main); q.box(-.6, -14, 4, .6, -3, 5.2, M('#f8f6f1', { tex: (_x, y) => mod(y, 4) < 2 ? r.coral : undefined })); });
    } else {
      const levels = st - 1, x0 = X, x1 = X + 73, y1 = 384;
      lines(299, 315); row(m, X, 307, 0, 7, 2, .85); row(m, x0 + 1, 375, 0, 5, 5, .85);
      for (let i = 1; i <= levels; i++) {
        const z = i * 12, y0 = 322 + (i > 2 ? 20 : 0);
        for (const x of [x0 + 1, x0 + 34, x1 - 3]) for (const y of [y0 + 1, y1 - 3]) m.box(x, y, z - 12, x + 2, y + 2, z - 2, pearl);
        deck(m, x0, y0, x1, y1, z, jade);
        row(m, x0 + 1, 375, z, 5, 4 + i, i === levels ? .65 : .85); if ((i < 3 && i === levels) || st === 3) row(m, x0 + 1, 331, z, 5, 8 + i, .7);
        // jardins verticaux et lames de cuivre
        if (i < levels || st >= 4) { if (i === 1) m.box(x0 + 32, y1, 0, x0 + 46, y1 + 1.6, 20, leafy); m.box(x1, y0 + 6, z - 11, x1 + 1.6, y0 + 20, z + 2, leafy); }
      }
      const top = levels * 12;
      if (st >= 4) { for (let x = x0 + 60; x < x1; x += 3.4) m.box(x, y1, 1, x + 1.2, y1 + 1, 20, copper); m.at(413, 319, 0, (q) => { const h = top + 8; q.box(-5, -4, 0, 5, 4, h, glassWall(5)); q.box(-6, -5, h, 6, 5, h + 2, st >= 5 ? gold : main); q.lamp(0, 6, 20, 30, [180, 255, 220], .8); }); }
      m.at(490, 376, 0, (q) => helix(q, top + 4, 13, jade));
      if (st >= 5) { // verger sur le toit, et l'enseigne
        for (const [x, v] of [[414, 0], [429, 3], [444, 1], [459, 0], [471, 3]] as const) m.at(x, 349, top, (q) => { q.box(-6, -3, 0, 6, 3, 2, pearl); P.bush(q, v % 3); q.at(0, 0, 1, (d) => P.tree(d, .55, v)); });
        label(m, 'PARKING', x0 + 2, y1 - .4, 24, 2 * wide('PARKING') + 8, 2, 14);
        m.at(490, 376, top + 4, (q) => { q.cyl('z', 0, 0, 1, 0, 6, C.steel); q.cyl('z', 0, 0, 7, 6, 8, copper); q.at(0, 0, 8, (d) => P.tree(d, .8, 3)); });
      }
    }
    m.lamp(448, 344, 14, 64, [255, 236, 200], .7);
  },

  // Îlots d'enregistrement sous la verrière de bois
  checkin: (m, st) => m.at(324, 296, 1, (q) => {
    const desk = (x: number, w: number) => q.at(x, 0, 0, (d) => {
      d.box(0, 0, 0, w, 6, 7, st >= 3 ? M('#f7faf8', { tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? jade : ny > .9 && z < 5.8 ? copper.r : undefined }) : oak);
      d.box(-.5, -.5, 7, w + .5, 6.6, 8.2, C.white); d.box(w - 5.4, 1.5, 8.2, w - 1.4, 2.6, 11.8, C.ink);
      d.box(w, 0, 0, w + 5, 6, 2.4, M('#59667f', { tex: (a, b, _z, _nx, _ny, nz) => nz > .9 && b > 1 && b < 5 ? S(ramp('#414c63'), mod(a, 3) < 1 ? 1 : 0) : undefined }));
      if (st >= 3) { d.box(1, 1, 8.2, 1.8, 1.8, 13, C.steel); d.box(0, .8, 13, w - 1, 2, 17.4, M('#1d4a4a', { glow: '#2a8f78', tex: (a, _b, z, _nx, ny) => ny > .9 && z > 14.4 && z < 16.4 && mod(a, 2.4) < 1.6 ? r.amber : undefined })); }
    });
    const kiosk = (x: number, y: number) => q.at(x, y, 0, (d) => { d.box(0, 0, 0, 4, 3.4, 10, main); d.box(.5, 3.4, 5, 3.5, 3.8, 9.2, C.screen); d.box(.4, 3.4, 3, 3.6, 5, 3.8, C.white); });
    for (const x of st === 1 ? [8] : st === 2 ? [8, 30] : [4, 18, 32]) desk(x, 9);
    if (st >= 2) { kiosk(36, 13); kiosk(42, 13); }
    if (st >= 3) q.box(10, 7, 0, 32, 28, .4, mat('soft', '#a5e2c6'));
    if (st >= 4) { kiosk(36, 22); kiosk(42, 22); rope(q, [[21.6, 13], [21.6, 22]]); q.at(0, 0, 0, (d) => { d.box(4, -1.4, 13, 45, -.6, 16, C.white); }); }
    if (st >= 5) { // l'enseigne dorée derrière les comptoirs, un avion de cuivre sur son socle, des orangers
      for (const x of [2, 46]) q.box(x, -1.6, 0, x + 1.4, -.2, 25, copper);
      label(q, 'DEPART', 1, -1.7, 16.4, 48, 1, 9); beads(q, Array.from({ length: 9 }, (_, i): [number, number, number] => [3 + i * 5.5, 0, 26.4]), 1.1);
      q.at(3, 33, 0, (d) => { d.cyl('z', 0, 0, 5, 0, 1.4, jadeM); d.cyl('z', 0, 0, 3, 1.4, 6, pearl); d.slab([[-1, -.6, 6], [1, -.6, 6], [2.4, 0, 12], [1, 0, 12]], [0, 1.2, 0], C.steel); d.at(2, 0, 14, (e) => { e.ell(0, 0, 0, 8, 2.1, 2.1, goldL); e.slab([[2, 0, 0], [-1.6, 0, 0], [-4.4, 9, .8], [-2.4, 9, .8]], [0, 0, 1], goldL); e.slab([[2, 0, 0], [-1.6, 0, 0], [-4.4, -9, .8], [-2.4, -9, .8]], [0, 0, 1], goldL); e.slab([[-5, 0, 1], [-7.6, 0, 1], [-8.4, 0, 5], [-7, 0, 5]], [0, .9, 0], goldL); }); d.lamp(0, 5, 10, 30, [255, 222, 150], .8); });
      for (const x of [47, 59]) q.at(x, 33, 0, (d) => { d.box(-2, -2, 0, 2, 2, 3.4, copper); d.ell(0, 0, 6.8, 2.9, 2.9, 3.6, C.leaf); for (let i = 0; i < 4; i++) d.ell(cos(i * 1.7) * 2.3, sin(i * 1.7) * 2.3, 6 + (i % 3), .8, .8, .8, C.yellow); });
    }
    q.lamp(22, 14, 16, 48);
  }),

  // On y marche vers l'ouest, le tapis longe le portique
  security: (m, st) => {
    const lane = (y: number) => {
      turned(m, 242, y, 1, P.scanner);
      if (st < 4) turned(m, 250, y + 8.6, 1, P.arch);
      else m.at(249, y + 8.6, 1, (q) => { // sas arrondi, liseré de lumière
        const ring = M('#f7faf8', { tex: (x, _y, z, nx) => nx > .9 && (x > 5 && z < 17) ? go : z < 1.4 ? deep : undefined });
        q.box(0, 0, 0, 6, 2, 15, ring); q.box(0, 10, 0, 6, 12, 15, ring); q.ext('x', [[0, 15], [12, 15], [9.6, 20], [6, 21.4], [2.4, 20]], 0, 6, M('#f7faf8', { tex: (_x, b, z, nx) => nx > .9 ? (z < 16.4 ? go : abs(b - 6) < 2.4 && z < 19.4 ? go : undefined) : jade }));
      });
      if (st === 3) m.box(250, y + 7, 20, 254, y + 22, 25, M('#4cc26a', { glow: '#7dffa0', tex: (_x, b, z, nx) => nx > .9 && z > 21.6 && z < 23.4 && mod(b, 3) < 2 ? r.white : undefined }));
      if (st >= 3) m.box(255, y + 9, 1, 265, y + 21, 1.4, mat('soft', '#a5e2c6'));
    };
    if (st === 1) { turned(m, 250, 322, 1, P.arch); m.at(245, 313.4, 1, (d) => { d.box(0, 0, 0, 14, 6, 6, C.wood); d.at(5, 3, 6, (b) => P.suitcase(b, C.coral)); }); } else lane(313.4);
    if (st >= 4) lane(335.8);
    if (st >= 5) {
      m.box(258, 308, 1, 284, 309, 11, glassWall(6)); m.at(270, 299, 1, (d) => { d.box(0, 0, 0, 12, 5, 7, main); d.box(-.5, -.5, 7, 12.5, 5.5, 8, C.white); for (const x of [1, 6.4]) d.box(x, 1, 8, x + 4.4, 2, 12, C.screen); });
      for (const y of [313.4, 335.8]) { m.box(242, y - .6, 5, 264, y, 6.4, neon('#7dffa0')); m.box(255, y + 9, 1.4, 256, y + 21, 1.6, neon('#7dffa0')); }
      m.box(242, 357.6, 1, 262, 358.6, 9, M('#b2ebd8', { ns: 1, tex: (x, _y, z) => z > 7.6 ? copper.r : mod(x, 7) < 1 ? r.white : pane }));
      m.at(239, 316, 1, P.plant);
    }
    m.lamp(254, 328, 16, 42, [205, 255, 230], .8);
  },

  // Le train : quais, portillons, portes palières, verrières. Les rames neuves arrivent au stade 4.
  train: (m, st) => {
    const { x, z, t1, t2, foot1, foot2 } = rail;
    const ends = [{ quay: [one.y0 - 8, t1], foot: foot1, s: 1 }, { quay: [t2, 172], foot: foot2, s: -1 }] as const;
    for (const { quay: [a, b], foot, s } of ends) {
      const near = s > 0 ? b : a, far = s > 0 ? a : b;
      // mât : le pictogramme du train, au pied de la rampe
      m.at(x + 13, foot - s * 7, 0, (q) => { q.box(-.7, -.7, 0, .7, .7, 17 + st, C.dark); q.at(0, 0, 17 + st, (d) => d.box(-5.4, -1, 0, 5.4, 1, 11, { ...lit, tex: (u, _v, h, _nx, ny) => { const p = floor(u + 3.5), k = floor(h - 1.6); return ny > .9 && p >= 0 && p < 7 && k >= 0 && k < 8 ? (['.#...#.', '#######', '#.###.#', '#######', '#..#..#', '#..#..#', '#######', '.#####.'][k]![p] === '#' ? r.white : undefined) : undefined; } })); q.lamp(0, 6, 14, 26, [150, 255, 210], .7); });
      const gates = (k: number) => { for (const u of k > 1 ? [-7.4, -4.2, 3.4, 6.6] : [-7.4, 6.6]) m.box(x + u, foot - s * 2.4 - 1.7, 1, x + u + 1, foot - s * 2.4 + 1.7, 9, M('#f7faf8', { tex: (_x, _y, h) => h > 5.4 && h < 7 ? go : h < 2.4 ? jade : undefined })); };
      if (st >= 2) gates(st);
      // rebord clair côté voie proche, bancs et plan de ligne au milieu
      if (st >= 2) m.at(x + 5, far + s * 4, z, (q) => { q.box(-3.6, -1, 0, 3.6, 1, 10, M('#1d4a4a', { glow: '#1f6f63', tex: (u, _v, h, _nx, ny) => ny > .9 ? (h < 1 || h > 9 ? r.white : abs(h - 5) < .6 ? go : abs(h - 5) < 1.6 && mod(u + 3.6, 2.4) < 1.2 ? r.white : undefined) : r.white })); });
      if (st >= 3) { // portes palières sur la voie du fond : le côté proche reste ouvert à la vue
        const doors = [0, 1].flatMap((c) => [-1, 1].map((k) => near - s * (CAR_LENGTH * (c + .5) + k * CAR_DOOR))).sort((p, q) => p - q);
        [a, ...doors.map((d) => d + 3)].forEach((y0, i) => { const y1 = i < doors.length ? doors[i]! - 3 : b;
          if (y1 - y0 < 1) return;
          m.box(x - 15.6, y0, z, x - 14.8, y1, z + 9.6, M('#b2ebd8', { ns: 1, tex: (_x, y, h) => h > z + 8 ? jade : y - y0 < 1 || y1 - y < 1 ? r.white : mod(y + h, 19) < 4 ? paneL : pane }));
          m.box(x + 15, y0, z, x + 15.6, y1, z + 3.4, M('#f7faf8', { tex: (_x, _y, h) => h > z + 2 ? jade : undefined }));
        });
        for (const d of doors) m.box(x - 15.6, d - 3, z + 9.6, x - 14.8, d + 3, z + 11.4, M('#4cc26a', { glow: '#7dffa0' }));
        m.box(x - 15.8, a, z + 9.6, x - 14.6, b, z + 10.4, main);
      }
      // une allée d'arceaux enjambe les voies et le quai : on voit les rames au travers
      if (st >= 4) for (const y of s > 0 ? [300, 315, 330] : [130, 144, 158]) {
        const n = 14, p = (k: number): [number, number, number] => [x - 30 * cos(k * PI / n), y, 7 + 32 * sin(k * PI / n) ** .8];
        for (let k = 0; k < n; k++) { const [c, e] = [p(k), p(k + 1)]; m.slab([c, e, [e[0], y, e[2] + 1.8], [c[0], y, c[2] + 1.8]], [0, 1.8, 0], k < 2 || k > n - 3 ? main : pearl); }
        for (const e of [-1, 1]) m.box(x + e * 30 - 1, y, 0, x + e * 30 + 1, y + 1.8, 9, main);
        m.lamp(x, y, z + 12, 34, [225, 255, 235], .6);
      }
      if (st >= 5) {
        for (const y of s > 0 ? [300, 315, 330] : [130, 144, 158]) beads(m, [1, 3, 5, 7, 9, 11, 13].map((k) => [x - 30 * cos(k * PI / 14), y + 2.4, 7 + 32 * sin(k * PI / 14) ** .8]), 1.2);
        m.at(x - 7, far + s * 7, z, (q) => { q.box(-.6, -.6, 0, .6, .6, 13, copper); q.box(-5, -1, 13, 5, 1, 23, M('#fffaf0', { glow: '#fff3d0', tex: (u, _v, h, _nx, ny) => ny > .9 ? (max(abs(u), abs(h - 18)) > 4.2 ? jade : (abs(u) < .7 && h > 17.4 && h < 21.4) || (abs(h - 18) < .7 && u > 0 && u < 3) ? r.ink : undefined) : jade })); });
        for (const u of [-9, 8]) m.box(x + u, Math.min(foot, near), 1, x + u + 1, Math.max(foot, near), 1.6, neon('#7dffd0'));
      }
    }
    // liserés de lumière le long du viaduc
    if (st >= 5) for (const u of [-1, 1]) for (const k of [-5.9, 5.1]) m.box(x + u * rail.gap + k, t2 + 2, z, x + u * rail.gap + k + .8, t1 - 2, z + .5, neon('#7dffd0'));
    if (st >= 4) for (const u of [-1, 1]) for (let y = 184; y < 284; y += 12) m.lamp(x + u * rail.gap, y, z + 2, 12, [120, 255, 205], .5);
  },

  // Guérites rondes sous des feuilles de cuivre : départs à droite, arrivées à gauche
  customs: (m, st) => m.at(131, 131, 1, (q) => {
    const booth = (u: number) => { const [x, y] = at(u, 0); q.at(x, y, 0, (d) => {
      face(d, -8, 8, .7, 2.6, 0, 7, { ...pearl, tex: front((a, z) => z < 5 ? (abs(a) < 2.6 && z > 1 ? gilt : jade) : undefined) }); face(d, -8.6, 8.6, .4, 3, 7, 8, st >= 4 ? copper : C.white);
      for (const a of [-8, 6.6]) face(d, a, a + 1.4, -3, 2, 0, 15, pearl);
      face(d, -8, 8, -3.4, -3, 0, 15, { ...pearl, tex: front((_a, z) => z > 6 && z < 13 ? pane : undefined) });
      // toit en feuille : deux pans et une nervure
      const f = (a: number, v: number, z: number): [number, number, number] => [...at(a, v), z];
      if (st >= 3) for (const s of [-1, 1]) d.slab(s < 0 ? [f(-12, -1, 16), f(0, -7, 19), f(0, 6, 19)] : [f(0, -7, 19), f(12, -1, 16), f(0, 6, 19)], [0, 0, 1.6], M('#0c9a70', { tex: (x, y, _z, _nx, _ny, nz) => nz > .5 ? (abs(x - y) < 1.2 ? copper.r : abs(mod(abs(x - y) + (x + y) / 2, 6) - 3) < .7 ? soft : undefined) : copper.r }));
      else face(d, -9.4, 9.4, -4.4, 3, 15, 17, { ...main, tex: front((_a, z) => z < 15.8 ? copper.r : undefined, () => jade) });
    }); };
    const light = (u: number, on: boolean) => face(q, u - 5.6, u + 5.6, -.6, .4, 13.4, 18.8, M(on ? '#4cc26a' : '#5a6b8c', { glow: on ? '#7dffa0' : '#6f86c8', tex: front((a, z) => { const k = a - u, h = z - 13.4; return h > 1 && h < 4.6 && (abs(k) < 1 || abs(abs(k) - (4.6 - h)) < .9) ? r.white : undefined; }) }));
    const glass = (a: number, b: number) => face(q, a, b, -.5, .5, 0, 11, A('tint', '#b2ebd8', { ns: 1, glow: '#4fd3a2', tex: front((u, z) => z < 1.4 || z > 10 || mod(u, 10) < 1 ? r.white : mod(u + z, 23) < 4 ? paneL : undefined) }));
    booth(0);
    if (st === 1) for (const s of [-1, 1]) { for (const u of [20, 32, 44, 56]) face(q, s * u - .8, s * u + .8, -.5, .5, 0, 7, copper); face(q, Math.min(s * 20, s * 56), Math.max(s * 20, s * 56), -.2, .2, 5, 6, C.coral); }
    if (st >= 2) { booth(26); booth(-26); }
    if (st < 4) { glass(st === 1 ? 57 : 35, 66); glass(-66, st === 1 ? -57 : -35); } else { glass(62, 66); glass(-66, -62); }
    if (st >= 3) for (const s of [-1, 1]) { light(s * 13, true); face(q, s * 13 - 4.6, s * 13 + 4.6, -3, 9, 0, .4, mat('soft', '#a5e2c6')); }
    if (st >= 4) for (const s of [-1, 1]) { // sas automatiques
      for (const u of [38.4, 46.4, 54.4]) face(q, s * u - 1.4, s * u + 1.4, -2.4, 2.4, 0, 8, { ...pearl, tex: front((_a, z) => z > 5 && z < 6.6 ? go : undefined) });
      for (const u of [42.4, 50.4]) face(q, s * u - 2.6, s * u + 2.6, -.3, .3, 1, 7, M('#a9def4', { glow: '#7dffa0', ns: 1 }));
      for (const u of [37, 55.6]) face(q, s * u - .7, s * u + .7, -.4, .4, 8, 14, copper);
      face(q, s * 46.4 - 11, s * 46.4 + 11, -.5, .7, 14, 19, { ...lit, tex: front((u, z) => z > 15.4 && z < 17.6 && mod(u, 4) < 2.6 && abs(u - s * 46.4) < 9 ? cream : undefined) });
    }
    if (st >= 5) { // un globe de cuivre au-dessus de la guérite centrale, cerclé de lumière
      q.at(...at(0, -3), 19, (d) => { d.cyl('z', 0, 0, 1, 0, 3, copper); d.ell(0, 0, 11, 8, 8, 8, M('#7fd6ea', { glow: '#6fd8ff', tex: (x, y, z) => { const a = atan2(y, x), k = sin(a * 2.3 + 1.1) + cos(a * 3.7 + z * .5) * .7 + sin(z * .9 + a) * .6; return abs(z - 11) < .7 ? gilt : k > .5 ? ramp('#4fbf7c', { glow: '#a5ffbe' }) : undefined; } })); d.tube('z', 0, 0, 11, 9.6, 11.6, goldL, () => true); d.lamp(6, 6, 6, 44, [170, 245, 255], .8); });
      for (const s of [-1, 1]) q.at(...at(s * 64, 3.4), 0, (d) => { d.cyl('z', 0, 0, 2.6, 0, 4, copper); d.ell(0, 0, 7, 3, 3, 4, C.leaf); d.ell(0, 0, 10, 2, 2, 2.2, C.pink); });
    }
    q.lamp(6, 6, 16, 50, [214, 255, 232], .45);
  }),

  // Le salon sous la grande lame : embarquement au centre, sièges en éventail de chaque côté
  gate: (m, st) => {
    const bench = (row: number, n: number, c: Mat) => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) m.at(...at(s * (76 + i * 11), 114 + row * 11), 1, (q) => { face(q, -4.8, 4.8, -2.4, 1, 2.4, 3.8, c); face(q, -4.8, 4.8, -3.6, -2.4, 2.4, 9, c); face(q, -5.5, 5.5, -1.6, -.8, 1.4, 2.4, C.dark); face(q, -.7, .7, -1.6, -.8, 0, 1.4, C.dark); }); };
    bench(0, st >= 2 ? 5 : 2, st >= 3 ? seat : C.steel); if (st >= 3) bench(1, 5, main);
    m.at(...at(0, 96), 1, (q) => {
      const podium = (u: number) => { face(q, u - 5, u + 5, -1.4, 1.4, 0, 7, st >= 3 ? { ...pearl, tex: front((_a, z) => z < 5 ? jade : undefined) } : oak); face(q, u - 5.6, u + 5.6, -1.8, 1.8, 7, 8, C.white); face(q, u - 2, u + 2, -.6, .2, 8, 11.6, C.ink); };
      podium(-14); if (st >= 2) podium(14);
      if (st >= 3) face(q, -8, 8, -4, 14, 0, .4, mat('soft', '#a5e2c6'));
    });
    if (st === 1) m.at(...at(0, 92.6), 14, (q) => face(q, -9, 9, 0, 1, 0, 11, M('#ffc93a', { glow: '#ffd76a', tex: front(text('A1', -3, 3, r.ink)) })));
    if (st >= 2) m.at(...at(0, 92.4), 13, (q) => { const w = st >= 4 ? 66 : 36, h = st >= 4 ? 16 : 11; face(q, -w / 2, w / 2, 0, 1, 0, h, M('#1d3f4a', { glow: '#235f66', tex: front((u, z) => { const x = u + w / 2, l = floor((h - z - 1.4) / 2.4), k = mod(h - z - 1.4, 2.4); if (x < 1 || x > w - 1 || z < 1 || z > h - 1) return st >= 4 ? copper.r : r.white; if (l < 0 || k > 1.2 || z < 1.6) return undefined; const c = mod(x, 22); return l === 0 ? (c < 12 && c > 2 ? r.amber : undefined) : c > 17 && c < 20 ? (l % 3 === 1 ? ramp('#ff8a70', { glow: '#ff8a70' }) : go) : hash(floor(x / 1.4), l * 7) > .3 && c > 2 && c < 15 ? r.txt : undefined; }) })); });
    if (st >= 3) for (const s of [-1, 1]) for (const u of [66, 131]) m.at(...at(s * u, u > 100 ? 119 : 122), 1, (q) => { q.cyl('z', 0, 0, 3, 0, 4, copper); q.ell(0, 0, 8.4, 3.6, 3.6, 5, C.leaf); });
    if (st >= 4) for (const s of [-1, 1]) { // des lampes en feuille au-dessus des sièges
      m.at(...at(s * 98, 105), 1, (q) => { face(q, -34, 34, 3, 25, 0, .4, mat('main', '#2fb189')); });
      for (const u of [81.5, 114.5]) m.at(...at(s * u, 118), 1, (q) => { face(q, -.6, .6, -.4, .4, 0, 21, copper); q.ell(0, 0, 21, 4.6, 4.6, 2.2, M('#fff3d6', { glow: '#ffe9b0', u: 1 })); q.lamp(4, 4, 15, 36, [255, 226, 170], .7); });
    }
    if (st >= 5) { // des montgolfières flottent sous la verrière
      const balloon = (u: number, z: number, k: number, c: string, d: string) => m.at(...at(u, 104), z, (q) => { q.ell(0, 0, 11 * k, 5.6 * k, 5.6 * k, 6.4 * k, M(c, { hl: 0, glow: c, tex: (x, y, h) => { const a = mod(atan2(y, x) / PI * 4, 2); return h < 6.4 * k ? gilt : a < 1 ? ramp(d, { glow: d }) : undefined; } })); for (const [a, b] of [[-1.6, 1.6], [1.6, -1.6], [1.6, 1.6]] as const) q.box(a * k - .2, b * k - .2, 2.4 * k, a * k + .2, b * k + .2, 6 * k, C.woodD); q.box(-1.7 * k, -1.7 * k, 0, 1.7 * k, 1.7 * k, 2.8 * k, C.wood); q.lamp(3, 3, 9 * k, 20 * k, [255, 214, 160], .6); });
      ([[-88, 24, .9, '#ffc93a', '#fff6e4'], [-61, 30, 1.05, '#ff8a4d', '#fff6e4'], [-29, 37, 1.3, '#12a878', '#fff6e4'], [31, 37, 1.3, '#ff6d57', '#ffc93a'], [63, 30, 1.05, '#4b93e6', '#fff6e4'], [90, 24, .9, '#ff9fb0', '#ffffff']] as const).forEach(([u, z, k, c, d]) => balloon(u, z, k, c, d));
      m.at(...at(0, 95), 1, (q) => { for (const u of [-8, 7]) face(q, u - .7, u + .7, .4, 3, 0, 8, { ...pearl, tex: front((_a, z) => z > 5.4 ? go : undefined) }); });
      m.lamp(...at(0, 112), 36, 60, [255, 224, 165], .7);
    }
    for (const s of [-1, 1]) m.lamp(...at(s * 92, 112), 16, 44, [255, 222, 176], .5);
  },

  // Tri des bagages dans la cour, sous un toit de feuilles
  baggage: (m, st) => m.at(bags.x, bags.y, 0, (q) => {
    const w = st >= 2 ? 58 : 34, top = st >= 4 ? 21 : 17;
    q.at(4, 30, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < (st >= 2 ? 6 : 3); i++) d.at(5 + i * 8, 4.4, 5, (b) => P.suitcase(b, [C.coral, C.blue, C.yellow, C.plum, C.teal, C.woodD][i])); });
    if (st >= 3) q.at(4, 12, 0, (d) => { belts(d, w - 8, 9, 5); for (let i = 0; i < 5; i++) d.at(8 + i * 9, 4.4, 5, (b) => P.suitcase(b, [C.teal, C.coral, C.woodD, C.blue, C.yellow][i])); });
    for (const x of [0, w - 1.6]) for (const y of st >= 3 ? [2, 41] : [0, 17]) q.box(x, y, 0, x + 1.6, y + 1.6, top, st >= 3 ? copper : C.steel);
    if (st < 3) q.box(-1, -1, top, w + 1, 19, top + 1.8, M('#b3bece', { tex: (x, _y, _z, _nx, ny) => ny > .9 ? jade : mod(x, 5) < 1 ? S(C.steel.r, -1) : undefined }));
    else for (let i = 0; i < (st >= 4 ? 3 : 2); i++) { // des feuilles : deux pans relevés autour d'une nervure
      const k = (w + 4) / (st >= 4 ? 3 : 2), a = -2 + i * k, back = -2, fore = st >= 4 ? 20 : 16, c = a + k / 2;
      const skin = M(st >= 4 ? '#f7faf8' : '#38b58e', { tex: (x, y, _z, nx, ny, nz) => nz > .4 ? (abs(x - c) < 1 ? copper.r : st >= 4 ? (abs(mod(y + abs(x - c) * .8, 8) - 4) < .8 ? undefined : abs(x - c) < k * .4 && y > 0 ? (mod(y + x, 19) < 5 ? paneL : S(pane, 1)) : undefined) : abs(mod(y + abs(x - c) * .8, 6) - 3) < .6 ? soft : undefined) : nx > .4 || ny > .4 ? jade : undefined });
      for (const s of [-1, 1]) q.slab([[c, back, top], [c + s * k / 2, back + 4, top + 5], [c + s * k / 2, fore - 4, top + 5], [c, fore, top]], [0, 0, 1.6], skin);
    }
    if (st >= 2) q.box(0, 0, 0, w, 1.4, top, st >= 4 ? M('#b2ebd8', { ns: 1, tex: (x, _y, z) => z < 1.4 || mod(x, 10) < 1 ? r.white : mod(x + z, 21) < 4 ? paneL : pane }) : M('#e2eae6', { tex: (x) => mod(x, 6) < 1 ? C.steel.r : undefined }));
    if (st >= 4) for (const [x, y] of [[18, 27.4], [34, 9.4]] as const) q.at(x, y, 0, (d) => d.box(0, 0, 0, 11, 14, 15, M('#f7faf8', { tex: (a, b, z, nx, ny) => nx > .9 && z > 5 && z < 11 && b > 2 && b < 12 ? r.dglass : ny > .9 && z > 9 && z < 12 && a > 2 && a < 9 ? go : z < 2 ? jade : undefined })));
    if (st >= 3) { // le tapis vitré qui file vers le terminal 1
      const end = one.y0 - bags.y; q.box(46, 44, 12, 55, end, 20, M('#f7faf8', { tex: (x, y, z, nx, ny, nz) => nz > .9 ? (abs(x - 50.5) < 2.6 ? (mod(y, 7) < 1 ? r.white : pane) : undefined) : nx > .9 ? (z > 14 && z < 18.6 ? (mod(y, 6) < 1 ? r.white : paneL) : jade) : ny > .9 && z > 13 && z < 19 && x > 47 && x < 54 ? r.ink : undefined })); for (const y of [54, 74]) q.box(49.6, y, 0, 51.4, y + 1.8, 12, C.steel); q.box(44, 40, 0, 57, 48, 23, M('#f7faf8', { tex: (x, y, z, nx, ny) => ny > .9 && z > 2 && z < 9 && x > 46.6 && x < 54.6 ? r.ink : nx > .9 && z > 12 && z < 18 && y > 42 && y < 46 ? pane : z > 20 ? jade : undefined }));
    }
    if (st >= 5) {
      for (const x of [9, 38]) q.at(x, 25.6, 0, (d) => { d.box(-3, -3, 0, 3, 3, 3, C.ink); d.cyl('z', 0, 0, 2, 3, 10, seat); d.ext('y', [[-1, 9], [1.6, 9], [-5, 18], [-7.6, 17]], -1.2, 1.2, seat); d.box(-9, -1.4, 11, -5.4, 1.4, 17, C.dark); d.ell(0, 0, 10, 2.4, 2.4, 2.4, C.ink); });
      for (const x of [17, 39]) q.box(x, 8, top, x + 1.4, 9.4, top + 9, copper);
      q.box(16, 7.6, top + 8, 42, 9.6, top + 19, sign('#0c9a70', '#f8f6f1', 'bag', 16, top + 8, 26, 11, 'main'));
      beads(q, Array.from({ length: 10 }, (_, i): [number, number, number] => [i * 6.4, 20.4, top + 1])); q.box(-1, 43, 0, 43, 44, 2.4, gold);
    }
    q.lamp(w / 2, 24, 12, 44, [255, 224, 170], .85);
  }),

  carousel: (m, st) => {
    m.at(57, 200, 1, (q) => {
      if (st === 1) { belts(q, 36, 22); q.box(8, 7.5, 4, 28, 14.5, 8, C.steel); } else P.carousel(q, 36, 22);
      if (st >= 5) for (const [x, y, a, b] of [[-1, -1, 37, 0], [-1, 22, 37, 23], [36, 0, 37, 22]] as const) q.box(x, y, 0, a, b, 5.2, copper);
    });
    if (st >= 3) m.at(57, 237, 1, (q) => { P.carousel(q, 36, 20); [C.coral, C.blue, C.yellow, C.plum].forEach((c, i) => q.at(6 + i * 8, 17, 4, (b) => P.suitcase(b, c))); });
    else m.at(59, 242, 1, (q) => { for (let i = 0; i < 1 + st; i++) q.at(i * 11, 0, 0, (d) => trolley(d, main)); });
    if (st >= 4) {
      turned(m, 51, 204, 1, (d) => { for (const x of [2, 31]) d.box(x, 0, 0, x + 1, 1, 13, copper); d.at(0, 0, 13, (e) => P.board(e, 34, 12)); });
      turned(m, 111, 262, 1, (q) => { for (let i = 0; i < 6; i++) q.at(i * 5, 0, 0, (d) => { d.box(0, 0, 1.4, 4, 5, 2.4, C.steel); d.box(0, 0, 2.4, 1, 5, 8, main); }); });
      m.at(54, 233, 1, P.plant); m.at(93, 259, 1, P.plant);
    }
    if (st >= 5) {
      m.box(53, 223, 1, 106, 236, 1.4, mat('soft', '#a5e2c6')); m.box(94, 201, 1, 106, 223, 1.4, mat('soft', '#a5e2c6'));
      for (const y of [211, 247]) m.at(75, y, 1, (q) => { // arbres de cuivre au milieu des tapis
        q.cyl('z', 0, 0, 1.4, 8, 25, copper); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .3; q.slab([[0, 0, 22], [cos(a) * 11, sin(a) * 11, 29], [cos(a + .5) * 8, sin(a + .5) * 8, 28]], [0, 0, 1.2], i & 1 ? main : goldL); } q.lamp(0, 6, 22, 40, [255, 226, 170], .9);
      });
      m.at(52, 224, 1, (d) => { d.box(0, 0, 0, 5, 5, 11, main); d.box(.6, 5, 5, 4.4, 5.4, 10, C.screen); });
    }
    m.lamp(75, 211, 18, 46); if (st >= 3) m.lamp(75, 247, 18, 40);
  },

  vending: (m, st) => m.at(283, 4, 1, (q) => vending(q, st)),
  coffee: (m, st) => m.at(298, 294, 1, (q) => coffeeShop(q, st, T)),
  press: (m, st) => turned(m, 53, 265, 1, (q) => pressShop(q, st, T)),
  cafe: (m, st) => turned(m, 4, 196, 1, (q) => cafeShop(q, st, T)),
  souvenirs: (m, st) => m.at(326, 4, 1, (q) => souvenirsShop(q, st, T)),

  // Duty free : des vitrines rétroéclairées autour d'un arbre de lumière
  dutyfree: (m, st) => m.at(196, 4, 1, (q) => {
    const w = [0, 24, 44, 54, 54, 54][st]!, h = [0, 14, 20, 20, 25, 25][st]!;
    const plinth = (x: number, y: number, k: number) => q.at(x, y, 0, (d) => { d.cyl('z', 0, 0, 4.4, 0, 5, M('#fffaf0', { tex: (_x, _y, z) => z < 1.2 ? jade : undefined })); d.cyl('z', 0, 0, 5, 5, 6, copper); for (let i = 0; i < 5; i++) { const a = i * 1.257 + k, c = ['#ff8fb8', '#ffd257', '#7fe3b8', '#7fd3e8', '#ff9d6b'][(i + k) % 5]!; d.box(cos(a) * 3 - .9, sin(a) * 3 - .9, 6, cos(a) * 3 + .9, sin(a) * 3 + .9, 8.4 + (i + k) % 3, M(c, { glow: c })); } });
    q.at(st === 1 ? 14 : 0, 0, 0, (d) => d.box(0, 0, 0, w, 2.4, h, shelves(w, h)));
    q.box(14, 7, 0, 27, 11, 7, { ...pearl, tex: (_x, _y, z, _nx, ny) => ny > .9 && z < 5 ? jade : ny > .9 ? copper.r : undefined }); q.box(13.4, 6.4, 7, 27.6, 11.6, 8.2, st >= 3 ? copper : C.white); q.box(22, 8, 8.2, 25.6, 9.4, 11.6, C.ink); q.at(16, 9, 8.2, (d) => perfume(d, '#7fe3b8', .42));
    if (st >= 2) { plinth(38, 14, 0); q.lamp(38, 16, 10, 24, [255, 230, 190], .8); }
    if (st >= 3) { plinth(6, 17, 2); plinth(49, 18, 1); q.box(-1, 4, 0, 55, 27, .4, mat('soft', '#a5e2c6')); label(q, 'DUTY FREE', 7, .6, h - 9, wide('DUTY FREE') + 6, 1, 10); }
    if (st >= 4) { // l'arbre de lumière
      q.at(38, 14, 6, (d) => { d.cyl('z', 0, 0, 1.2, 0, 15, copper); for (let i = 0; i < 7; i++) { const a = i * PI * 2 / 7, R = 7 + (i % 2) * 2; d.slab([[0, 0, 13], [cos(a - .3) * R, sin(a - .3) * R, 17 + (i % 3)], [cos(a + .3) * R, sin(a + .3) * R, 17 + (i % 3)]], [0, 0, 1], i & 1 ? goldL : M('#7fe3b8', { glow: '#a8ffd6' })); d.ell(cos(a) * R, sin(a) * R, 15.4 + (i % 3), 1, 1, 1.4, C.lampOn); } d.lamp(0, 5, 12, 36, [255, 226, 165], .9); });
      for (const x of [2, 52]) q.at(x, 25, 0, (d) => { d.cyl('z', 0, 0, 1.4, 0, 7, copper); d.at(0, 0, 7, (e) => perfume(e, x < 9 ? '#7fe3b8' : '#ff8fb8', .8)); });
    }
    if (st >= 5) {
      q.at(45, 6, 0, (d) => { d.box(-5, -3, 0, 5, 3, 3, C.white); d.at(0, 0, 3, (e) => perfume(e, '#ffb13d', 1.4)); });
      q.ext('x', [[1, 27], [15, 22.6], [15, 24.2], [1, 28.6]], -1, 55, M('#f7faf8', { tex: (x, _y, _z, _nx, ny, nz) => nz > .4 ? (mod(x, 9) < 4.5 ? jade : undefined) : ny > .4 ? gilt : undefined }));
      beads(q, Array.from({ length: 10 }, (_, i): [number, number, number] => [1 + i * 5.8, 15.4, 21.6]));
      q.at(14, 21, 0, (d) => { d.cyl('z', 0, 0, 2.6, 0, 4, copper); for (const [z, R] of [[4, 2.4], [6, 1.7], [8, 1]] as const) d.cyl('z', 0, 0, R, z, z + 1.8, M('#ffe9a8', { glow: '#fff0b8' })); });
    }
    q.lamp(27, 14, 15, 30 + st * 6, [255, 224, 180], .85);
  }),

  // Brasserie de l'aile gauche : la cuisine ouverte le long de la vitre
  restaurant: (m, st) => turned(m, 4, 288, 1, (q) => {
    q.box(14, 10, 0, 47, 14.6, 7.4, st >= 3 ? { ...main, tex: (x, _y, z, _nx, ny) => ny > .9 && z > 5.8 ? copper.r : ny > .9 && mod(x, 5) < .8 ? S(jade, -1) : undefined } : oak); q.box(13.4, 9.4, 7.4, 47.6, 15.2, 8.6, C.white);
    q.box(17, 11, 8.6, 21, 13, 12, C.steel); q.at(40, 12, 8.6, (d) => { d.cyl('z', 0, 0, 2.2, 0, .8, C.white); d.ell(0, 0, 1, 1.8, 1.8, 1.8, gold); });
    dine(q, 6, 22, .1, false, C.wood, st >= 3); if (st >= 2) dine(q, 54, 21, .1, false, st >= 3 ? seat : C.wood, st >= 3);
    if (st >= 2) { // mur de cuisine : four à bois, étagères
      q.box(8, 0, 0, 53, 2.4, 22, M('#f3e7d0', { tex: (x, _y, z, _nx, ny) => ny > .9 ? (z > 17 ? copper.r : mod(z, 3) < .7 || mod(x + (floor(z / 3) & 1) * 3, 6) < .7 ? S(ramp('#f3e7d0'), -1) : undefined) : undefined }));
      q.at(20, 2.4, 0, (d) => { d.ell(0, 0, 9, 8, 4.4, 8, M('#d97f52', { tex: (x, y, z) => y > 1 && hypot(x, (z - 9) * 1.2) < 3.6 ? (z < 9.6 ? ramp('#ffb13d', { glow: '#ffb347' }) : ramp('#ff6d3d', { glow: '#ff7a3d' })) : undefined })); d.box(-8, 0, 0, 8, 3.4, 5, C.woodD); d.cyl('z', 0, 0, 1.6, 16, 25, copper); d.lamp(0, 8, 8, 26, [255, 160, 90], .9); });
      for (const z of [9, 14]) { q.box(34, 2.4, z, 51, 5, z + 1, C.wood); for (let i = 0; i < 5; i++) q.box(35.4 + i * 3.2, 3, z + 1, 37 + i * 3.2, 4.4, z + 3 + (i % 3) * .7, [C.white, C.coral, C.teal, C.yellow, C.white][i]!); }
    }
    if (st >= 3) { dine(q, 22, 24, .1, false, seat); q.box(-2, 15.6, 0, 62, 30, .4, mat('soft', '#a5e2c6')); q.box(23, 1.6, 15, 37, 3.4, 28, sign('#ff6d57', '#fff6e8', 'fork', 23, 15, 14, 13)); }
    if (st >= 4) { q.ext('x', [[8, 24], [19, 20], [19, 21.6], [8, 25.6]], 10, 51, stripes('#0c9a70', '#f8f6f1', 4.6, 0, 'main')); for (const x of [16, 46]) q.box(x, 17.6, 0, x + 1, 18.6, 20, copper); for (const x of [14, 28, 42]) q.at(x, 17, 17, lamp); q.at(0, 14, 0, P.plant); q.at(61, 14, 0, P.plant); }
    if (st >= 5) { // la treille : guirlandes et vigne au-dessus des tables
      for (const x of [-1, 60]) q.box(x, 27, 0, x + 1.4, 28.4, 22, copper); q.box(-2, 27, 21, 62, 28.4, 23, oak);
      for (let x = 2; x < 62; x += 8) { q.box(x, 18, 22, x + 1.2, 28, 23.2, C.wood); q.ell(x + 4, 27.6, 22.4, 3.4, 1.8, 1.6, C.leaf); if (x % 3) q.ell(x + 3, 28.6, 20.4, 1.2, 1, 1.8, C.plum); }
      beads(q, Array.from({ length: 11 }, (_, i): [number, number, number] => [i * 5.9, 28.8, 19.6 - sin(mod(i, 5) / 5 * PI) * 1.4])); q.lamp(30, 24, 16, 46, [255, 214, 150], .8);
    }
    q.lamp(30, 20, 15, 34 + st * 4, [255, 214, 165], .85);
  }),

  // Le grand restaurant : une rotonde de verre, des nappes blanches, un chef et une couronne de lumière
  gourmet: (m, st) => m.at(G.x, G.y, 1, (q) => {
    const velvet = A('main', '#0b8060');
    if (st >= 2) q.cyl('z', 0, 0, 25, 0, .4, M('#0b8060', { ns: 1, hl: 0, tex: (x, y) => { const d = hypot(x, y); return d > 23 ? gilt : d > 21.6 ? undefined : abs(mod(atan2(y, x), PI / 4) - PI / 8) * d < .8 ? soft : d < 5 ? gilt : jade; } }));
    dine(q, -15, -12, .2, true, st >= 3 ? velvet : C.wood); dine(q, 16, 4, 1.4, true, st >= 3 ? velvet : C.wood);
    if (st >= 2) { dine(q, -14, 9, 1.2, true, st >= 3 ? velvet : C.wood); dine(q, 4, 17, .1, true, st >= 3 ? velvet : C.wood); }
    if (st >= 3) dine(q, 16, -15, .2, true, velvet);
    // desserte du chef : cloche d'argent, puis pièce montée
    q.box(2, -3, 0, 12, 2, 7, st >= 3 ? { ...pearl, tex: (_x, _y, z, _nx, ny) => ny > .9 && z > 5.4 ? gilt : ny > .9 && z < 1.4 ? jade : undefined } : oak); q.box(1.4, -3.6, 7, 12.6, 2.6, 8, C.white); q.at(4.6, -.4, 8, (d) => { d.cyl('z', 0, 0, 2.6, 0, .8, C.white); d.ell(0, 0, .8, 2.2, 2.2, 2.4, M('#dfe6ee')); d.ell(0, 0, 3.6, .6, .6, .6, gold); });
    if (st >= 2) q.at(9.6, -.4, 8, (d) => { for (const [z, R] of [[0, 2.2], [2, 1.6], [4, 1]] as const) d.cyl('z', 0, 0, R, z, z + 1.8, M('#ffe3ea')); d.ell(0, 0, 6.4, .8, .8, .8, C.red); });
    if (st >= 3) q.at(-3, 1, 0, (d) => { // piano à queue
      d.ext('z', [[-6, -3], [5, -3], [6, 0], [3, 4.4], [-6, 4.4]], 4, 7, C.ink); d.slab([[-6, -3, 7.4], [5, -3, 7.4], [3, 1, 13], [-6, 1, 13]], [0, .8, 0], C.ink); d.box(-8, -3, 4, -6, 4.4, 5.2, M('#fffaf0', { tex: (_x, y) => mod(y, 1.6) < .6 ? r.ink : undefined })); for (const [x, y] of [[-5, -2], [-5, 3.4], [4, -1]] as const) d.box(x, y, 0, x + 1, y + 1, 4, C.ink); });
    // la couronne : arcs de cuivre, puis verrière
    if (st >= 3) for (let i = 0; i < 8; i++) { const a = i * PI / 4 + .2, n = 7; for (let k = 0; k < n; k++) { const f = (t: number): [number, number, number] => [cos(a) * (G.r + .4) * cos(t * PI / 2 * .8), sin(a) * (G.r + .4) * cos(t * PI / 2 * .8), 30 + 17 * sin(t * PI / 2 * .8)], [p, e] = [f(k / n), f((k + 1) / n)]; q.slab([p, e, [e[0], e[1], e[2] + 1.8], [p[0], p[1], p[2] + 1.8]], abs(cos(a)) > abs(sin(a)) ? [0, 1.2, 0] : [1.2, 0, 0], st >= 5 ? goldL : copper); } }
    if (st >= 3) { q.tube('z', 0, 0, 10, 45, 48, M('#f7faf8', { ns: 1, tex: (_x, _y, z) => z < 46 ? copper.r : jade }), () => true); q.at(0, 0, 21, (d) => { d.box(-.3, -.3, 4, .3, .3, 25, C.steel); chandelier(d, 0, 1); d.lamp(0, 6, 0, 50, [255, 222, 160], .9); }); }
    if (st >= 4) { // verrière en feuilles à l'arrière, guirlande au bord, orangers
      q.dome(0, 0, 30, G.r, G.r, 18, M('#b2ebd8', { ns: 1, u: 1, o: 0, tex: (x, y, z) => mod(atan2(y, x) + .2 + z * .02, PI / 8) < .05 ? r.white : mod(x - y + z, 27) < 5 ? paneL : S(pane, 1) }), (x, y, z) => z > 30.6 && z < 45 && x + y < -8);
      beads(q, Array.from({ length: 14 }, (_, i): [number, number, number] => { const a = -.7 + i * .23; return [cos(a) * (G.r + 1.4), sin(a) * (G.r + 1.4), 27]; }));
      for (const a of [-.35, 1.95]) q.at(cos(a) * 24, sin(a) * 24, 0, (d) => { d.box(-2.4, -2.4, 0, 2.4, 2.4, 4, copper); d.cyl('z', 0, 0, .7, 4, 9, C.woodD); d.ell(0, 0, 12, 3.6, 3.6, 3.8, C.leaf); for (let i = 0; i < 4; i++) d.ell(cos(i * 1.7) * 3, sin(i * 1.7) * 3, 11 + (i % 3), .9, .9, .9, C.yellow); });
    }
    if (st >= 5) { // trois étoiles au sommet, et la fontaine de cristal
      q.at(0, 0, 48, (d) => { for (const s of [-1, 0, 1]) d.at(...at(s * 12, 5), s ? 0 : 3, (e) => { face(e, -.6, .6, -.4, .4, 0, 4, C.steel); const p = (k: number, R: number): [number, number, number] => [...at(cos(k * PI / 5 + PI / 2) * R, 0), 9 + sin(k * PI / 5 + PI / 2) * R]; for (let k = 0; k < 10; k += 2) { e.slab([p(k, 5.6), p(k + 1, 2.4), [...at(0, 0), 9], p(k - 1, 2.4)], [1.6, 1.6, 0], M('#ffd257', { glow: '#ffe07a' })); } e.lamp(3, 3, 8, 26, [255, 222, 130], .8); }); });
      for (let i = 0; i < 12; i++) { const a = i * PI / 6; q.ell(cos(a) * 10.4, sin(a) * 10.4, 48.6, 1, 1, 1, C.lampOn); }
    }
    q.lamp(4, 4, 14, 40 + st * 4, [255, 220, 170], .85);
  }),

  // L'hôtel : une auberge de deux étages qui devient une tour à terrasses
  hotel: (m, st) => {
    const rooms = (seed: number, balcony: boolean): Tex => (x, y, z, nx, ny, nz) => {
      if (nz > .9) return undefined;
      const u = nx > .9 ? y : x, k = mod(z, 9), c = mod(u, 8), on = hash(floor(u / 8) + seed, floor(z / 9) * 5 + (nx > .9 ? 50 : 0));
      if (k < 1.4) return balcony ? jade : S(r.white, -1);
      if (balcony && k < 4 && c > .8) return paneL;
      return c > 1.4 && c < 6.8 && k > 2.4 && k < 7.6 ? (c > 3.8 && c < 4.4 ? r.white : on > .74 ? ramp('#8fc4d8', { glow: '#3f6a86' }) : on > .4 ? ramp('#a3d8e4', { glow: '#ffd68c' }) : ramp('#a3d8e4', { glow: '#ffb765' })) : undefined;
    };
    const wall = (seed: number, balcony = st >= 3) => M('#fbf8f1', { tex: rooms(seed, balcony) }), block = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, seed: number) => { m.box(x0, y0, z0, x1, y1, z1, wall(seed)); m.box(x0 - 1, y0 - 1, z1, x1 + 1, y1 + 1, z1 + 2, st >= 3 ? M('#f7faf8', { tex: (_x, _y, _z, _nx, _ny, nz) => nz < .9 ? copper.r : undefined }) : main); };
    const h = [0, 20, 38, 47, 56, 56][st]!, [y0, y1] = [138, 172];
    block(396, y0, st >= 2 ? 434 : 424, y1, 0, h, 3);
    // rez-de-chaussée : hall vitré, et l'auvent de l'entrée
    m.box(396, y1, 0, st >= 2 ? 434 : 424, y1 + .8, 11, M('#fbf8f1', { glow: '#ffe0a8', tex: (x, _y, z) => z > 9.6 ? copper.r : z < 1.2 ? deep : x > 400 && x < 412 ? (x < 401 || x > 411 || abs(x - 406) < .6 || z > 8.6 ? gilt : ramp('#ffe3ae', { glow: '#ffe7b0' })) : mod(x, 7) < 1 ? r.white : ramp('#bfe6e4', { glow: '#ffd893' }) }));
    for (const x of [396.6, 414]) m.box(x, y1 + 9, 0, x + 1.4, y1 + 10.4, 12, copper);
    m.box(396.6, y1 + .8, 12, 415.4, y1 + 11, 14.4, M('#f7faf8', { tex: (x, _y, _z, _nx, ny, nz) => ny > .9 ? jade : nz > .9 && mod(x, 6) > 1.4 ? paneL : undefined })); m.box(400, y1 + 1, .1, 412, y1 + 13, .5, mat('main', '#0c9a70')); m.lamp(406, y1 + 8, 9, 34, [255, 222, 160], .95);
    if (st <= 2) label(m, 'HOTEL', 396, y1 + 11, 14.4, wide('HOTEL') + 6);
    if (st >= 2) { block(434, y0 + 6, 460, y1 - 4, 0, st >= 3 ? [0, 0, 0, 65, 83, 83][st]! : 29, 9); for (const x of [420, 430]) m.at(x, y1 + 4, 0, (q) => { q.box(-2, -2, 0, 2, 2, 3, copper); q.ell(0, 0, 6, 2.8, 2.8, 4, C.leaf); }); }
    // la cour : jardin, puis piscine et parasols
    m.at(424, 214, 0, (q) => {
      if (st >= 2) q.cyl('z', 0, 0, st >= 4 ? 24 : 14, 0, .5, M('#f7efe0', { ns: 1, tex: (x, y) => { const d = hypot(x, y), R = st >= 4 ? 24 : 14; return d > R - 1.6 ? r.white : st >= 4 ? (hypot(x / 1.3, y) < 12.6 ? (hypot(x / 1.3, y) > 11.2 ? r.white : hash(floor(x / 4), floor(y)) > .84 ? ramp('#a8ecf6', { glow: '#a0f2ff' }) : ramp('#5cc9ec', { glow: '#4fc8f5' })) : mod(x, 5) < .8 ? timberD : timber) : mod(atan2(y, x) * 6, 2) < 1 ? soft : undefined; } }));
      if (st === 2 || st === 3) { q.cyl('z', 0, 0, 6, 0, 2.4, M('#f7faf8', { tex: (x, y, _z, _nx, _ny, nz) => nz > .9 && hypot(x, y) < 4.8 ? ramp('#8fdcf5', { glow: '#7fd8ff' }) : undefined })); q.cyl('z', 0, 0, 1.2, 2.4, 6, C.white); q.ell(0, 0, 7.4, 2, 2, 3, M('#e4f7fd', { o: 0, glow: '#c8f0ff' })); }
      if (st >= 4) { q.lamp(0, 0, 3, 40, [120, 225, 250], .9); for (const [x, y, c] of [[-20, -6, '#0c9a70'], [-14, 15, '#ff8a4d'], [19, 8, '#ffc93a']] as const) q.at(x, y, 0, (d) => { d.cyl('z', 0, 0, .5, 0, 11, C.dark); d.ell(0, 0, 9.4, 5.6, 5.6, 3.6, M(c, { hl: 0, tex: (a, b, z) => z < 9.6 ? S(ramp(c), -1) : mod(atan2(b, a) / PI * 4, 2) < 1 ? r.white : undefined })); d.box(4, 1, 0, 7, 8, 2, C.white); }); }
      if (st >= 3) for (const [x, y] of [[-30, 12], [26, -23], [31, 4], [-34, -9]] as const) q.at(x, y, 0, (d) => palm(d, st >= 4 ? 1.1 : .9));
    });
    if (st >= 3) { // terrasse plantée sur l'aile basse
      for (const x of [401, 411, 421]) m.at(x, 168, h + 2, (q) => { q.box(-3.4, -1.6, 0, 3.4, 1.6, 2, copper); q.ell(0, 0, 3.4, 3.2, 1.8, 2.4, C.leaf); });
      m.box(396, y1 - 1, h + 2, 434, y1, h + 6, M('#b2ebd8', { ns: 1, tex: (x, _y, z) => z > h + 5 ? r.white : mod(x, 6) < 1 ? r.white : undefined }));
      m.at(399, y1 + .4, 12, (q) => { const k = st >= 4 ? 5 : 4; [...'HOTEL'].forEach((c, i) => q.at(st >= 4 ? 25 : 25, 0, (4 - i) * (k + 2.4) + 4, (d) => d.box(0, 0, 0, 7, 2, k + 2.4, { ...lit, tex: (x, _y, z, _nx, ny) => ny > .9 ? (x < .7 || x > 6.3 ? gilt : text(c, (7 - wide(c)) / 2, 1.2, cream)(x, z)) : undefined }))); });
    }
    if (st >= 4) { m.at(405, 154, h + 2, (q) => { P.table(q); q.at(10, 3, 0, (d) => P.table(d)); q.at(4, 2, 0, (d) => { d.cyl('z', 0, 0, .5, 0, 11, C.dark); d.ell(0, 0, 9.4, 5.6, 5.6, 3.6, M('#ff8a4d', { hl: 0, tex: (a, b, z) => z < 9.6 ? S(ramp('#ff8a4d'), -1) : mod(atan2(b, a) / PI * 4, 2) < 1 ? r.white : undefined })); }); q.lamp(6, 4, 8, 30, [255, 214, 150], .8); }); for (let z = 27; z < 80; z += 18) m.box(460, 150, z, 463, 162, z + 4, M('#0c9a70', { tex: (_x, y, k) => k > z + 2.6 ? copper.r : mod(y, 3) < 1 ? soft : undefined })); }
    if (st >= 5) { // le bar du ciel : verre, couronne dorée, arbre
      m.box(436, y0 + 8, 85, 458, y1 - 6, 95, M('#b2ebd8', { glow: '#ffe0a0', ns: 1, tex: (x, y, z, nx, _ny, nz) => nz > .9 ? undefined : z < 86.4 || mod(nx > .9 ? y : x, 5) < 1 ? r.white : undefined }));
      m.box(432, y0 + 4, 95, 462, y1 - 2, 97.6, M('#f7faf8', { tex: (x, y, _z, _nx, _ny, nz) => nz < .9 ? gilt : abs(x - 447) + abs(y - 155) < 13 ? soft : undefined })); m.at(447, 154, 97.6, (q) => { q.cyl('z', 0, 0, 5, 0, 2, copper); q.at(0, 0, 1, (d) => P.tree(d, .8, 3)); });
      beads(m, [...Array.from({ length: 6 }, (_, i): [number, number, number] => [434 + i * 5.4, 170.6, 95]), ...Array.from({ length: 6 }, (_, i): [number, number, number] => [462.6, 145 + i * 5, 95])]); m.lamp(450, 172, 88, 40, [255, 220, 150], .9);
      beads(m, Array.from({ length: 7 }, (_, i): [number, number, number] => [396 + i * 6.4, y1 + .6, h + 6.6]));
      m.lamp(424, 190, 20, 60, [255, 226, 180], .5);
    }
    m.lamp(420, 186, 12, 40, [255, 224, 175], .7);
  },

  tourism: (m, st) => stands('tourism').forEach((s) => tourismGear(m, st, s, T)),
  turboprop: (m, st) => stands('turboprop').forEach((s) => turbopropGear(m, st, s, T)),
  jet: (m, st) => stands('jet').forEach((s) => jetGear(m, st, s, T)),
  // L'équipe travaille du côté de la passerelle, là où le toit ne la cache pas
  widebody: (m, st) => stands('widebody').forEach((s) => {
    // places données pour un poste de droite ; à gauche, x et y s'échangent
    const right = s.x > s.y, [sx, sy] = right ? [s.x, s.y] : [s.y, s.x], put = (x: number, y: number, f: (q: Model) => void, z = 0) => (right ? m.at(sx + x, sy + y, z, f) : m.at(sy + y, sx + x, z, f)), flat = (x0: number, b0: number, x1: number, b1: number, k: Mat) => (right ? m.box(sx + x0, sy + b0, 0, sx + x1, sy + b1, .4, k) : m.box(sy + b0, sx + x0, 0, sy + b1, sx + x1, .4, k));
    for (const [x, y] of [[38, -18], [70, -6], [64, -31]] as const) put(x, y, P.cone);
    put(46, -8, (q) => { q.box(-5, -3, 1, 6, 3, 7, copper); q.box(-5, -3, 7, 0, 3, 9.4, C.ink); for (const a of [-3, 4]) for (const b of [-3, 3]) q.cyl('y', a, 1.6, 1.6, b - .4, b + .4, C.rubber); });
    if (st >= 2) { flat(38, -32, 70, -4, M('#cdd8d6', { ns: 1, hl: 0, o: 0, tex: (x, y) => mod(x + y, 8) < 1.2 ? r.yellow : undefined })); put(62, -12, (q) => crate(q, 0, 0, main)); put(62, -24, (q) => crate(q, 0, 0, C.coral)); }
    if (st >= 3) { put(46, -20, (q) => lift(q, 13)); put(62, 0, (q) => crate(q, 0, 0, seat)); }
    if (st >= 4) { if (right) put(66, -46, (q) => tank(q, main)); else if (s.y > 250) put(66, -46, (q) => copy(q, small('#ffc93a', jade), 0, 0)); put(69, -22, (q) => mast(q, 40)); put(36, -40, (q) => mast(q, 34)); }
    if (st >= 5) { [C.coral, gold, main, copper].forEach((c, i) => put(37 + i * 11, 1 - .4 * i, (q) => flag(q, 0, 0, c, 30))); lights(m, s, 20, -74, 30); }
  }),
  // Le très gros-porteur : deux camions-élévateurs, un pour chaque pont, et tout un convoi
  superjumbo: (m, st) => stands('superjumbo').forEach((s) => {
    const side = s.x > s.y ? 1 : -1, u0 = s.x - s.y, v0 = (s.x + s.y) / 2, put = (u: number, v: number, f: (q: Model) => void) => m.at(...at(u0 + side * u, v0 + v), 0, f);
    for (const [u, v] of [[26, 40], [72, 6], [48, 18]] as const) put(u, v, P.cone);
    put(27, 27, (q) => { q.box(-5, -3, 1, 6, 3, 7, copper); q.box(-5, -3, 7, 0, 3, 9.4, C.ink); for (const a of [-3, 4]) for (const b of [-3, 3]) q.cyl('y', a, 1.6, 1.6, b - .4, b + .4, C.rubber); });
    if (st >= 2) { put(54, 22, (q) => { face(q, -20, 20, -11, 11, 0, .4, M('#cdd8d6', { ns: 1, hl: 0, o: 0, tex: (x, y) => mod(x, 8) < 1.2 || mod(y, 8) < 1.2 ? r.yellow : undefined })); }); put(42, 17, (q) => crate(q, 0, 0, main)); put(54, 13, (q) => crate(q, 0, 0, C.coral)); put(68, 26, (q) => crate(q, 0, 0, seat)); }
    if (st >= 3) { put(54, 27, (q) => lift(q, 20)); put(38, 32, (q) => crate(q, 0, 0, C.blue)); }
    if (st >= 4) { put(67, 13, (q) => tank(q, main)); put(68, 34, (q) => copy(q, small('#ffc93a', jade), 0, 0)); put(28, 46, (q) => mast(q, 46)); put(82, 12, (q) => mast(q, 40)); }
    if (st >= 5) { [C.coral, gold, main, copper, C.yellow].forEach((c, i) => put(36 + i * 11, 45 - i, (q) => flag(q, 0, 0, c, 34))); lights(m, s, 24, -78, 40); lights(m, s, 20, -78, 40, '#7dffd0'); }
  }),
};

/** camion-élévateur : la cabine montée sur ciseaux, plus haut pour le pont supérieur */
function lift(q: Model, z: number): void {
  q.box(-10, -4.4, 2, 10, 4.4, 4.4, C.dark); for (const x of [-6, 6]) for (const b of [-4.4, 4.4]) q.cyl('y', x, 2.2, 2.2, b - .5, b + .5, C.rubber);
  for (const [a, b] of [[-7, 5], [5, -7]] as const) q.ext('y', [[a, 4.4], [a + 2, 4.4], [b + 2, z], [b, z]], -3, 3, C.steel);
  q.box(-10, -4.4, z, 4, 4.4, z + 10, { ...pearl, tex: (x, _y, h, nx, ny) => ny > .9 && h > z + 3 && h < z + 7 ? jade : nx > .9 && h > z + 2 && abs(x) > 0 ? r.steel : undefined }); q.box(5, -4.4, 4.4, 10, 4.4, 11, { ...main, tex: (_x, _y, h, _nx, _ny, nz) => nz < .9 && h > 7 && h < 10 ? r.dglass : undefined });
}
/** deux lignes de balises au sol, de chaque côté du poste */
function lights(m: Model, s: StandPlan, off: number, from: number, to: number, c = '#ffd257'): void {
  const k = Math.SQRT1_2, p = (a: number, w: number): [number, number] => [(a + w) * k, (a - w) * k];
  for (const o of [-off, off]) for (let a = from; a < to; a += 11) m.at(s.x, s.y, 0, (q) => q.ext('z', [p(a, o - .8), p(a + 7, o - .8), p(a + 7, o + .8), p(a, o + .8)], 0, .4, neon(c)));
}
void BOTTLES; void tone;

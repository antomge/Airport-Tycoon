import { hash, M, Model, ramp, S } from '../engine.ts';
import { G } from '../ground.ts';
import { C, mod, P, r } from '../props.ts';

/** La côte, au-delà de la piste de l'international : plage, port de plaisance, paquebot, phare et ville au loin. */
const { abs, sin, cos, PI, floor, hypot, atan2 } = Math;
const sand = ramp('#f3dfae'), sandD = ramp('#e8cf98'), foam = ramp('#ffffff'), seas = ['#93e6e2', '#6fd2ea', '#58bdf0', '#4babe8'].map((c) => ramp(c)), glint = ramp('#a6e2f8'), rock = ramp('#b9b3c4');
const lit = ramp('#8fb4d8', { glow: '#ffd68c' }), dim = ramp('#86aacf', { glow: '#3a4a78' });

/** trait de côte ; la presqu'île de la ville avance à droite */
export const shore = (x: number): number => -246 - 9 * sin(x * .017 + 1) - 5 * sin(x * .041) - 84 / (1 + Math.exp((178 - x) / 9));
export function sea(x: number, y: number): number | undefined {
  const d = shore(x) - y, h = hash(floor(x / 5), floor(y / 2));
  if (d < -11) return undefined;
  if (d < 0) return x > 172 ? (d < -9 ? S(r.steel, 1) : r.steel) : h > .93 ? sandD : d < -9.6 ? sandD : sand;
  const isle = hypot((x - 40) / 1.5, y + 408);
  if (isle < 15) return isle < 11 ? sand : isle < 13.4 ? sandD : foam;
  if (isle < 24) return seas[0]!;
  if (d < 1.6 || (d > 5 && d < 6.2 && mod(x + 7 * sin(y), 23) < 15)) return foam;
  return h > .955 ? glint : seas[d < 15 ? 0 : d < 38 ? 1 : d < 95 ? 2 : 3]!;
}

/** les rues de la ville : une route longe la piste et sort de la carte, deux rues la rejoignent */
export function town(x: number, y: number): number | undefined {
  if (x < 186 || y > -224) return undefined;
  const coastRoad = y > -236, main = y > -287 && y < -276, across = x > 220.6 && x < 229.6 && y < -230, side = x < 194 && y < -230 && y > -287;
  if (coastRoad || main || across || side) {
    if (y > -225.4 || coastRoad && x < 187.4) return G.side;
    const line = coastRoad ? abs(y + 230) < .5 && mod(x, 12) < 6 : main && abs(y + 281.5) < .5 && mod(x, 10) < 5 && !across;
    return line && !(across || side) ? G.white : G.road;
  }
  return mod(x, 10) < 1 || mod(y, 10) < 1 ? S(G.side, -1) : G.side;
}

/** palmier : tronc penché, palmes retombantes */
const frond = M('#4fb863', { hl: 0, tex: (x, y) => mod(x + y, 2.6) < .9 ? S(ramp('#4fb863'), -1) : undefined }), frondL = M('#7fd069', { hl: 0 });
export function palm(m: Model, s = 1): void {
  for (let i = 0; i < 5; i++) m.cyl('z', i * i * .16, 0, (1.3 - i * .12) * s, i * 4.4 * s, (i + 1) * 4.4 * s, i & 1 ? C.wood : C.woodD);
  m.at(2.6, 0, 22 * s, (q) => {
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { q.ell(a * 3.6 * s, b * 3.6 * s, 1, (a ? 4.4 : 1.7) * s, (b ? 4.4 : 1.7) * s, 1.5 * s, frondL); q.ell(a * 7.4 * s, b * 7.4 * s, -1.4, (a ? 2.8 : 1.5) * s, (b ? 2.8 : 1.5) * s, 1.9 * s, frond); }
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) q.ell(a * 3.8 * s, b * 3.8 * s, -.6, 2.6 * s, 2.6 * s, 1.7 * s, frond);
    q.ell(0, 0, .4, 2, 2, 1.8, frond); q.ell(1.4, 1.4, -1.6, 1.1, 1.1, 1.1, C.woodD);
  });
}

export function sailboat(m: Model, c: string): void {
  m.ext('z', [[-8, -2.4], [5, -2.4], [9.4, 0], [5, 2.4], [-8, 2.4]], 0, 2.6, M('#fbfaff', { tex: (_x, _y, z, _nx, _ny, nz) => nz > .9 ? C.wood.r : z < 1 ? ramp(c) : undefined }));
  m.box(-.4, -.3, 2.6, .4, .3, 25, C.steel);
  m.ext('y', [[-.8, 4], [-.8, 24], [-8, 4.6]], -.4, .4, M('#fbfaff')); m.ext('y', [[1, 4], [1, 21], [8, 4]], -.4, .4, M(c, { tex: (_x, _y, z) => mod(z, 6) < 2.4 ? r.white : undefined }));
}
export function motorboat(m: Model, c: string): void {
  m.ext('z', [[-7, -2.6], [4, -2.6], [8.4, 0], [4, 2.6], [-7, 2.6]], 0, 3, M('#fbfaff', { tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z < 1.4 ? ramp(c) : undefined }));
  m.box(-4, -1.8, 3, 2, 1.8, 5.6, M('#fbfaff', { tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 3.8 ? r.dglass : undefined }));
}
/** paquebot : la seule chose plus grande que les gros-porteurs */
function liner(m: Model): void {
  const deckTex = (w: number, d: number) => M('#fbfaff', { tex: (x, y, z, nx, ny, nz) => nz > .9 ? (abs(x) > w - 2 || abs(y) > d - 1.6 ? undefined : C.wood.r) : mod(z, 5) > 1.6 && mod(z, 5) < 4 && mod(nx > .9 ? y : x, 4) < 2.6 && (ny > .9 || nx > .9) ? lit : undefined });
  m.ext('z', [[-60, -11], [44, -11], [66, 0], [44, 11], [-60, 11]], 0, 12, M('#2f4d8f', { tex: (x, y, z, _nx, _ny, nz) => nz > .9 ? (abs(y) > 9.4 ? r.white : C.wood.r) : z < 2.4 ? r.coral : z > 9.6 ? r.white : mod(x, 7) < 1.4 && z > 6 && z < 8 ? lit : undefined }));
  m.box(-50, -9, 12, 40, 9, 22, deckTex(90, 9)); m.box(-44, -7.6, 22, 32, 7.6, 32, deckTex(76, 7.6)); m.box(-30, -6, 32, 22, 6, 37, deckTex(52, 6));
  for (const x of [-14, 4]) { m.ext('y', [[x - 5, 37], [x + 5, 37], [x + 2, 51], [x - 7, 51]], -3.4, 3.4, M('#ff6d57', { tex: (_x, _y, z) => z > 47 ? r.ink : z > 42 && z < 44.4 ? r.white : undefined })); }
  m.box(20, -5, 22, 34, 5, 29, M('#fbfaff', { tex: (_x, _y, z, _nx, _ny, nz) => nz < .9 && z > 24.6 && z < 27.6 ? r.dglass : undefined }));
  for (const x of [-40, -28, -16, -4, 8, 20]) m.ell(x, 9.6, 14, 3, 1.4, 1.4, C.coral);
  m.cyl('z', -38, 0, 4.4, 32, 32.8, M('#7cc8f2', { glow: '#8fdcff' })); m.lamp(0, 14, 10, 60, [255, 220, 160], .8);
}

function island(m: Model): void {
  for (const [x, y, s] of [[-14, 4, 5], [15, -3, 6], [6, 8, 4]] as const) m.ell(x, y, 0, s, s * .8, s * .7, M('#b9b3c4', { tex: (a, b) => hash(floor(a / 2), floor(b / 2)) > .7 ? S(rock, -1) : undefined }));
  m.cyl('z', 0, 0, 8, 0, 4, M('#cfc9d8')); m.cyl('z', 0, 0, 5.2, 4, 18, C.white); m.cyl('z', 0, 0, 4.6, 18, 32, M('#f8f6f1', { tex: (_x, _y, z) => mod(z - 18, 9.4) < 4.7 ? C.red.r : undefined })); m.cyl('z', 0, 0, 5.4, 32, 33.4, C.ink);
  m.cyl('z', 0, 0, 3.2, 33.4, 38, M('#ffe9a8', { glow: '#fff3c0', tex: (x, y) => mod(atan2(y, x) * 3, 2) < .3 ? r.ink : undefined })); m.ell(0, 0, 38, 4, 4, 3.4, C.red); m.lamp(0, 0, 36, 60, [255, 235, 170], 1);
  m.at(-9, -4, 0, (q) => palm(q, .8)); m.at(12, 5, 0, (q) => palm(q, .7));
}

/** la ville sur sa presqu'île : quelques grandes tours, chacune sa silhouette */
function skyline(m: Model): void {
  const face = (c: string, seed: number, w = 4, style = 0): Parameters<typeof M>[1] => ({ tex: (x, y, z, nx, ny, nz) => {
    if (nz > .75) return undefined;
    const u = nx > .9 ? y : ny > .9 ? x : atan2(y, x) * 12, on = hash(floor(u / w) + seed, floor(z / 5) * 3 + (nx > .9 ? 40 : 0)) > .45 ? lit : dim;
    return z < 4 ? undefined : style ? (mod(z, 5) > 1.7 ? on : undefined) : mod(u, w) > 1.4 && mod(z, 5) > 1.7 ? on : z < 5 ? ramp(c) : undefined;
  } });
  const t = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  t(204, -300, (q) => { q.box(-13, -13, 0, 13, 13, 58, M('#c7d6ee', face('#c7d6ee', 3, 4, 1))); q.box(-10, -10, 58, 10, 10, 78, M('#d9e4f5', face('#d9e4f5', 5, 4, 1))); q.box(-6, -6, 78, 6, 6, 90, M('#e9eff9', face('#e9eff9', 8))); q.box(-.6, -.6, 90, .6, .6, 108, C.steel); q.ell(0, 0, 108, 1.4, 1.4, 1.4, C.red); });
  t(246, -304, (q) => { q.cyl('z', 0, 0, 13, 0, 82, M('#b9cdf0', face('#b9cdf0', 11, 4, 1))); q.cyl('z', 0, 0, 14.4, 82, 85, C.white); q.ell(0, 0, 85, 11, 11, 9, M('#a9def4', { glow: '#8fc4ff' })); });
  t(286, -304, (q) => { for (const y of [-13, 9]) q.box(-10, y - 8, 0, 10, y + 8, y < 0 ? 74 : 62, M('#efe0d0', face('#efe0d0', 17 + y))); q.box(-6, -6, 38, 6, 2, 44, M('#a9def4', { glow: '#ffd68c' })); });
  t(208, -262, (q) => q.box(-12, -9, 0, 12, 9, 30, M('#e9d3dc', face('#e9d3dc', 21)))); t(242, -265, (q) => { q.box(-12, -11, 0, 12, 11, 44, M('#dcd6f2', face('#dcd6f2', 24, 4, 1))); q.box(-7, -7, 44, 7, 7, 48, C.steel); }); t(278, -262, (q) => q.box(-14, -9, 0, 14, 9, 26, M('#f1e6cf', face('#f1e6cf', 29))));
  t(320, -262, (q) => q.box(-13, -13, 0, 13, 13, 52, M('#cfe0ea', face('#cfe0ea', 31)))); t(224, -338, (q) => q.box(-14, -10, 0, 14, 10, 40, M('#e2dcec', face('#e2dcec', 35)))); t(270, -340, (q) => q.box(-12, -10, 0, 12, 10, 66, M('#d2ddf2', face('#d2ddf2', 37, 4, 1))));
  for (const [x, y] of [[199, -272], [214, -245], [260, -245], [298, -246], [190, -318], [188, -296]] as const) t(x, y, (q) => palm(q, .8));
}

export function coast(m: Model): void {
  const at = (x: number, y: number, f: (q: Model) => void) => m.at(x, y, 0, f);
  // parasols et serviettes, là où la plage est large
  for (let i = 0; i < 17; i++) {
    const x = -470 + i * 37 + hash(i, 3) * 12, y = shore(x) + 5.4;
    if (x > 160 || (x > -150 && x < -96)) continue;
    const c = ['#ff6d57', '#7a5cf0', '#1fb3a7', '#ffc93a'][i % 4]!;
    at(x, y, (q) => { q.cyl('z', 0, 0, .4, 0, 7, C.white); q.ell(0, 0, 6.4, 5, 5, 2.8, M(c, { hl: 0, tex: (a, b, z) => z < 6.8 ? S(ramp(c), -1) : mod(atan2(b, a) / PI * 4, 2) < 1 ? r.white : undefined })); q.box(5, -1, 0, 11, 1.6, .5, M(c, { ns: 1, tex: (a) => mod(a, 3) < 1 ? r.white : undefined })); });
  }
  for (const x of [-486, -440, -398, -344, -300, -262, -222, -176, -70, -28, 10, 52, 92, 134]) at(x, shore(x) + 14, (q) => palm(q, .85 + hash(x, 5) * .3));
  // port de plaisance : un long ponton, des catways et des bateaux
  at(-122, shore(-122) + 8, (q) => {
    const wood = M('#e0a468', { tex: (_x, y) => mod(y, 4) < 1 ? S(C.wood.r, -1) : undefined });
    q.box(-3, -74, 1, 3, 0, 2.4, wood); for (const y of [-26, -48, -70]) q.box(-26, y - 1.4, 1, 26, y + 1.4, 2.2, wood);
    for (let y = -72; y < 0; y += 12) for (const x of [-3.4, 2.4]) q.box(x, y, 0, x + 1, y + 1, 4.4, C.woodD);
    q.at(-15, -33, 0, (b) => motorboat(b, '#ff6d57')); q.at(15, -33, 0, (b) => sailboat(b, '#7a5cf0')); q.at(-15, -55, 0, (b) => sailboat(b, '#ffc93a')); q.at(15, -55, 0, (b) => motorboat(b, '#1fb3a7')); q.at(-15, -77, 0, (b) => sailboat(b, '#4b93e6')); q.at(15, -77, 0, (b) => motorboat(b, '#8c5bb5'));
    q.at(0, 0, 0, (b) => P.lamp(b, 14));
  });
  at(-20, -352, liner);
  at(40, -408, island);
  for (const [x, y, c] of [[-250, -330, '#ff6d57'], [-330, -300, '#4b93e6'], [120, -330, '#ffc93a'], [90, -292, '#ff9fb0'], [-190, -392, '#1fb3a7'], [150, -420, '#ff6d57'], [-60, -292, '#7a5cf0']] as const) at(x, y, (q) => sailboat(q, c));
  skyline(m);
}
void cos;

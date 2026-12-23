import { hash, M, Model, ramp, S, type Mat } from './engine.ts';
import { at, face, front } from './kit-hub.ts';
import { metroCar } from './metro.ts';
import { plane, PLANES } from './planes.ts';
import { C, mod, r, sign, stripes } from './props.ts';

const { abs, floor, hypot, PI, cos, sin } = Math;
const build = (f: (m: Model) => void) => { const m = new Model(); f(m); return m; };
/** plaque de face : un contour convexe donné comme à l'écran (u, z), épais de `d` */
const plate = (m: Model, pts: [number, number][], v: number, d: number, mt: Mat) => m.slab(pts.map(([u, z]): [number, number, number] => [...at(u, v), z]), [d, d, 0], mt);
/** matière franche : une plaque de face est à contre-jour, on la remonte d'un ton */
const flat = (hex: string): Mat => M(hex, { tex: (_x, _y, _z, nx, ny) => nx + ny > 1.3 ? S(ramp(hex), 1) : undefined });
/** flèche verte vers le haut : « ça s'améliore tout seul » */
const rise = (m: Model, u: number, z: number, k: number, v = 12) => { const edge = flat('#ffffff'), g = flat('#35c463'); for (const [e, w, mt] of [[1.3, v, edge], [0, v + 1, g]] as const) { plate(m, [[u - 5.4 * k - e * 1.6, z + 6 * k - e], [u + 5.4 * k + e * 1.6, z + 6 * k - e], [u, z + 12 * k + e * 1.3]], w, 2, mt); plate(m, [[u - 2.2 * k - e, z - e], [u + 2.2 * k + e, z - e], [u + 2.2 * k + e, z + 6.4 * k], [u - 2.2 * k - e, z + 6.4 * k]], w, 2, mt); } };
const goldD = M('#efa52c'), glove = M('#fbfaf6');

/** Icônes du grand hub, du pilote automatique et des réglages. */
export const HUB_ICONS: Record<string, () => Model> = {
  train: () => build((m) => { m.at(0, 0, 2.4, (q) => metroCar(1, 2, q)); m.box(-14, -7, 0, 18, 7, 2.4, M('#dfe6e6', { tex: (_x, y, _z, _nx, _ny, nz) => nz > .9 && abs(abs(y) - 3) < .8 ? r.dark : nz < .9 ? ramp('#0c9a70') : undefined })); }),
  // la toque du chef et son étoile
  gourmet: () => build((m) => {
    const cloth = M('#fdfbf6', { hl: 0 }); m.cyl('z', 0, 0, 7.4, 0, 9, M('#fdfbf6', { tex: (_x, _y, z) => z < 3 ? ramp('#0c9a70') : undefined }));
    for (const [x, y, z, R] of [[0, 0, 15, 8], [7, -3, 13, 5.6], [-3, 7, 13, 5.6], [6, 5, 13.4, 5.2], [-6, -5, 14, 5.6], [0, 0, 19, 6]] as const) m.ell(x, y, z, R, R, R * .84, cloth);
    const p = (i: number, R: number): [number, number] => [cos(i * PI / 5 + PI / 2) * R, 5.4 + sin(i * PI / 5 + PI / 2) * R]; for (let i = 0; i < 10; i += 2) plate(m, [p(i, 6.6), p(i + 1, 2.8), [0, 5.4], p(i - 1, 2.8)], 8, 1.6, flat('#ffc93a'));
  }),
  // une tour de chambres, son auvent et ses étoiles
  hotel: () => build((m) => {
    const rooms = (seed: number) => M('#fbf6ea', { tex: (x, y, z, nx, ny, nz) => { if (nz > .9) return undefined; const u = nx > .9 ? y : x, k = mod(z, 5.4), c = mod(u, 4.6); void ny; return k > 1.4 && k < 4.4 && c > 1 && c < 3.8 ? (hash(floor(u / 4.6) + seed, floor(z / 5.4)) > .5 ? r.dglass : ramp('#ffd27a')) : undefined; } });
    m.box(-9, -6, 0, 5, 6, 26, rooms(2)); m.box(-10, -7, 26, 6, 7, 28.4, M('#0c9a70')); m.box(5, -4, 0, 15, 6, 15, rooms(7)); m.box(5, -5, 15, 16, 7, 17, M('#0c9a70'));
    m.box(-7, 6, 0, 1, 7, 7, C.ink); m.box(-8, 6, 7.4, 2, 12, 9.2, C.coral); for (const x of [-7.4, .6]) m.box(x, 11, 0, x + 1, 12, 7.4, goldD);
    m.box(-7, 5, 28.4, 3, 6.4, 35.4, M('#ffcb47', { tex: (x, _y, z, _nx, ny) => ny > .9 && abs(mod(x + 7, 3.4) - 1.7) + abs(z - 32) < 1.5 ? r.white : undefined }));
  }),
  superjumbo: () => plane({ ...PLANES.superjumbo, L: 96, span: 86, R: 10, eng: 20, chord: 34 }, 0),
  // le pilote automatique : un petit robot en casquette de commandant
  autopilot: () => build((m) => {
    const shell = flat('#e9f1f6'), navy = flat('#2f4b8f'), eye = ramp('#7df3ff');
    face(m, -10, 10, -3, 3, 0, 7, { ...navy, tex: front((u, z) => abs(u) < 1.6 ? r.yellow : abs(u) < 4 && z > 5 - abs(u) * .2 ? r.white : abs(u) > 6 && z > 4 && z < 5.6 ? r.yellow : S(navy.r, 1)) });
    face(m, -13, 13, -1.4, 1.4, 11, 15.6, flat('#ff7a5c')); face(m, -10.6, 10.6, -4, 4, 7.6, 19.6, { ...shell, tex: front((u, z) => abs(u) < 8.8 && z > 9 && z < 17.6 ? (hypot(abs(u) - 4.2, z - 14) < 2 ? eye : abs(u) < 3 && z > 10 && z < 11.4 ? eye : r.ink) : S(shell.r, 1)) });
    face(m, -9.6, 9.6, -3.4, 4.6, 19.6, 22.4, { ...navy, tex: front((_u, z) => z < 20.8 ? r.yellow : S(navy.r, 1)) }); plate(m, [[-9.4, 18.4], [9.4, 18.4], [7.4, 20.2], [-7.4, 20.2]], 4.6, 2.6, C.ink);
    face(m, -12.4, 12.4, -5, 4.8, 22.4, 26.4, flat('#ffffff')); plate(m, [[-3, 21.4], [0, 20], [3, 21.4], [3, 25], [-3, 25]], 5, 1.4, flat('#ffc93a'));
  }),
  // un marteau et la flèche verte
  'auto-build': () => build((m) => {
    const line = (a: [number, number], b: [number, number], w: number, v: number, mt: Mat) => { const l = hypot(b[0] - a[0], b[1] - a[1]), p = -(b[1] - a[1]) / l * w, q = (b[0] - a[0]) / l * w; plate(m, [[a[0] + p, a[1] + q], [b[0] + p, b[1] + q], [b[0] - p, b[1] - q], [a[0] - p, a[1] - q]], v, 3, mt); };
    line([-13, -3], [3, 18], 2, 2, flat('#e2a35c')); line([-13, -3], [-9, 2.2], 2.6, 2.4, flat('#ff6d57')); line([-4.6, 23.4], [8, 13.6], 4, 3, flat('#aebccd')); line([8, 13.6], [11, 11.2], 5, 3, flat('#7f90a8')); line([-4.6, 23.4], [-9.4, 24], 2, 3, flat('#7f90a8'));
    rise(m, 9, -5, 1.05);
  }),
  // une échoppe qui grandit
  'auto-grow': () => build((m) => {
    m.box(-12, 0, 0, 8, 8, 9, M('#fbf6ea', { tex: (x, _y, z, _nx, ny) => ny > .9 && z > 2 ? (mod(x + 12, 6.6) < 1 ? undefined : r.glass) : ny > .9 ? ramp('#0c9a70') : undefined })); m.box(-13, -1, 0, 9, 0, 20, C.cream); m.ext('x', [[-1, 21], [12, 12.4], [12, 14.4], [-1, 23]], -13.4, 9.4, stripes('#ff6d57', '#f8f6f1', 3.8)); m.box(-8, -.6, 22, 3, .8, 32, sign('#ffc93a', '#35435f', 'bag', -8, 22, 11, 10)); rise(m, 10.4, -5, 1.2, 14);
  }),
  // une main gantée désigne la valise : elle touche à votre place
  'auto-chores': () => build((m) => {
    m.at(-2, 4, -6, (q) => { q.box(-7, -3.4, 0, 8, 3.4, 13, M('#ff6d57', { tex: (x, _y, z, _nx, ny) => ny > .9 && abs(abs(x - .5) - 4.6) < 1 ? r.yellow : ny > .9 && hypot(x - .5, z - 6.4) < 2 ? r.white : undefined })); for (const x of [-3.4, 3]) q.box(x, -.8, 13, x + 1.4, .8, 16, C.dark); q.box(-3.4, -.8, 15.4, 4.4, .8, 17, C.dark); });
    const g = flat('#ffffff'); face(m, 5.4, 9.4, 13, 16, -6, 9, g); m.ell(...at(7.4, 14.6), 9, 1.6, 1.6, 1.8, glove); face(m, 5.4, 17, 13, 16.6, -9, 1.6, g); for (const u of [11.4, 15.2]) m.ell(...at(u, 15), 1.6, 1.5, 1.5, 1.8, glove); plate(m, [[5.6, -5], [2, -1], [3.4, .8], [6.4, -1.6]], 15, 2, g); face(m, 6, 16.4, 12.6, 17, -14, -9, { ...flat('#2f4b8f'), tex: front((_u, z) => z > -11 ? r.yellow : S(ramp('#2f4b8f'), 1)) });
  }),
  // camion de déménagement et ses cartons
  'auto-move': () => build((m) => {
    m.box(-17, -5.4, 2.4, 6, 5.4, 18, M('#fbfaf6', { tex: (x, _y, z, nx, ny, nz) => nz > .9 || nx > .9 ? undefined : ny > .9 ? (z < 5 ? ramp('#0c9a70') : z > 8 && z < 15 && x > -14 && x < 2 ? (abs(z - 11.4) < (x > -4 ? Math.max(0, 1 - x) * .8 : 1.1) ? ramp('#ff8a4d') : undefined) : undefined) : undefined }));
    m.box(6, -5, 2.4, 15, 5, 13, M('#ffb83d', { tex: (x, _y, z, nx, ny) => (ny > .9 && x > 8 && x < 13.4 && z > 7.4 && z < 11.6) || (nx > .9 && z > 7 && z < 11.8) ? r.dglass : nx > .9 && z > 3.6 && z < 5.2 && abs(_y) > 2.6 ? C.lampOn.r : undefined })); for (const x of [-11, 9]) for (const s of [-1, 1]) m.cyl('y', x, 2.8, 2.8, s * 5 - .8, s * 5 + .8, C.rubber);
    const box = (x: number, y: number, z: number, k: number) => m.box(x, y, z, x + k, y + k, z + k * .9, M('#d9a066', { tex: (a, _b, _c, _nx, ny, nz) => (nz > .9 || ny > .9) && abs(a - x - k / 2) < .8 ? ramp('#f3d9a8') : undefined })); box(-14, 9, 0, 7); box(-6, 10, 0, 6); box(-12.6, 10, 6.3, 5);
  }),
  music: () => build((m) => {
    const ink = flat('#7a5cf0'); for (const [u, z] of [[-7, 3], [7, 6]] as const) { m.ell(...at(u, 0), z, 3.6, 3.6, 3.6, ink); face(m, u + 2.6, u + 5, -1, 1, z, z + 19, ink); }
    plate(m, [[-4.4, 18.4], [12, 21.4], [12, 26.6], [-4.4, 23.6]], -1, 2, flat('#8f74f8'));
  }),
  sound: () => build((m) => {
    const cone = flat('#4b93e6'); face(m, -13, -6, -2, 2, 7, 17, flat('#3d4f73')); plate(m, [[-6, 7], [2, 0], [2, 24], [-6, 17]], -2, 4, cone); face(m, 2, 3.6, -2.4, 2.4, -.6, 24.6, C.white);
    for (const [R, n] of [[7, 5], [12.4, 7]] as const) for (let i = 0; i < n; i++) { const a = -.8 + i * 1.6 / n, b = a + 1.6 / n, p = (t: number, k: number): [number, number] => [3 + cos(t) * k, 12 + sin(t) * k]; plate(m, [p(a, R), p(b, R), p(b, R + 2.2), p(a, R + 2.2)], -1, 2, flat('#ffb52e')); }
  }),
  // la médaille des 100 %, sa couronne et ses rubans ; les chiffres sont posés à la main dans icons.ts
  complete: () => build((m) => {
    const disc = (R: number, v: number, mt: Mat) => { for (let i = 0; i < 6; i++) { const a = i * PI / 6, p = (t: number): [number, number] => [cos(t) * R, 10 + sin(t) * R]; plate(m, [p(a - .27), p(a + .27), p(a + PI - .27), p(a + PI + .27)], v, 1.4, mt); } }, gold = flat('#ffc93a');
    plate(m, [[-8, 6], [-1, 3], [-4, -9], [-7.4, -5.6], [-11.4, -7]], -2, 1.4, flat('#ff5a4f')); plate(m, [[8, 6], [1, 3], [4, -9], [7.4, -5.6], [11.4, -7]], -2, 1.4, flat('#12a878'));
    disc(11, 0, flat('#e8961e')); disc(9, 1.6, flat('#ffe07a'));
    plate(m, [[-6, 20], [6, 20], [6, 22.4], [-6, 22.4]], 3, 1.6, gold); for (const u of [-4.6, 0, 4.6]) { plate(m, [[u - 2, 22], [u + 2, 22], [u * 1.3, u ? 26 : 27.4]], 3, 1.6, gold); }
  }),
};
/** petit avion qui décolle, dessiné cabré : `auto-fly` */
export const takeoff = (): Model => plane({ L: 40, R: 5.2, span: 36, g: 3.4, chord: 11.4, eng: 9, low: true }, 0);
/** sa piste */
export const strip = (): Model => build((m) => { m.box(-20, -5, 0, 20, 5, 1.6, M('#5d6b86', { tex: (x, y, _z, _nx, _ny, nz) => nz > .9 ? (abs(y) > 4.2 ? r.white : abs(y) < .8 && mod(x, 8) < 5 ? r.white : undefined) : undefined })); });

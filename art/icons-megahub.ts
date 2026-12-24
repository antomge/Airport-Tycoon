import { A } from './decor.ts';
import { M, Model } from './engine.ts';
import { petal } from './kit-megahub.ts';
import { plane, PLANES } from './planes.ts';
import { C, mod, r } from './props.ts';

const { abs, atan2, hypot, PI } = Math;
const build = (f: (m: Model) => void) => { const m = new Model(); f(m); return m; };

/** Icônes du mégahub : robots, mall, panorama, supersonic. */
export const MEGA_ICONS: Record<string, () => Model> = {
  // un petit robot blanc, tout sourire, avec sa valise sur la tête
  robots: () => build((m) => {
    m.cyl('z', 0, 0, 9, 0, 3, C.ink); m.cyl('z', 0, 0, 9.6, 2.6, 4.4, M('#efa524'));
    m.cyl('z', 0, 0, 8.6, 4.4, 14, M('#fdfaf4', { tex: (x, y, z, _nx, _ny, nz) => { if (nz > .9) return undefined; const a = (x - y) / 1.414; return z > 6 && z < 12.6 && abs(a) < 6.6 && x + y > 0 ? (z > 8.4 && z < 11.4 && abs(abs(a) - 2.9) < 1.1 ? r.glassL : r.ink) : undefined; } }));
    m.at(-5, -3.4, 14, (q) => { q.box(0, 0, 0, 10, 7, 9, M('#ff6d57', { tex: (x) => abs(abs(x - 5) - 3) < .8 ? r.yellow : undefined })); q.box(3, 3, 9, 7, 4, 11, C.dark); });
  }),
  // deux niveaux de vitrines sous une verrière arrondie
  mall: () => build((m) => {
    const shop = (z: number, hue: string, other: string) => m.box(-10, -5, z, 10, 3, z + 9, M('#fdfaf4', { tex: (x, y, e, nx, ny) => ny > .9 ? (e > z + 5.4 ? (mod(x, 4) < 2 ? r.white : M(x < 0 ? hue : other).r) : abs(x) < 1 || abs(x) > 9 ? undefined : r.dglass) : nx > .9 && e > z + 2 && e < z + 6 && abs(y + 1) < 2.6 ? r.glass : undefined }));
    shop(0, '#ff6d57', '#4b93e6'); m.box(-10.8, -5, 9, 10.8, 4.4, 10.4, M('#efa524')); shop(10.4, '#23a06b', '#e8617f');
    m.cyl('x', -1, 19.4, 5, -10.8, 10.8, M('#a9def4', { tex: (x, y, z, nx) => nx > .9 ? (hypot(y + 1, z - 19.4) > 3.6 ? M('#efa524').r : undefined) : mod(x + 10.8, 7.2) < 1.4 ? M('#efa524').r : z > 23 ? r.white : undefined }));
  }),
  // la tour : une salle ronde au sommet, un lotus pour couronne
  panorama: () => build((m) => {
    m.cyl('z', 0, 0, 5.4, 0, 2, C.white); m.cyl('z', 0, 0, 2.6, 2, 14, M('#fdfaf4', { tex: (x, y, z) => abs(x - y) < 1.8 ? (mod(z, 4) < 1 ? undefined : r.glass) : undefined }));
    m.cyl('z', 0, 0, 6.6, 13, 15, A('main', '#efa524')); m.cyl('z', 0, 0, 9, 15, 20, M('#8fdcf0', { glow: '#ffd07a', tex: (x, y, z) => z < 16 || mod(atan2(y, x) / PI * 9, 1) < .22 ? r.white : undefined })); m.cyl('z', 0, 0, 10, 20, 21.6, M('#efa524'));
    for (const [u, w, h, t] of [[-6, 4, 10, -.5], [6, 4, 10, .5], [0, 5, 13, 0]] as const) petal(m, u, 0, 21, w, h, t);
  }),
  supersonic: () => plane({ ...PLANES.supersonic, L: 78, R: 5.4, span: 58, chord: 52 }, 0),
};

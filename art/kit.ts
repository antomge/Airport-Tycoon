import { A, type Role } from './decor.ts';
import { M, Model, ramp, S, type Mat, type Tex } from './engine.ts';
import { C, CAR, mod, P, r, sign, stripes } from './props.ts';

/** Petits assemblages communs aux décors des éléments. Décor d'un élément au stade 1 à 5. Chaque stade s'ajoute au précédent ou le remplace, et doit se voir. */
export type Stage = (m: Model, st: number) => void;

const belt = ramp('#454f66');
export const beltTop = (w: number, d: number): Tex => (x, y, _z, _nx, _ny, nz) => nz > .9 && x > 1.2 && x < w - 1.2 && y > 1.2 && y < d - 1.2 ? S(belt, mod(x + y, 4) < 1 ? 1 : 0) : undefined;
export const planks = (c: string): Tex => (x, y, _z, nx, ny) => mod(nx > .9 ? y : ny > .9 ? x : y, 4) < 1 ? S(ramp(c), -1) : undefined;
export const paper = ['#ff6d57', '#ffc93a', '#4b93e6', '#f8f6f1', '#5cb85f', '#ff9fa8'].map((c) => ramp(c));
export const carpet = (c: string) => M(c, { ns: 1, hl: 0 });
/** tapis de la couleur du terminal */
export const mat = (role: Role, c: string) => A(role, c, { ns: 1, hl: 0 });

export const belts = (m: Model, w: number, d: number, h = 4) => m.box(0, 0, 0, w, d, h, M('#cfd7e2', { tex: beltTop(w, d) }));
export const rope = (m: Model, pts: [number, number][]) => pts.forEach(([x, y], i) => {
  m.box(x - .6, y - .6, 0, x + .6, y + .6, 6.5, C.dark);
  const n = pts[i + 1];
  if (n) m.box(Math.min(x, n[0]) - .1, Math.min(y, n[1]) - .1, 4.6, Math.max(x, n[0]) + .3, Math.max(y, n[1]) + .3, 5.6, C.coral);
});
export const lamp = (m: Model) => { m.box(-.5, -.5, 0, .5, .5, 7, C.dark); m.ell(0, 0, 0, 3, 3, 2.6, C.lampOn); };
export const pile = (m: Model, n: number) => [[0, 0, 0, C.coral], [6, .5, 0, C.blue], [2.5, 0, 5, C.woodD], [0, 4, 0, C.plum], [6, 5, 0, C.yellow], [4, 4.5, 5, C.teal]].slice(0, n).forEach(([x, y, z, c]) => m.at(x as number, y as number, z as number, (q) => P.suitcase(q, c as typeof C.coral)));
export const mast = (m: Model, h = 30) => { m.box(-.8, -.8, 0, .8, .8, h, C.steel); m.box(-3.4, -1, h, 3.4, 1, h + 3, C.dark); m.box(-2.8, 1, h + .5, 2.8, 1.6, h + 2.5, C.lampOn); m.lamp(0, 6, 4, 46, [255, 240, 205], .9); };
export const steps = (m: Model) => { for (let i = 0; i < 4; i++) m.box(0, i * 2.4, 0, 5, i * 2.4 + 2.4, 7 - i * 1.8, i & 1 ? C.white : C.steel); };
export const truck = (m: Model, x: number, y: number) => { const k = CAR.fuel(); for (const p of k.p) m.solid(p, x, y, 0); };
export const cart = (m: Model, x: number, y: number, k: number) => { for (const p of CAR.cart(k).p) m.solid(p, x, y, 0); };
const digits: Record<string, string[]> = { A1: ['.##..#.', '#..#.##', '####..#', '#..#..#', '#..#.###'] };
export const gateSign = (m: Model) => m.box(0, 0, 0, 11, 1.4, 7, M('#ffc93a', { glow: '#ffd76a', tex: (x, _y, z, _nx, ny) => ny > .9 && digits.A1![Math.floor(6 - z)]?.[Math.floor(x - 1.6)] === '#' ? r.ink : undefined }));

/** coin distributeur, commun aux aéroports. `plant` et `table` : leur place, là où il y en a une. */
export const vending = (m: Model, st: number, plant: [number, number] | null = [-3, 4], table: [number, number] | null = [4, 13.5]): void => {
  P.vending(m);
  if (st >= 2 && plant) m.at(...plant, 0, P.plant);
  if (st >= 2 && st < 4 && !plant) m.box(-.4, .6, 18, 10.4, 6.6, 21.6, M('#ffc93a', { glow: '#ffd76a', tex: (x, _y, z, _nx, ny) => ny > .9 && z > 19 && z < 20.8 && mod(x, 2) < 1.2 ? r.ink : undefined }));
  if (st >= 3) m.at(11, 0, 0, (q) => { q.box(0, 0, 0, 9, 7, 17, M('#4b93e6', { tex: (x, _y, z, _nx, ny) => ny > .9 && x > 1 && x < 6.4 && z > 5 && z < 15 ? (mod(z, 3.4) < 1 ? r.steel : mod(x, 2) < 1 ? paper[Math.floor(z / 3.4 + x / 2) % 6] : r.glassL) : ny > .9 && z > 1.4 && z < 3.4 && x > 1 && x < 8 ? r.ink : undefined })); q.lamp(4, 12, 9, 20, [150, 215, 255], .7); });
  if (st >= 4 && table) m.at(...table, 0, (q) => { P.table(q); q.at(5.6, 1, 0, (d) => P.stool(d, C.yellow)); });
  if (st >= 4 && !table) m.box(-.6, 0, 18, 20.6, 1.4, 25, M('#4b93e6', { glow: '#7fb6ee', tex: (x, _y, z, _nx, ny) => ny > .9 && z > 19.4 && z < 23.4 ? paper[Math.floor(mod(x, 18) / 3)] : undefined }));
  if (st >= 5) { m.box(-1.4, -.6, 17, 21, 8, 18.6, C.white); m.ext('x', [[0, 25], [10, 20.4], [10, 22], [0, 27]], -2, 21.6, stripes('#ffc93a', '#f8f6f1', 3.3)); m.box(5, 0, 25, 15, 1.4, 35, sign('#35435f', '#ffd89a', 'cup', 5, 25, 10, 10)); m.lamp(9, 12, 14, 30); }
};

/* ---------- national : verre et bleu azur ---------- */
export const azure = A('main', '#3f8cf0'), pearl = M('#f4f7fb');
/** Passerelle d'embarquement : couloir vitré sur piliers, du mur (y = 0) jusqu'au niveau de la porte de l'avion. L'embout, lui, bouge. */
export function bridge(m: Model, end: number): void {
  const side: Tex = (_x, y, z, nx, _ny, nz) => nz > .9 ? (mod(y, 14) < 1.2 ? azure.r : undefined) : nx > .9 ? (z > 12.4 && z < 17.6 ? (mod(y, 7) < 1.2 ? undefined : r.glass) : z < 11 ? azure.r : undefined) : z > 12 && z < 18 ? r.glass : undefined;
  m.box(-5, end + 8, 9.6, 5, -1, 19.6, M('#f4f7fb', { tex: side }));
  m.cyl('z', 0, end + 3, 7.4, 9, 20.4, M('#f4f7fb', { tex: (x, y, z, _nx, _ny, nz) => nz > .9 ? (Math.hypot(x, y - end - 3) > 6 ? azure.r : undefined) : z > 12 && z < 17.6 ? (mod(Math.atan2(y - end - 3, x) * 4, 2) < .4 ? undefined : r.glass) : undefined }));
  for (const [y, w] of [[end + 3, 2.2], [end * .45, 1.4]] as const) { m.box(-w, y - w, 0, w, y + w, 9.6, C.steel); m.box(-w - 1.6, y - w - 1.6, 0, w + 1.6, y + w + 1.6, 1.6, C.dark); }
  m.lamp(0, end * .4, 14, 30, [255, 224, 160], .8);
}

/** un décor pensé contre un mur au nord (face vers +y), posé contre un mur à l'ouest (face vers +x) : x et y s'échangent */
export function turned(m: Model, x: number, y: number, z: number, f: (q: Model) => void): void {
  const q = new Model(), mats = new Map<Mat, Mat>();
  f(q);
  const mat = (o: Mat): Mat => { const { tex } = o; if (!tex) return o; let t = mats.get(o); if (!t) mats.set(o, t = { ...o, tex: (a, b, c, nx, ny, nz) => tex(b, a, c, ny, nx, nz) }); return t; };
  m.at(x, y, z, (d) => {
    const base = d.id;
    for (const p of q.p) {
      d.id = base + p.id;
      if (p.k === 0) d.box(p.y0, p.x0, p.z0, p.y1, p.x1, p.z1, mat(p.m));
      else if (p.k === 1) { if (p.a === 2) d.cyl('z', p.c, p.b, p.r, p.h0, p.h1, mat(p.m)); else d.cyl(p.a ? 'x' : 'y', p.b, p.c, p.r, p.h0, p.h1, mat(p.m)); }
      else if (p.k === 2) d.ell(p.cy, p.cx, p.cz, p.ry, p.rx, p.rz, mat(p.m));
      else if (p.k === 3) d.planes(p.pl.map((v, i) => p.pl[i % 4 === 0 ? i + 1 : i % 4 === 1 ? i - 1 : i]!), [p.bb[1], p.bb[0], p.bb[2], p.bb[4], p.bb[3], p.bb[5]], mat(p.m));
      const own = d.p.at(-1)!; [own.ox, own.oy, own.oz] = [p.oy + d.x, p.ox + d.y, p.oz + d.z];
    }
    for (const [a, b, c, r, col, k] of q.lights) d.lamp(b, a, c, r, col, k);
  });
}

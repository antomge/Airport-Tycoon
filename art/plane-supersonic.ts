import { M, Model, ramp, S, type Tex } from './engine.ts';
import { LIVERY, skinAt, tailMat, wingMat, type PlaneSpec } from './hull.ts';
import { C, mod, r } from './props.ts';

const { abs, max } = Math;
export const SUPERSONIC: PlaneSpec = { L: 118, R: 4.8, span: 56, g: 6.4, chord: 66, low: true, delta: true };

/** Avion supersonique : une aiguille blanche, une aile en ogive qui court sur la moitié du fuselage, quatre réacteurs carénés et une seule grande dérive. */
export function supersonic({ L, R: q, span, g, chord }: PlaneSpec): Model {
  const m = new Model(), cz = g + q, front = L * .2, back = -L * .3, half = span / 2, livery = { ...C.white, r: LIVERY.main }, fire = ramp('#59657c', { glow: '#ff9d4a' });
  const skin: Tex = (x, y, z) => {
    const v = z - cz, wave = -q * .5 + max(0, -x - 6) * .13; // la couleur part du ventre et gagne la dérive
    if (x > front + L * .27) return LIVERY.main; // la pointe du nez
    if (x > front + L * .255) return LIVERY.band;
    if (x > front + L * .1 && x < front + L * .15 && v > q * .16 && v < q * .8) return r.dglass;
    if (v < wave) return LIVERY.main;
    if (v < wave + 1.6) return LIVERY.band;
    if (abs(y) > q * .5) {
      for (const d of [front - 3, -9]) if (abs(x - d) < 1.4 && v > -q * .3 && v < q * .6) return v > q * .14 && v < q * .42 ? r.glass : S(C.steel.r, 1);
      if (v > q * .16 && v < q * .16 + 1.5 && x < front - 7 && x > back && mod(x, 2.6) < 1.3) return r.glass;
    }
    return skinAt(x, v, q);
  };
  const body = M('#f8f6f1', { tex: skin }), plain = wingMat('#e9eef5', half), tail = tailMat('#d5dce6');
  // bord d'attaque et bandes de couleur parallèles à la flèche
  const wing = { ...plain, tex: ((x, y, z, a, b, c) => { const k = (chord * .5 - x - abs(y) * 1.9) / 10; return k > 1.7 && k < 2.5 && abs(y) > 8 ? LIVERY.main : k > 2.7 && k < 3 && abs(y) > 8 ? LIVERY.band : plain.tex!(x, y, z, a, b, c); }) as Tex };
  m.cyl('x', 0, cz, q, back, front, body);
  // le nez s'affine en trois temps, légèrement plongeant
  m.ell(front, 0, cz, L * .17, q, q, body); m.ell(front + 8, 0, cz - .4, L * .19, q * .72, q * .74, body); m.ell(front + 18, 0, cz - 1, L * .165, q * .42, q * .44, body);
  if (L > 100) m.box(front + 36, -.4, cz - 1.5, front + 44, .4, cz - .7, C.steel);
  m.ell(back, 0, cz + q * .24, L * .22, q * .92, q * .72, body);
  const wz = cz - q * .62, x0 = chord * .52, x1 = -chord * .62;
  m.box(x1 + 4, -q * .8, cz - q * 1.02, x0 - 14, q * .8, cz - q * .4, tail);
  for (const s of [1, -1]) {
    // ogive : apex effilé, coude, puis grand delta
    m.ext('z', [[x0, s * q * .6], [x0 - 22, s * 7.6], [x1, s * 7.6], [x1, 0], [x0 - 10, 0]], wz, wz + 1.7, wing);
    m.ext('z', [[x0 - 22, s * 7.6], [x0 - 37, s * 14], [x1 - 1, s * 14], [x1, s * 7.6]], wz, wz + 1.6, wing);
    m.ext('z', [[x0 - 37, s * 14], [x1 + 14, s * half], [x1 + 4, s * half], [x1 - 1, s * 14]], wz, wz + 1.5, wing);
    m.ext('y', [[x1 + 13, wz], [x1 + 4, wz], [x1 - 1, wz + 6], [x1 + 4, wz + 6]], s * half - .6, s * half + .6, livery);
    // deux réacteurs jumelés dans une même nacelle
    m.box(-34, s * 14 - 5, wz - 4.6, -12, s * 14 + 5, wz + .2, { ...C.white, tex: (x, y) => x > -13.4 ? r.ink : x > -17 ? LIVERY.band : abs(y - s * 14) < .5 ? S(r.steel, -1) : x > -26 ? LIVERY.main : undefined });
    for (const o of [-2.6, 2.6]) { m.cyl('x', s * 14 + o, wz - 2.2, 2.3, -40, -34, { ...C.steel, tex: (x) => x < -38.6 ? fire : undefined }); m.ell(-40, s * 14 + o, wz - 2.2, .7, 1.6, 1.6, M('#35435f', { glow: '#ffd27a' })); }
    for (const x of [-10, -5]) m.cyl('y', x, 1.9, 1.9, s * 8 - 1.2, s * 8 + 1.2, C.rubber);
    m.box(-8.2, s * 8 - .5, 1.8, -6.8, s * 8 + .5, wz, C.steel);
  }
  const root = cz + q * .6, height = L * .19;
  m.ext('y', [[-L * .2, root], [-L * .47, root], [-L * .52, root + height], [-L * .44, root + height]], -.9, .9, { ...livery, tex: (x, _y, z) => { const h = (z - root) / height, k = h + (x + L * .4) / (L * .3); return h > .88 || (k > .34 && k < .48) ? LIVERY.band : undefined; } });
  m.cyl('y', front - 1, 1.7, 1.7, -1.4, 1.4, C.rubber);
  m.box(front - 1.7, -.5, 1.6, front - .3, .5, cz - q * .5, C.steel);
  return m;
}

import { M, Model } from './engine.ts';
import { LIVERY, skinAt, type PlaneSpec } from './hull.ts';

/** PROVISOIRE : un tube et une aile delta. */
export const SUPERSONIC: PlaneSpec = { L: 118, R: 5, span: 52, g: 6, chord: 60, low: true, delta: true };
export function supersonic({ L, R: q, span, g, chord }: PlaneSpec): Model {
  const m = new Model(), cz = g + q, body = M('#f8f6f1', { tex: (x, _y, z) => (z < cz - q * .3 ? LIVERY.main : skinAt(x, z - cz, q)) });
  m.cyl('x', 0, cz, q, -L * .4, L * .3, body);
  m.ell(L * .3, 0, cz, L * .2, q, q, body);
  for (const s of [1, -1]) m.ext('z', [[chord * .5, 0], [-chord * .5, 0], [-chord * .5, s * span / 2]], cz - 2, cz - .6, body);
  return m;
}

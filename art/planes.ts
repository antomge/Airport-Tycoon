import { M, Model, ramp, type Tex } from './engine.ts';
import { C, mod, r } from './props.ts';

const { PI, sin, cos } = Math;

/** Livrées : couleur principale et bande. Une par stade, 5 pour l'avion de tourisme puis 5 pour le turbopropulseur.
 *  Elles occupent des rampes voisines : le jeu change de livrée en décalant la rampe, sans image en plus. */
const LIVERIES: [string, string][] = [
  ['#1fb3a7', '#ffc93a'], ['#4b93e6', '#f8f6f1'], ['#ff8a4d', '#35435f'], ['#8c5bb5', '#ffc93a'], ['#e8b22f', '#35435f'],
  ['#ff6d57', '#ffc93a'], ['#2f6fd0', '#7fd0f0'], ['#23a06b', '#f8f6f1'], ['#35435f', '#ff6d57'], ['#d6a021', '#f8f6f1'],
];
const main = LIVERIES.map(([c], i) => ramp(c, { slot: 'main' + i })), band = LIVERIES.map(([, c], i) => ramp(c, { slot: 'band' + i }));
export const LIVERY = { main: main[0]!, band: band[0]!, count: LIVERIES.length };

export interface PlaneSpec { L: number; R: number; span: number; g: number; chord: number; eng?: number; nose?: boolean }
export const PLANES = {
  tourism: { L: 30, R: 3.3, span: 38, g: 2.6, chord: 7, nose: true },
  turboprop: { L: 54, R: 5, span: 56, g: 3, chord: 9, eng: 11 },
} satisfies Record<string, PlaneSpec>;

/** Avion à ailes hautes, nez vers +x, roues à z = 0. `prop` : angle des hélices. */
export function plane({ L, R: q, span, g, chord, eng, nose }: PlaneSpec, prop: number): Model {
  const m = new Model(), cz = g + q, hx = L * .27, white = r.white;
  const at = (rp: number) => ({ ...C.white, r: rp });
  const skin: Tex = (x, _y, z) => {
    const v = z - cz;
    if (x > hx + L * .085 && x < hx + L * .165 && v > q * .16 && v < q * .74) return r.dglass;
    if (v > q * .2 && v < q * .2 + 1.5 && x < hx + L * .05 && x > -hx - L * .08 && mod(x, 3) < 1.6) return r.glass;
    if (v < -q * .3) return LIVERY.main;
    if (v < -q * .12) return LIVERY.band;
    return x < -hx - L * .1 ? LIVERY.main : undefined;
  };
  const body = M('#f8f6f1', { tex: skin }), wing = M('#e9edf2'), tail = M('#d5dce6');
  m.cyl('x', 0, cz, q, -hx, hx, body);
  m.ell(hx, 0, cz, L * .2, q, q, body);
  m.ell(-hx, 0, cz + q * .16, L * .25, q * .97, q * .84, body);
  const wz = cz + q * .78, x0 = chord * .55, tip = chord * .42, tx = -L * .4, tz = cz + q + L * .15;
  for (const s of [1, -1]) {
    m.ext('z', [[x0, 0], [x0 - chord, 0], [x0 - tip - chord * .15, s * span / 2], [x0 - chord * .1, s * span / 2]], wz, wz + 1.5, wing);
    m.ext('z', [[tx + 4, 0], [tx - 3.4, 0], [tx - 6, s * span * .2], [tx - 2, s * span * .2]], tz, tz + 1.2, tail);
    if (eng) {
      m.cyl('x', s * eng, wz - .4, 2.1, x0 - 7, x0 + 3.4, C.white);
      m.ell(x0 + 3.4, s * eng, wz - .4, 2.2, 1.4, 1.4, C.ink);
      blades(m, x0 + 4, s * eng, wz - .4, 5.6, prop);
    }
    m.cyl('y', -1, 1.7, 1.7, s * q * .75 - .9, s * q * .75 + .9, C.rubber);
    m.box(-1.6, s * q * .75 - .5, 1.6, -.4, s * q * .75 + .5, cz - q * .4, C.steel);
  }
  if (nose) {
    m.ell(hx + L * .2, 0, cz, 2, 1.4, 1.4, C.ink);
    blades(m, hx + L * .2 + .6, 0, cz, 5.4, prop);
  }
  const fin = { ...at(LIVERY.main), tex: ((_x, _y, z) => {
    const h = (z - cz - q) / (L * .17);
    return h > .3 && h < .5 ? LIVERY.band : h >= .5 && h < .62 ? white : undefined;
  }) as Tex };
  m.ext('y', [[-L * .3, cz + q * .5], [-L * .46, cz + q * .5], [-L * .5, cz + q + L * .17], [-L * .42, cz + q + L * .17]], -.9, .9, fin);
  m.cyl('y', hx + L * .06, 1.5, 1.5, -.9, .9, C.rubber);
  m.box(hx + L * .06 - .6, -.5, 1.4, hx + L * .06 + .6, .5, cz - q * .5, C.steel);
  return m;
}

function blades(m: Model, x: number, y: number, z: number, R: number, a: number): void {
  const mat = M('#6c7890', { hl: 0, o: 0 }), w = .75;
  for (let i = 0; i < 2; i++) {
    const c = cos(a + i * PI / 2), s = sin(a + i * PI / 2);
    m.ext('x', [[y + c * R - s * w, z + s * R + c * w], [y - c * R - s * w, z - s * R + c * w], [y - c * R + s * w, z - s * R - c * w], [y + c * R + s * w, z + s * R - c * w]], x, x + .7, mat);
  }
}

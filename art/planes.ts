import { M, Model, ramp, S, type Tex } from './engine.ts';
import { C, mod, r } from './props.ts';

const { PI, sin, cos } = Math;

/** Livrées : couleur principale et bande. Une par stade, 5 par avion, dans l'ordre de PLANES.
 *  Elles occupent des rampes voisines : le jeu change de livrée en décalant la rampe, sans image en plus. */
const LIVERIES: [string, string][] = [
  ['#1fb3a7', '#ffc93a'], ['#4b93e6', '#f8f6f1'], ['#ff8a4d', '#35435f'], ['#8c5bb5', '#ffc93a'], ['#e8b22f', '#35435f'],
  ['#ff6d57', '#ffc93a'], ['#2f6fd0', '#7fd0f0'], ['#23a06b', '#f8f6f1'], ['#35435f', '#ff6d57'], ['#d6a021', '#f8f6f1'],
  ['#3f8cf0', '#ffd257'], ['#ee5566', '#f8f6f1'], ['#12a594', '#ffd257'], ['#6a55d0', '#ff9fa8'], ['#22366b', '#ffc93a'],
];
const main = LIVERIES.map(([c], i) => ramp(c, { slot: 'main' + i })), band = LIVERIES.map(([, c], i) => ramp(c, { slot: 'band' + i }));
export const LIVERY = { main: main[0]!, band: band[0]!, count: LIVERIES.length };

/** eng : écart des moteurs. low : ailes basses en flèche, réacteurs dessous. */
export interface PlaneSpec { L: number; R: number; span: number; g: number; chord: number; eng?: number; nose?: boolean; low?: boolean }
export const PLANES = {
  tourism: { L: 30, R: 3.3, span: 38, g: 2.6, chord: 7, nose: true },
  turboprop: { L: 54, R: 5, span: 56, g: 3, chord: 9, eng: 11 },
  jet: { L: 74, R: 6, span: 66, g: 4.6, chord: 17, eng: 13, low: true },
  // provisoire : reprend le jet
  widebody: { L: 74, R: 6, span: 66, g: 4.6, chord: 17, eng: 13, low: true },
} satisfies Record<string, PlaneSpec>;

/** Avion au nez vers +x, roues à z = 0. `prop` : angle des hélices. */
export function plane(spec: PlaneSpec, prop: number): Model {
  if (spec.low) return jet(spec);
  const { L, R: q, span, g, chord, eng, nose } = spec, m = new Model(), cz = g + q, hx = L * .27, white = r.white;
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

/** Jet : ailes basses en flèche avec ailettes, un réacteur sous chacune, empennage sur le fuselage. */
function jet({ L, R: q, span, g, chord, eng = 0 }: PlaneSpec): Model {
  const m = new Model(), cz = g + q, hx = L * .29, white = r.white, livery = { ...C.white, r: LIVERY.main };
  const skin: Tex = (x, y, z) => {
    const v = z - cz;
    if (x > hx + L * .075 && x < hx + L * .145 && v > q * .2 && v < q * .72) return r.dglass;
    if (x > hx - 3.4 && x < hx - .4 && v > -q * .3 && v < q * .62 && Math.abs(y) > q * .5) return v > q * .2 && v < q * .45 ? r.glass : S(C.steel.r, 1);
    if (v > q * .12 && v < q * .12 + 1.7 && x < hx - 4 && x > -hx - L * .06 && mod(x, 2.6) < 1.5) return r.glass;
    if (v < -q * .42) return LIVERY.main;
    if (v < -q * .2) return LIVERY.band;
    return x < -hx - L * .02 - v * .9 ? LIVERY.main : undefined;
  };
  const body = M('#f8f6f1', { tex: skin }), wing = M('#e4eaf2'), tail = M('#d5dce6');
  m.cyl('x', 0, cz, q, -hx, hx, body);
  m.ell(hx, 0, cz, L * .185, q, q, body);
  m.ell(-hx, 0, cz + q * .18, L * .23, q * .96, q * .82, body);
  const wz = cz - q * .62, half = span / 2, lead = (y: number) => chord * .62 - y * .62;
  m.box(-chord * .5, -q * .8, cz - q * 1.02, chord * .6, q * .8, cz - q * .5, M('#d5dce6'));
  for (const s of [1, -1]) {
    const tip = lead(half);
    m.ext('z', [[lead(0), 0], [-chord * .45, 0], [tip - 4.8, s * half], [tip, s * half]], wz, wz + 1.5, wing);
    m.ext('y', [[tip, wz], [tip - 4.8, wz], [tip - 7.6, wz + 6.4], [tip - 5, wz + 6.4]], s * half - .6, s * half + .6, livery);
    const ex = lead(eng);
    m.box(ex - 6, s * eng - .5, wz - 1.6, ex + 1, s * eng + .5, wz + .4, C.steel);
    m.cyl('x', s * eng, wz - 2.3, 2.9, ex - 4.4, ex + 4.6, { ...livery, tex: (x) => x > ex + 3.2 ? r.steel : x < ex - 2.8 ? S(r.steel, -1) : undefined });
    m.ell(ex + 4.5, s * eng, wz - 2.3, .7, 2.2, 2.2, C.ink);
    m.ext('z', [[-L * .375, 0], [-L * .465, 0], [-L * .51, s * span * .19], [-L * .455, s * span * .19]], cz + q * .55, cz + q * .55 + 1.2, tail);
    m.cyl('y', -4, 1.9, 1.9, s * q * .6 - 1.1, s * q * .6 + 1.1, C.rubber);
    m.box(-4.6, s * q * .6 - .5, 1.8, -3.4, s * q * .6 + .5, cz - q * .5, C.steel);
  }
  const top = cz + q * .7 + L * .2;
  m.ext('y', [[-L * .285, cz + q * .8], [-L * .47, cz + q * .7], [-L * .525, top], [-L * .455, top]], -.9, .9, { ...livery, tex: (_x, _y, z) => {
    const h = (z - cz - q) / (L * .18);
    return h > .22 && h < .4 ? LIVERY.band : h >= .4 && h < .5 ? white : undefined;
  } });
  m.cyl('y', hx - 1, 1.6, 1.6, -1.2, 1.2, C.rubber);
  m.box(hx - 1.6, -.5, 1.4, hx - .4, .5, cz - q * .5, C.steel);
  return m;
}

/** Petit jet d'affaires doré : réacteurs à l'arrière, empennage en T. Il brille aussi la nuit. */
export function vip(): Model {
  const m = new Model(), L = 40, q = 3.7, cz = 6.9, hx = L * .25;
  const gold = '#ffcb45', deep = ramp('#e79a1c', { glow: '#d98f22' }), pale = ramp('#fff0b8', { glow: '#ffeeb0' }), skin = M(gold, { glow: '#ffc445' });
  const body = { ...skin, tex: ((x, _y, z) => {
    const v = z - cz;
    if (x > hx + L * .09 && x < hx + L * .17 && v > q * .15 && v < q * .75) return r.dglass;
    if (v > q * .1 && v < q * .1 + 1.7 && x < hx && x > -hx && mod(x, 4) < 2.4) return r.dglass;
    return v < -q * .45 ? deep : v < -q * .2 ? pale : undefined;
  }) as Tex };
  m.cyl('x', 0, cz, q, -hx, hx, body);
  m.ell(hx, 0, cz, L * .24, q, q, body);
  m.ell(-hx, 0, cz + q * .2, L * .27, q * .95, q * .8, body);
  const tz = cz + q + 8.4;
  for (const s of [1, -1]) {
    m.ext('z', [[5, 0], [-5, 0], [-9, s * 16], [-6, s * 16]], cz - q * .7, cz - q * .7 + 1.3, skin);
    m.ext('y', [[-6, cz - q * .7], [-9, cz - q * .7], [-11, cz], [-9.4, cz]], s * 16 - .5, s * 16 + .5, { ...skin, r: deep });
    m.box(-hx - 3, s * 2 - 2, cz + .6, -hx + 1, s * 2 + 2, cz + 1.8, skin);
    m.cyl('x', s * 5.4, cz + 1.4, 2.1, -hx - 5, -hx + 4, { ...skin, r: pale, tex: (x) => x > -hx + 3 ? r.ink : undefined });
    m.ext('z', [[-L * .43, 0], [-L * .52, 0], [-L * .56, s * 7.5], [-L * .5, s * 7.5]], tz, tz + 1.1, { ...skin, r: deep });
    m.cyl('y', -2, 1.5, 1.5, s * 2.6 - .8, s * 2.6 + .8, C.rubber);
    m.box(-2.5, s * 2.6 - .4, 1.4, -1.5, s * 2.6 + .4, cz - 2, C.steel);
  }
  m.ext('y', [[-L * .28, cz + q * .7], [-L * .45, cz + q * .6], [-L * .53, tz], [-L * .44, tz]], -.8, .8, { ...skin, tex: (_x, _y, z) => z > cz + 6 && z < cz + 8.4 ? pale : undefined });
  m.cyl('y', hx + 2, 1.4, 1.4, -.8, .8, C.rubber);
  m.box(hx + 1.5, -.4, 1.2, hx + 2.5, .4, cz - 2, C.steel);
  return m;
}

function blades(m: Model, x: number, y: number, z: number, R: number, a: number): void {
  const mat = M('#6c7890', { hl: 0, o: 0 }), w = .75;
  for (let i = 0; i < 2; i++) {
    const c = cos(a + i * PI / 2), s = sin(a + i * PI / 2);
    m.ext('x', [[y + c * R - s * w, z + s * R + c * w], [y - c * R - s * w, z - s * R + c * w], [y - c * R + s * w, z - s * R - c * w], [y + c * R + s * w, z + s * R - c * w]], x, x + .7, mat);
  }
}

import { part } from './decor.ts';
import { M, Model, ramp, S, type Mat, type Tex } from './engine.ts';
import { LIVERY, skinAt, tailMat, wingMat, type PlaneSpec } from './hull.ts';
import { SUPERSONIC, supersonic } from './plane-supersonic.ts';
import { C, mod, r } from './props.ts';

const { PI, sin, cos, abs, max } = Math;

export const PLANES = {
  tourism: { L: 30, R: 3.3, span: 38, g: 2.6, chord: 7, nose: true },
  turboprop: { L: 54, R: 5, span: 56, g: 3, chord: 9, eng: 11 },
  jet: { L: 74, R: 6, span: 66, g: 4.6, chord: 17, eng: 13, low: true },
  widebody: { L: 112, R: 8.4, span: 106, g: 6.4, chord: 30, eng: 18, low: true, jumbo: true },
  superjumbo: { L: 128, R: 10, span: 120, g: 7, chord: 38, eng: 23, low: true, jumbo: true, decks: 2 },
  supersonic: SUPERSONIC,
} satisfies Record<string, PlaneSpec>;

/** Avion au nez vers +x, roues à z = 0. `prop` : angle des hélices. */
export function plane(spec: PlaneSpec, prop: number): Model {
  if (spec.delta) return supersonic(spec);
  if (spec.decks) return superjumbo(spec);
  if (spec.jumbo) return jumbo(spec);
  if (spec.low) return jet(spec);
  const { L, R: q, span, g, chord, eng, nose } = spec, m = new Model(), cz = g + q, hx = L * .27, white = part('tip', '#f8f6f1');
  const at = (rp: number) => ({ ...C.white, r: rp });
  const skin: Tex = (x, _y, z) => {
    const v = z - cz;
    if (x > hx + L * .085 && x < hx + L * .165 && v > q * .16 && v < q * .74) return r.dglass;
    if (v > q * .2 && v < q * .2 + 1.5 && x < hx + L * .05 && x > -hx - L * .08 && mod(x, 3) < 1.6) return r.glass;
    if (v < -q * .3) return LIVERY.main;
    if (v < -q * .12) return LIVERY.band;
    return x < -hx - L * .1 ? LIVERY.main : skinAt(x, v, q);
  };
  const body = M('#f8f6f1', { tex: skin }), wing = wingMat('#e9edf2', span / 2), tail = tailMat('#d5dce6');
  m.cyl('x', 0, cz, q, -hx, hx, body);
  m.ell(hx, 0, cz, L * .2, q, q, body);
  m.ell(-hx, 0, cz + q * .16, L * .25, q * .97, q * .84, body);
  const wz = cz + q * .78, x0 = chord * .55, tip = chord * .42, tx = -L * .4, tz = cz + q + L * .15;
  for (const s of [1, -1]) {
    m.ext('z', [[x0, 0], [x0 - chord, 0], [x0 - tip - chord * .15, s * span / 2], [x0 - chord * .1, s * span / 2]], wz, wz + 1.5, wing);
    m.ext('z', [[tx + 4, 0], [tx - 3.4, 0], [tx - 6, s * span * .2], [tx - 2, s * span * .2]], tz, tz + 1.2, tail);
    if (eng) {
      m.cyl('x', s * eng, wz - .4, 2.1, x0 - 7, x0 + 3.4, tailMat('#f8f6f1'));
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
  const m = new Model(), cz = g + q, hx = L * .29, white = part('tip', '#f8f6f1'), livery = { ...C.white, r: LIVERY.main };
  const skin: Tex = (x, y, z) => {
    const v = z - cz;
    if (x > hx + L * .075 && x < hx + L * .145 && v > q * .2 && v < q * .72) return r.dglass;
    if (x > hx - 3.4 && x < hx - .4 && v > -q * .3 && v < q * .62 && abs(y) > q * .5) return v > q * .2 && v < q * .45 ? r.glass : S(C.steel.r, 1);
    if (v > q * .12 && v < q * .12 + 1.7 && x < hx - 4 && x > -hx - L * .06 && mod(x, 2.6) < 1.5) return r.glass;
    if (v < -q * .42) return LIVERY.main;
    if (v < -q * .2) return LIVERY.band;
    return x < -hx - L * .02 - v * .9 ? LIVERY.main : skinAt(x, v, q);
  };
  const body = M('#f8f6f1', { tex: skin }), wing = wingMat('#e4eaf2', span / 2), tail = tailMat('#d5dce6');
  m.cyl('x', 0, cz, q, -hx, hx, body);
  m.ell(hx, 0, cz, L * .185, q, q, body);
  m.ell(-hx, 0, cz + q * .18, L * .23, q * .96, q * .82, body);
  const wz = cz - q * .62, half = span / 2, lead = (y: number) => chord * .62 - y * .62;
  m.box(-chord * .5, -q * .8, cz - q * 1.02, chord * .6, q * .8, cz - q * .5, tail);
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

/** Gros-porteur : deux ponts à l'avant, quatre gros réacteurs, une vague de couleur qui monte jusqu'à la dérive. */
function jumbo({ L, R: q, span, g, chord, eng = 0 }: PlaneSpec): Model {
  const m = new Model(), cz = g + q, hx = L * .29, livery = { ...C.white, r: LIVERY.main }, steel = S(C.steel.r, 1), deck = cz + q * .5, qd = q * .76;
  const skin: Tex = (x, y, z) => {
    const v = z - cz, wave = -q * .52 + max(0, 2 - x) * .4; // la vague part du ventre et gagne la queue
    if (v < wave) return LIVERY.main;
    if (v < wave + 1.7) return LIVERY.band;
    for (const d of [hx + 2, 13, -hx + 6]) if (abs(x - d) < 1.6 && v > -q * .34 && v < q * .42 && abs(y) > q * .6) return v > q * .06 && v < q * .28 ? r.glass : steel;
    if (v > q * .04 && v < q * .04 + 1.8 && x < hx + 7 && x > -hx - 4 && mod(x, 2.6) < 1.5) return r.glass;
    return skinAt(x, v, q);
  };
  const upper: Tex = (x, y, z) => {
    const v = z - deck;
    if (x > hx + 5.6 && x < hx + 10.6 && v > qd * .16 && v < qd * .66) return r.dglass;
    if (v > qd * .12 && v < qd * .12 + 1.7 && x < hx + 2 && x > 5 && mod(x, 2.6) < 1.5) return r.glass;
    return skin(x, y, z, 0, 0, 0);
  };
  const half = span / 2, body = M('#f8f6f1', { tex: skin }), top = M('#f8f6f1', { tex: upper }), plainWing = wingMat('#e4eaf2', half), tail = tailMat('#d5dce6');
  // de face, on voit surtout le dessus : deux bandes de couleur sur chaque aile
  const wing: Mat = { ...plainWing, tex: (x, y, z, a, b, c) => { const k = abs(y) / half; return k > .6 && k < .69 ? LIVERY.main : k > .71 && k < .74 ? LIVERY.band : plainWing.tex!(x, y, z, a, b, c); } };
  m.cyl('x', 0, cz, q, -hx, hx, body);
  m.ell(hx, 0, cz, L * .21, q, q, body);
  m.ell(-hx, 0, cz + q * .2, L * .23, q * .96, q * .8, body);
  m.cyl('x', 0, deck, qd, 4, hx, top); m.ell(hx, 0, deck, 14, qd, qd, top); m.ell(4, 0, deck - .6, 20, qd, qd, top);
  const wz = cz - q * .6, lead = (y: number) => chord * .62 - y * .64;
  m.box(-chord * .55, -q * .82, cz - q * 1.03, chord * .62, q * .82, cz - q * .45, tail);
  for (const s of [1, -1]) {
    const tip = lead(half);
    m.ext('z', [[lead(0), 0], [-chord * .5, 0], [-chord * .62, s * half * .4], [lead(half * .4), s * half * .4]], wz, wz + 2, wing);
    m.ext('z', [[lead(half * .4), s * half * .4], [-chord * .62, s * half * .4], [tip - 6, s * half], [tip, s * half]], wz, wz + 1.7, wing);
    m.ext('y', [[tip, wz], [tip - 6, wz], [tip - 10.4, wz + 9.4], [tip - 7, wz + 9.4]], s * half - .7, s * half + .7, livery);
    for (const [y, R] of [[eng, 4.1], [eng * 1.92, 3.7]] as const) {
      const ex = lead(y);
      m.box(ex - 8, s * y - .6, wz - 2, ex + 1, s * y + .6, wz + .4, C.steel);
      m.cyl('x', s * y, wz - R * .9, R, ex - 5, ex + 6.4, { ...livery, tex: (x) => x > ex + 4.8 ? r.steel : x > ex + 3 ? LIVERY.band : x < ex - 3.4 ? S(r.steel, -1) : undefined });
      m.ell(ex + 6.3, s * y, wz - R * .9, .8, R * .78, R * .78, C.ink);
    }
    m.ext('z', [[-L * .37, 0], [-L * .47, 0], [-L * .525, s * span * .19], [-L * .465, s * span * .19]], cz + q * .55, cz + q * .55 + 1.5, tail);
    for (const x of [-7.4, -2.6]) m.cyl('y', x, 2.3, 2.3, s * q * .62 - 1.6, s * q * .62 + 1.6, C.rubber);
    m.box(-5.8, s * q * .62 - .6, 2, -4.2, s * q * .62 + .6, cz - q * .5, C.steel);
  }
  const root = cz + q * .7, height = L * .2;
  m.ext('y', [[-L * .27, root], [-L * .47, root], [-L * .535, root + height], [-L * .455, root + height]], -1.1, 1.1, { ...livery, tex: (x, _y, z) => { const h = (z - root) / height, k = h + (x + L * .4) / (L * .3); return h > .86 || (k > .3 && k < .44) ? LIVERY.band : undefined; } });
  m.cyl('y', hx + 2, 2, 2, -1.7, 1.7, C.rubber);
  m.box(hx + 1.3, -.6, 1.8, hx + 2.7, .6, cz - q * .5, C.steel);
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

/** Très gros-porteur : deux ponts complets de bout en bout, un front haut, des ailes de goéland et une épine de couleur du nez à la dérive. */
function superjumbo({ L, R: q, span, g, chord, eng = 0 }: PlaneSpec): Model {
  const m = new Model(), cz = g + q, hx = L * .28, livery = { ...C.white, r: LIVERY.main }, steel = S(C.steel.r, 1), deck = cz + q * .86, qd = q * .9, half = span / 2;
  const doors = [40, 27, -8, -hx + 4];
  const skin: Tex = (x, y, z) => {
    const v = z - cz, w = z - deck, wave = -q * .58 + max(0, -4 - x) * .5;
    // l'épine : une bande de couleur sur le dos, qui s'élargit vers la dérive
    const spine = q * (.2 + max(0, 30 - x) * .006);
    if (w > qd * .3 && abs(y) < spine) return LIVERY.main;
    if (w > qd * .3 && abs(y) < spine + 1.5) return LIVERY.band;
    if (v < wave) return LIVERY.main;
    if (v < wave + 1.7) return LIVERY.band;
    // poste de pilotage entre les deux ponts, en bandeau
    if (x > hx + 8 && v > q * .5 && v < q * .84) return r.dglass;
    if (abs(y) > q * .5) {
      for (const d of doors) if (abs(x - d) < 1.6) { if (v > -q * .34 && v < q * .4) return v > q * .06 && v < q * .28 ? r.glass : steel; if (d !== doors[1] && w > -qd * .1 && w < qd * .58) return w > qd * .22 && w < qd * .42 ? r.glass : steel; }
      if (mod(x, 2.6) < 1.5 && x > -hx - 6 && x < hx + 7 && ((v > q * .04 && v < q * .04 + 1.8) || (w > qd * .2 && w < qd * .2 + 1.8))) return r.glass;
    }
    return skinAt(x, v, q);
  };
  const body = M('#f8f6f1', { tex: skin }), plain = wingMat('#e4eaf2', half), tail = tailMat('#d5dce6');
  const wing: Mat = { ...plain, tex: (x, y, z, a, b, c) => { const k = abs(y) / half; return k > .5 && k < .56 ? LIVERY.band : k > .58 && k < .76 ? LIVERY.main : k > .78 && k < .81 ? LIVERY.band : plain.tex!(x, y, z, a, b, c); } };
  m.cyl('x', 0, cz, q, -hx, hx, body); m.cyl('x', 0, deck, qd, -hx, hx, body); m.box(-hx, -q * .94, cz, hx, q * .94, deck, body);
  m.ell(hx, 0, cz, L * .2, q, q, body); m.ell(hx, 0, deck, L * .15, qd, qd, body); m.ell(hx, 0, (cz + deck) / 2, L * .19, q * .95, q * .95, body);
  m.ell(-hx, 0, cz + q * .3, L * .21, q * .95, q * .8, body); m.ell(-hx, 0, deck, L * .22, qd * .96, qd * .86, body);
  const wz = cz - q * .6, lead = (y: number) => chord * .66 - y * .66;
  m.box(-chord * .55, -q * .88, cz - q * 1.03, chord * .64, q * .88, cz - q * .4, tail);
  for (const s of [1, -1]) {
    const tip = lead(half), knee = half * .42;
    // aile en deux pans : le premier large et montant, le second effilé
    m.slab([[lead(0), 0, wz], [-chord * .56, 0, wz], [-chord * .64, s * knee, wz + 2.4], [lead(knee), s * knee, wz + 2.4]], [0, 0, 2.6], wing);
    m.slab([[lead(knee), s * knee, wz + 2.4], [-chord * .64, s * knee, wz + 2.4], [tip - 7, s * half, wz + 4], [tip, s * half, wz + 4]], [0, 0, 1.9], wing);
    m.ext('y', [[tip, wz + 4], [tip - 7, wz + 4], [tip - 13, wz + 16], [tip - 9.4, wz + 16]], s * half - .8, s * half + .8, livery); m.ext('y', [[tip - 1, wz + 4.4], [tip - 6, wz + 4.4], [tip - 8, wz - .6]], s * half - .8, s * half + .8, livery);
    for (const [y, R] of [[eng, 5], [eng * 1.8, 4.5]] as const) {
      const ex = lead(y), h = wz + 1 - R * .8;
      m.box(ex - 8, s * y - .7, h, ex + 1, s * y + .7, wz + 2.6, C.steel);
      m.cyl('x', s * y, h, R, ex - 5, ex + 7.4, { ...C.white, tex: (x) => x > ex + 5.6 ? r.steel : x > ex + .6 ? LIVERY.main : x > ex - .8 ? LIVERY.band : x < ex - 3.4 ? S(r.steel, -1) : undefined });
      m.ell(ex + 7.3, s * y, h, .9, R * .8, R * .8, C.ink); m.ell(ex + 7.7, s * y, h, .9, R * .26, R * .26, C.white);
    }
    m.ext('z', [[-L * .355, 0], [-L * .47, 0], [-L * .53, s * span * .2], [-L * .465, s * span * .2]], deck, deck + 1.6, tail);
    for (const x of [-11, -6, -1]) m.cyl('y', x, 2.4, 2.4, s * q * .62 - 1.8, s * q * .62 + 1.8, C.rubber);
    m.box(-7, s * q * .62 - .7, 2, -5, s * q * .62 + .7, cz - q * .5, C.steel);
  }
  const root = deck + qd * .5, height = L * .22;
  m.ext('y', [[-L * .24, root], [-L * .47, root], [-L * .54, root + height], [-L * .45, root + height]], -1.3, 1.3, { ...livery, tex: (x, _y, z) => { const h = (z - root) / height, k = h + (x + L * .4) / (L * .3); return h > .86 || (k > .1 && k < .22) || (k > .34 && k < .46) ? LIVERY.band : undefined; } });
  m.cyl('y', hx + 2, 2.1, 2.1, -1.9, 1.9, C.rubber);
  m.box(hx + 1.2, -.7, 1.8, hx + 2.8, .7, cz - q * .5, C.steel);
  return m;
}

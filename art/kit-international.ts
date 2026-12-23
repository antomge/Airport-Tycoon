import { VEE } from '../src/scene/plans/international.ts';
import { tone } from './decor.ts';
import { M, Model, ramp, S, type Mat, type Tex } from './engine.ts';
import { C, mod, r } from './props.ts';

/** Architecture de l'international : l'arche de verre et les passerelles. */
const { PI, abs, cos, sin, atan2, hypot, SQRT1_2 } = Math;
const violet = tone('main', '#7a5cf0'), gilt = ramp('#f0c463'), pearl = ramp('#fcfbff'), bulb = ramp('#fff1c2', { glow: '#fff3c4' });

/** hauteur du sommet de l'arche, et demi-largeur dans la direction x − y */
export const ARCH = { top: 88, wide: VEE.c / 2 };
/** Grande coque de verre à l'angle du terminal, ouverte de face : un soleil levant dans un cadre blanc. `dawn` : anneaux, du centre au bord. */
export function shell(m: Model, dawn: number[], deep: number): void {
  const { c } = VEE, { top, wide } = ARCH, high = top / SQRT1_2;
  const glass: Tex = (x, y, z) => {
    const u = (x - y) / 2 / wide, v = z / top, d = hypot(u, v), a = mod(atan2(v, u), PI);
    if (z < 3) return deep;
    if (z < 4.2) return r.white;
    const ray = abs(mod(a + PI / 24, PI / 12) - PI / 24) * d * 76, ring = [.3, .54, .78].some((k) => abs(d - k) * 78 < .8);
    if (ring || (d > .3 && ray < .75)) return r.white;
    const n = dawn[d < .3 ? 0 : d < .54 ? 1 : d < .78 ? 2 : 3]!, shine = mod(u * 52 + z, 34);
    return shine < 5 || (shine > 8 && shine < 9.6) ? S(n, 1) : n;
  };
  m.at(0, 0, 0, () => { m.dome(c, c, 0, c, c, high, M('#cbc6fa', { ns: 1, u: 1, tex: glass }), (x, y) => x + y < c); });
  // cadre : une bande blanche bordée de violet et d'or, piquée d'ampoules
  const at = (t: number, k: number): [number, number, number] => { const s = wide * k * cos(t); return [wide + s - 3, wide - s - 3, (top + (k - 1) * 90) * sin(t)]; };
  const band = M('#fcfbff', { ns: 1, tex: (x, y, z, nx, ny, nz) => {
    const n = 24, s = (x - y) / 2, d = hypot(s / wide, z / top);
    if (nz > .75) return undefined;
    if (nx + ny < .9) return undefined;
    if (d < 1.03) return S(violet, 1);
    if (d > 1.115) return S(gilt, 1);
    const t = atan2(z / top, s / wide) / PI * n;
    return d > 1.05 && d < 1.09 && mod(t, 1) > .4 && mod(t, 1) < .72 ? S(bulb, 1) : S(pearl, 1);
  } });
  m.at(0, 0, 0, () => { for (let i = 0; i < 28; i++) { const [a, b] = [i * PI / 28, (i + 1) * PI / 28]; m.slab([at(a, 1), at(b, 1), at(b, 1.13), at(a, 1.13)], [6, 6, 0], band); } });
  m.lamp(wide + 4, wide + 4, 40, 78, [255, 206, 160], .45);
}

/** Passerelle : un couloir vitré sur piliers part du mur vers le tarmac. Sans `arms`, il finit par une rotonde ; sinon, un bras vitré tourne vers chaque porte de l'avion. */
export function jetty(m: Model, axis: 'x' | 'y', ends: number[], arms?: number[], hue = violet): void {
  const end = Math.min(...ends), swap = axis === 'x', lean = (far: boolean): Mat => M('#f8f6fd', { tex: (x, y, z, nx, _ny, nz) => {
    const [u, side] = far === swap ? [y, nx > .9] : [x, nx < .9];
    if (nz > .9) return mod(u, 14) < 1.2 ? hue : undefined;
    return side || nz < -.9 ? (z > 12.4 && z < 17.6 ? (mod(u, 7) < 1.2 ? undefined : r.glass) : z < 11 ? hue : undefined) : z > 12 && z < 18 ? r.glass : undefined;
  } });
  const box = (a0: number, b0: number, z0: number, a1: number, b1: number, z1: number, mat: Mat) => (swap ? m.box(b0, a0, z0, b1, a1, z1, mat) : m.box(a0, b0, z0, a1, b1, z1, mat));
  const leg = (a: number, b: number, w: number) => { box(a - w, b - w, 0, a + w, b + w, 9.6, C.steel); box(a - w - 1.6, b - w - 1.6, 0, a + w + 1.6, b + w + 1.6, 1.6, C.dark); };
  const drum = (a: number, b: number) => m.cyl('z', swap ? b : a, swap ? a : b, 7.4, 9, 20.4, M('#f8f6fd', { tex: (x, y, z, _nx, _ny, nz) => { const [p, q] = swap ? [x - b, y - a] : [x - a, y - b]; return nz > .9 ? (hypot(p, q) > 6 ? hue : undefined) : z > 12 && z < 17.6 ? (mod(atan2(q, p) * 4, 2) < .4 ? undefined : r.glass) : undefined; } }));
  box(-5, end + (arms ? 0 : 8), 9.6, 5, -1, 19.6, lean(false));
  if (!arms) drum(0, end + 3);
  leg(0, end + 3, 2.2); leg(0, end * .45, 1.4);
  arms?.forEach((reach, i) => { const b = ends[i]!; box(reach, b - 4.6, 9.6, -5, b + 4.6, 19.4, lean(true)); drum(0, b); leg(reach + 6, b, 1.4); });
  m.lamp(swap ? end * .4 : 0, swap ? 0 : end * .4, 14, 30, [255, 224, 160], .8);
}

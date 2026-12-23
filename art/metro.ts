import { tone } from './decor.ts';
import { hash, M, Model, ramp, S, type Tex } from './engine.ts';
import { C, mod, r } from './props.ts';

/** Voiture du train automatique, le long de x, 25 de long. `kind` : 0, tête côté −x ; 1, milieu ; 2, tête côté +x ; 3, une seule voiture à deux têtes. `look` : 0, navette ronde ; 1, rame effilée au toit de verre. */
const { abs, floor } = Math;
const HEADS = ['#a86d45', '#f6c79d', '#5a3b32', '#e2a878', '#33272b', '#c96a34'].map((c) => ramp(c)), TOPS = ['#ff6d57', '#4b93e6', '#ffc93a', '#8c5bb5', '#f8f6f1', '#1fb3a7'].map((c) => ramp(c));
export function metroCar(look: number, kind: number, m = new Model()): Model {
  const jade = tone('main', '#0c9a70'), deep = tone('deep', '#0b5c52'), band = look ? ramp('#e08a4a') : jade, led = ramp('#9dffd8', { glow: '#7dffd0' });
  const win = ramp('#a9e4ea', { glow: '#ffe9b4' }), winL = ramp('#dcf7f8', { glow: '#fff4d0' }), lo = kind === 0 || kind === 3, hi = kind >= 2, H = look ? 12.6 : 12;
  /** flanc : portes, vitres et voyageurs */
  const side = (x: number, z: number): number | undefined => {
    const door = Math.min(abs(x - 5.2), abs(x + 5.2));
    if (z < 2.6) return r.ink;
    if (door < 2.7) return door > 2.1 ? (look ? band : jade) : z > 10.4 ? led : z < 3.6 ? deep : abs(door) < .5 ? S(r.white, -1) : z > 4.4 ? S(win, 1) : r.white;
    if (z < 4.4) return look ? (z > 3.6 ? band : jade) : jade;
    if (z > 5 && z < 9.6) {
      const k = floor((x + 13) / 2.9), h = hash(k + kind * 9, look + 3);
      if (h > .42 && abs(mod(x + 13, 2.9) - 1.4) < 1) return z > 7.4 ? HEADS[floor(h * 97) % 6] : TOPS[floor(h * 61) % 6];
      return mod(x - z, 9) < 1.6 ? winL : win;
    }
    return z > 10.6 && look ? jade : undefined;
  };
  const skin: Tex = (x, y, z, nx, ny, nz) => {
    if (nz > .8) return look ? (abs(y) < 2.8 && abs(x) < 10 ? (mod(x + 12.5, 5) < .9 ? r.white : mod(x + y, 11) < 2 ? winL : win) : abs(y) > 4 ? jade : undefined) : abs(y) < 1.6 && mod(x + 12.5, 8) < 5 ? S(r.steel, 1) : abs(y) > 4 ? jade : undefined;
    if (abs(ny) > .8) return side(x, z);
    if (abs(nx) > .2) { // face avant : pare-brise, phares, girouette
      if (z < 2.6) return r.ink;
      if (z > 5 && z < 9.8 && abs(y) < 4) return abs(y) < .4 ? r.ink : r.dglass;
      if (z > 10 && z < 11.4 && abs(y) < 2.6) return r.amber;
      if (z > 3 && z < 4.4 && abs(y) > 2.4 && abs(y) < 4.4) return C.lampOn.r;
      return z < 4.6 ? jade : look && z < 5 ? band : undefined;
    }
    return undefined;
  };
  const body = M('#f7faf8', { tex: skin }), a = lo ? -9.4 : -12, b = hi ? 9.4 : 12;
  m.box(-10, -3.4, 0, 10, 3.4, 1.8, C.ink);
  m.box(a, -5, 1.6, b, 5, H, body);
  const nose = (s: number) => m.ext('y', look ? [[s * 9.4, 1.6], [s * 13.4, 1.6], [s * 14, 4.4], [s * 11.4, 10.4], [s * 9.4, H]] : [[s * 9.4, 1.6], [s * 12.4, 1.6], [s * 12.8, 5], [s * 12, 10.6], [s * 9.4, H]], -5, 5, body);
  if (lo) nose(-1); if (hi) nose(1);
  if (!lo) m.box(-12.6, -3.8, 2.4, -12, 3.8, H - 1, C.ink); if (!hi) m.box(12, -3.8, 2.4, 12.6, 3.8, H - 1, C.ink);
  if (!look) m.box(-4, -2, H, 4, 2, H + 1, C.steel);
  return m;
}

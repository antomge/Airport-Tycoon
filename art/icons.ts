import { ISO, M, Model, ramp, render, table, type Cam } from './engine.ts';
import { person, type Look } from './people.ts';
import { LIVERY, plane, PLANES, vip } from './planes.ts';
import { png } from './png.ts';
import { C, CAR, P, r, sign, stripes } from './props.ts';

/** Icônes de 32 × 32, dessinées avec les mêmes objets que le jeu. */
const SIZE = 32;
const build = (f: (m: Model) => void) => { const m = new Model(); f(m); return m; };
const MODELS: Record<string, () => Model> = {
  checkin: () => build((m) => P.desk(m, 13)),
  security: () => build(P.arch),
  gate: () => build((m) => { m.box(0, 0, 0, 3, 3, 20, C.coral); m.box(15, 0, 0, 18, 3, 20, C.coral); m.box(0, 0, 20, 18, 3, 26, C.coral); m.box(3, 0, 0, 15, 1, 20, C.glass); m.box(4, 3, 20, 14, 4, 26, C.yellow); }),
  baggage: () => build((m) => { m.at(0, 0, 0, (q) => P.suitcase(q, C.coral)); m.at(6.4, 0, 0, (q) => P.suitcase(q, C.blue)); m.at(3, 0, 5, (q) => P.suitcase(q, C.yellow)); m.at(1, 4, 0, (q) => P.suitcase(q, C.teal)); }),
  carousel: () => build((m) => { P.carousel(m, 22, 20); m.at(6, 17, 4, (q) => P.suitcase(q, C.coral)); }),
  vending: () => build(P.vending),
  coffee: () => build((m) => { m.box(0, 6, 0, 20, 11, 8, C.wood); m.box(-.6, 5.4, 8, 20.6, 11.6, 9.2, C.white); m.box(0, 0, 0, 20, 1.6, 23, C.cream); m.box(5, 1.6, 9.4, 16, 2.6, 20, sign('#35435f', '#ffd89a', 'cup', 5, 9.4, 11, 10.6)); m.ext('x', [[1, 25], [12, 20], [12, 21.6], [1, 27]], -1, 21, stripes('#ff6d57', '#f8f6f1', 3.7)); }),
  press: () => build((m) => { for (const [y, h, c] of [[0, 19, C.blue], [4, 13, C.coral], [8, 7, C.yellow]] as const) { m.box(0, y, 0, 15, y + 3.6, h, C.ink); m.box(1, y + 3.6, h - 6, 7, y + 4.6, h + 1.4, C.white); m.box(8, y + 3.6, h - 6, 14, y + 4.6, h + 1.4, c); } }),
  tourism: () => plane(PLANES.tourism, .4),
  turboprop: () => plane(PLANES.turboprop, .4),
  jet: () => plane(PLANES.jet, 0),
  parking: () => build((m) => {
    m.box(-1, -7, 0, 1, -5, 12, C.dark);
    m.box(-9, -7.4, 7, 9, -5, 27, M('#3f8cf0', { glow: '#3f8cf0', tex: (x, _y, z, _nx, ny) => { const u = Math.floor(x + 5), v = Math.floor(z - 10); return ny > .9 && u >= 0 && u < 10 && v >= 0 && v < 14 && (u < 3 || (v > 4 && u < 9 && (v < 7 || v > 11)) || (u > 6 && v > 5 && v < 13)) ? r.white : undefined; } }));
    for (const p of CAR.car('#ff6d57').p) m.solid(p, 9, 3, 0);
  }),
  cafe: () => build((m) => {
    m.cyl('z', 0, 0, 10.5, 0, 1.4, C.white); m.cyl('z', 0, 0, 5, 1.4, 3, C.white);
    m.cyl('z', 0, 0, 7.4, 3, 13, M('#f8f6f1', { tex: (x, y, z, _nx, _ny, nz) => nz > .9 ? (Math.hypot(x, y) < 6.2 ? (Math.hypot(x + 1, y - 1) < 2.6 ? C.cream.r : ramp('#8a5636')) : undefined) : z > 5.4 && z < 9.6 ? ramp('#3f8cf0') : undefined }));
    m.box(6.6, -4.6, 5, 11, -3, 6.4, C.white); m.box(9.6, -4.6, 5, 11, -3, 11, C.white); m.box(6.6, -4.6, 9.8, 11, -3, 11.2, C.white);
    for (const [x, y] of [[-3, 1], [2, -2]] as const) for (let i = 0; i < 3; i++) m.box(x + i % 2, y - i % 2, 16 + i * 2.4, x + 1.4 + i % 2, y + 1.4 - i % 2, 18.4 + i * 2.4, M('#dbe6f2', { o: 0, ns: 1 }));
  }),
  souvenirs: () => build((m) => {
    m.cyl('z', 0, 0, 7.4, 0, 3, C.woodD); m.cyl('z', 0, 0, 6.4, 3, 4.4, C.yellow);
    m.ell(0, 0, 11, 8.6, 8.6, 8.2, M('#a9def4', { tex: (x, y, z) => {
      const u = x - y, v = z - (x + y) / 2; // ce qu'on voit à travers le verre : neige, sapin et petite tour
      if (v < 2) return r.white;
      if (Math.abs(u - 4) < 1.6 && v < 9) return v > 7 ? r.coral : r.steel;
      if (Math.abs(u - 4) < 2.8 && v >= 9 && v < 12) return r.dglass;
      if (Math.abs(u - 4) < 2 && v >= 12 && v < 13.4) return r.coral;
      if (v < 11 && Math.abs(u + 4.4) < (11 - v) * .5) return C.leafD.r;
      const s = Math.floor(u / 2) * 7 + Math.floor(v / 2) * 13;
      return s % 11 === 0 || (u < -7 && v > 8 && v < 13) ? r.white : undefined;
    } }));
  }),
  'event-vip': vip,
  'event-rush': CAR.coach,
  'event-bag': () => build((m) => { m.box(-6, -3, 1, 6, 3, 14, M('#ff6d57', { tex: (x, _y, z, _nx, ny) => ny > .9 && (Math.abs(x) > 3.4 && Math.abs(x) < 4.8) ? r.yellow : ny > .9 && Math.hypot(x, z - 7.6) < 2 ? r.white : undefined })); m.box(-2.6, -.8, 14, -1.4, .8, 17.6, C.dark); m.box(1.4, -.8, 14, 2.6, .8, 17.6, C.dark); m.box(-2.6, -.8, 17, 2.6, .8, 18.4, C.dark); for (const x of [-4.4, 4.4]) m.cyl('y', x, 1, 1, -2.4, 2.4, C.rubber); }),
  flight: () => build((m) => { m.box(-7, -7, 0, 7, 7, 4, C.white); m.cyl('z', 0, 0, 4, 4, 18, C.white); m.cyl('z', 0, 0, 7, 18, 20, C.steel); m.cyl('z', 0, 0, 6.4, 20, 26, C.glass); m.cyl('z', 0, 0, 7.4, 26, 28, C.coral); }),
};
const ALIAS: Record<string, string> = { services: 'checkin', shops: 'vending', planes: 'turboprop' };

const PAL: Record<string, string> = { o: '#b8731a', y: '#ffcf4a', w: '#fff3c2', d: '#eaa62c', t: '#1fb3a7', T: '#15878a', i: '#35435f', s: '#b3bece', S: '#8b98b2', W: '#fbfaf6', r: '#ff6d57', R: '#d94f49' };
const BITMAPS: Record<string, string[]> = {
  coin: ['...ooooo...', '..oyyyyyo..', '.oywwyyyyo.', 'oywyyoyyyyo', 'oywyoooyyyo', 'oyyyoyyyyyo', 'oyyyoooyyyo', 'oyyyyyoyydo', 'oyyyoooydyo', '.oyyyoyydo.', '..oydddyo..', '...ooooo...'],
  wing: ['...........', '.......ttt.', '.....tttWt.', '...ttttWtt.', '.tttttWttt.', 'ttttttttt..', '.Tttttttt..', '..TTttttt..', '....TTtt...', '......TT...', '...........'],
  settings: ['....sss....', '.ss.sss.ss.', '.sssssssss.', '..sssssss..', 'ssss...ssss', 'ssss...ssss', 'SSSS...SSSS', '..SSSSSSS..', '.SSSSSSSSS.', '.SS.SSS.SS.', '....SSS....'],
  lock: ['...iiiii...', '..ii...ii..', '..ii...ii..', '..ii...ii..', '.yyyyyyyyy.', '.yyyyyyyyy.', '.yyyyiyyyy.', '.yyyyiyyyy.', '.yyyyiyyyy.', '.ddddddddd.', '...........'],
  alert: ['.....r.....', '....rrr....', '....rrr....', '...rrWrr...', '...rrWrr...', '..rrrWrrr..', '..rrrWrrr..', '.rrrrrrrrr.', '.rrrrWrrrr.', 'RRRRRRRRRRR', '...........'],
};

type Dot = [x: number, y: number, code: number];

/** Portrait de face, en buste : des volumes pour les ombres, puis le visage posé à la main. */
const FACE: Cam = { d: [0, 1, .3], o: (x, y) => [x, y / .3], p: (x, y, z) => [x, y * .3 - z] };
interface Bust { skin: string; blush: string; shirt: string; build(m: Model): void }
const BUSTS: Record<string, Bust> = {
  // accueil : veste bleue, foulard jaune, micro-casque
  'team-services': { skin: '#a86d45', blush: '#c9785a', shirt: '#2d5fb4', build(m) {
    const hair = M('#33272b');
    m.ell(0, -2.4, 20.6, 8.2, 6.6, 7.6, hair); m.ell(0, -4, 27.6, 4, 3.6, 3.4, hair); m.ell(-3.4, 2.4, 24.4, 4.8, 3.2, 2.8, hair); m.ell(3.8, 2.4, 24.8, 4, 3, 2.4, hair);
    m.ell(0, 3.4, 8.6, 4.6, 3, 2.6, C.yellow); m.ext('y', [[-1, 7.4], [1.4, 7.4], [3.4, 1.4], [.4, 1.4]], 5.6, 6.6, C.yellow);
    m.ell(-7.6, 0, 18, 1.8, 2.4, 2.8, C.ink); m.ell(7.6, 0, 18, 1.8, 2.4, 2.8, C.ink);
  } },
  // boutiques : tablier turquoise, lunettes rondes, barbe rousse
  'team-shops': { skin: '#f6c79d', blush: '#f29d85', shirt: '#f8f6f1', build(m) {
    const hair = M('#c96a34');
    m.ell(0, -2.4, 21, 7.8, 6.4, 7.2, hair); m.ell(-2.6, 1.6, 26, 5, 4, 3, hair); m.ell(3, 1.4, 25.6, 4.6, 3.8, 2.8, hair); m.ell(0, 3, 12.6, 5.6, 3.9, 3.4, hair);
    m.box(-5.4, 4, 0, 5.4, 6.4, 6.4, C.teal); m.box(-5.4, 3.4, 6, -3.8, 5.4, 9.6, C.teal); m.box(3.8, 3.4, 6, 5.4, 5.4, 9.6, C.teal); m.box(-2, 6.2, 1, 2, 6.8, 3.4, C.white);
  } },
  // piste : casquette, gilet fluo, casque antibruit autour du cou
  'team-runway': { skin: '#e2a878', blush: '#e8876c', shirt: '#ff8a4d', build(m) {
    const hair = M('#4a3240');
    m.ell(0, -3, 19.4, 7.6, 5.6, 7, hair); m.ell(-7.6, -2, 12.4, 2.6, 2.6, 5.4, hair);
    m.ell(0, -1, 24.4, 7.8, 6.8, 4.6, C.yellow); m.ext('z', [[-6.4, 3], [6.4, 3], [4.6, 9.4], [-4.6, 9.4]], 22.4, 23.6, M('#e8a51e')); m.box(-1.6, 5.4, 24.6, 1.6, 6.2, 27.4, C.white);
    for (const s of [-1, 1]) { m.box(s * 5.6 - 1, 4, 0, s * 5.6 + 1, 6.2, 8, M('#fff3b0')); m.cyl('x', 3.4, 9.4, 2.6, s * 5 - 1.4, s * 5 + 1.4, C.coral); }
  } },
};
function bust({ skin, blush, shirt, build: extra }: Bust): Dot[] {
  const m = new Model(), face = M(skin);
  m.ell(0, 0, 1, 12.6, 5.4, 8, M(shirt)); m.cyl('z', 0, 0, 2.8, 5, 12, face); m.ell(0, .6, 18.4, 6.8, 6, 7, face);
  m.at(0, 0, 0, extra);
  const k = render(m, FACE, SIZE, SIZE, 16, 31, { shadow: false }), dots = Array.from(k.code).flatMap((c, i): Dot[] => (c >= 0 ? [[i % SIZE, Math.floor(i / SIZE), c]] : []));
  const put = (x: number, y: number, c: number, tone = 3) => dots.push([x, y, c * 5 + tone]), eye = ramp('#2b2f45'), pink = ramp(blush), mouth = ramp('#a8474c'), white = r.white;
  for (const s of [0, 1]) { const at = (x: number) => (s ? 31 - x : x); for (const y of [15, 16]) put(at(13), y, eye); put(at(12), 18, pink); put(at(11), 18, pink); if (shirt === '#f8f6f1') { for (let a = -2; a < 3; a++) for (const b of [-2, 3]) if (Math.abs(a) < 2) put(at(13 + a), 15 + b, eye); for (const b of [-1, 0, 1, 2]) { put(at(11), 15 + b, eye); put(at(15), 15 + b, eye); } put(at(12), 14, white, 4); } }
  for (const x of [14, 15, 16, 17]) { put(x, 19, white); put(x, 20, mouth, 1); }
  put(13, 19, mouth, 1); put(18, 19, mouth, 1);
  if (shirt === '#2d5fb4') { put(9, 17, eye); put(9, 18, eye); put(10, 19, eye); put(11, 20, eye); put(12, 20, eye); }
  return dots;
}

function icon(m: Model, livery = 0): Dot[] {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const { bb } of m.p) for (let c = 0; c < 8; c++) { const [x, y] = ISO.p(bb[c & 1 ? 3 : 0], bb[c & 2 ? 4 : 1], bb[c & 4 ? 5 : 2]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min(1.25, (SIZE - 2) / Math.max(x1 - x0, y1 - y0)), cam: Cam = { d: ISO.d, o: (x, y) => ISO.o(x / k, y / k), p: (x, y, z) => { const [a, b] = ISO.p(x, y, z); return [a * k, b * k]; } };
  const r = render(m, cam, SIZE, SIZE, Math.round(SIZE / 2 - (x0 + x1) / 2 * k), Math.round(SIZE / 2 - (y0 + y1) / 2 * k));
  return Array.from(r.code).flatMap((code, i): Dot[] => (code >= 0 ? [[i % SIZE, Math.floor(i / SIZE), [LIVERY.main, LIVERY.band].includes(Math.floor(code / 5)) ? code + livery * 5 : code]] : []));
}
/** agrandit deux fois un dessin de 16 × 16 */
const twice = (dots: Dot[]): Dot[] => dots.flatMap(([x, y, c]) => [0, 1].flatMap((a) => [0, 1].map((b): Dot => [x * 2 + a, y * 2 + b, c])));
const portrait = (look: Look): Dot[] => {
  const { px } = person(3, look).walk[0]![0]![0]!;
  return twice(Array.from({ length: px.length / 4 }, (_, i): Dot => [8 + px[i * 4]!, 14 + px[i * 4 + 1]!, px[i * 4 + 3]!]));
};

export function iconFiles(): Record<string, Buffer> {
  // tout dessiner d'abord : les couleurs se déclarent en dessinant, la palette se lit ensuite
  const drawn: Record<string, Dot[]> = { pax: portrait({}), team: portrait({ bag: false, vest: true, cap: '#ffc93a', top: '#ff8a4d' }) };
  for (const [name, make] of Object.entries(MODELS)) drawn[name] = icon(make(), name === 'jet' ? 10 : 0);
  for (const [name, b] of Object.entries(BUSTS)) drawn[name] = bust(b);
  const day = table('day').out, out: Record<string, Buffer> = {};
  const save = (name: string, dots: Dot[], color: (code: number) => ArrayLike<number>) => {
    const px = new Uint8Array(SIZE * SIZE * 4);
    for (const [x, y, c] of dots) if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) px.set([...Array.from(color(c)), 255], (y * SIZE + x) * 4);
    out[name] = png(px, SIZE, SIZE, 4);
  };
  for (const [name, dots] of Object.entries(drawn)) save(name, dots, (c) => day.subarray(c * 3, c * 3 + 3));
  for (const [name, rows] of Object.entries(BITMAPS)) save(name, twice(rows.flatMap((row, y) => [...row].flatMap((c, x): Dot[] => (c === '.' ? [] : [[2 + x, 2 + y, parseInt(PAL[c]!.slice(1), 16)]])))), (n) => [n >> 16, n >> 8 & 255, n & 255]);
  for (const [to, from] of Object.entries(ALIAS)) out[to] = out[from]!;
  return out;
}

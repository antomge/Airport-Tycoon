import { ISO, Model, render, table, type Cam } from './engine.ts';
import { person, type Look } from './people.ts';
import { plane, PLANES } from './planes.ts';
import { png } from './png.ts';
import { C, P, sign, stripes } from './props.ts';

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

function icon(m: Model): Dot[] {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const { bb } of m.p) for (let c = 0; c < 8; c++) { const [x, y] = ISO.p(bb[c & 1 ? 3 : 0], bb[c & 2 ? 4 : 1], bb[c & 4 ? 5 : 2]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min(1.25, (SIZE - 2) / Math.max(x1 - x0, y1 - y0)), cam: Cam = { d: ISO.d, o: (x, y) => ISO.o(x / k, y / k), p: (x, y, z) => { const [a, b] = ISO.p(x, y, z); return [a * k, b * k]; } };
  const r = render(m, cam, SIZE, SIZE, Math.round(SIZE / 2 - (x0 + x1) / 2 * k), Math.round(SIZE / 2 - (y0 + y1) / 2 * k));
  return Array.from(r.code).flatMap((code, i): Dot[] => (code >= 0 ? [[i % SIZE, Math.floor(i / SIZE), code]] : []));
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
  for (const [name, make] of Object.entries(MODELS)) drawn[name] = icon(make());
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

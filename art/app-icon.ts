import { ISO, M, Model, ramp, render, table, type Cam, type Tex } from './engine.ts';
import { plane } from './planes.ts';
import { png } from './png.ts';
import { C, mod, r } from './props.ts';

/** L'icône de l'application : un aéroport de poche posé sur son socle, avec les objets du jeu. Dessinée sur 64 × 64, puis agrandie sans flou. */
export const GRID = 64;
/** le même dessin avec de la marge : Android découpe l'icône en rond et n'en garde que le milieu */
export const WIDE = 88;
/** l'icône d'une application Android : le téléphone la découpe à sa façon et ne garantit que le rond du milieu, 66 points sur 108 */
export const ADAPTIVE = 110;
const SUN = [0xff, 0xc9, 0x3a], HALO = [0xff, 0xdd, 0x7d];

const zoom = (k: number): Cam => ({ d: ISO.d, o: (x, y) => ISO.o(x / k, y / k), p: (x, y, z) => { const [a, b] = ISO.p(x, y, z); return [a * k, b * k]; } });
const RUNWAY = 32, SCALE = .68;

function airport(): Model {
  const m = new Model(), side = 46;
  const ground: Tex = (x, y, _z, _nx, _ny, nz) => {
    const v = Math.abs(y - RUNWAY);
    return nz < .9 || v >= 10 ? undefined : v > 8.4 || (v < 1 && mod(x, 9) < 5) ? r.white : ramp('#646f8b');
  };
  m.box(0, 0, -8, side, side, -2, M('#a8764a'));
  m.box(0, 0, -2, side, side, 0, M('#8fd273', { tex: ground }));
  m.at(2, 3, 0, (q) => { // l'aérogare et son toit turquoise
    q.box(0, 0, 0, 23, 14, 9, M('#f8f6f1', { tex: (_x, _y, z, nx, ny) => (nx > .9 || ny > .9) && z > 2 && z < 7 ? r.glass : undefined }));
    q.box(-1, -1, 9, 24, 15, 12.6, C.teal);
  });
  m.at(32, 5, 0, (q) => { // la tour de contrôle
    q.box(0, 0, 0, 7, 7, 19, C.white);
    q.box(-2.4, -2.4, 19, 9.4, 9.4, 26, M('#33507c', { tex: (x, y) => mod(x + y, 5) < 1 ? r.white : r.dglass }));
    q.box(-3, -3, 26, 10, 10, 29, C.coral);
  });
  return m;
}

/** le dessin, trois octets par pixel, sans transparence : c'est ce que demandent les magasins */
export function appIcon(size = GRID): Uint8Array {
  const px = new Uint8Array(size * size * 3), edge = (size - GRID) / 2, mid = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) px.set(Math.hypot(x - mid, y - mid) < 27 ? HALO : SUN, (y * size + x) * 3);
  const put = (m: Model, k: number, cx: number, cy: number) => {
    const { code } = render(m, zoom(k), size, size, cx + edge, cy + edge), day = table('day').out;
    code.forEach((c, i) => { if (c >= 0) px.set(day.subarray(c * 3, c * 3 + 3), i * 3); });
  };
  put(airport(), SCALE, 32, 25);
  // l'avion, un peu plus grand que nature, au milieu de la piste
  put(plane({ L: 32, R: 5.4, span: 30, g: 2.8, chord: 10.4, eng: 8, low: true }, 0), .74, Math.round(32 + (24 - RUNWAY - 1) * SCALE), Math.round(25 + (24 + RUNWAY + 1) / 2 * SCALE));
  return px;
}

/** ajoute la transparence, coins arrondis : pour l'onglet du navigateur et pour Windows, qui ne les arrondissent pas */
export function rounded(px: Uint8Array, size = GRID, radius = 13): Uint8Array {
  const out = new Uint8Array(size * size * 4), into = (v: number) => Math.max(0, radius - .5 - Math.min(v, size - 1 - v));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (Math.hypot(into(x), into(y)) < radius) out.set([...px.subarray((y * size + x) * 3, (y * size + x) * 3 + 3), 255], (y * size + x) * 4);
  return out;
}

/** Change la taille. Multiple exact : chaque pixel devient un carré net. Sinon : moyenne de ce que couvre chaque pixel. */
export function resize(px: Uint8Array, from: number, to: number, channels: 3 | 4): Uint8Array {
  const out = new Uint8Array(to * to * channels), k = from / to;
  for (let y = 0; y < to; y++) for (let x = 0; x < to; x++) {
    const sum = [0, 0, 0]; let seen = 0, all = 0;
    for (let v = Math.floor(y * k); v < (y + 1) * k; v++) for (let u = Math.floor(x * k); u < (x + 1) * k; u++) {
      const part = (Math.min(u + 1, (x + 1) * k) - Math.max(u, x * k)) * (Math.min(v + 1, (y + 1) * k) - Math.max(v, y * k)), i = (v * from + u) * channels, on = channels === 4 ? part * px[i + 3]! / 255 : part;
      all += part; seen += on;
      for (let q = 0; q < 3; q++) sum[q]! += px[i + q]! * on;
    }
    const o = (y * to + x) * channels;
    if (seen > 0) for (let q = 0; q < 3; q++) out[o + q] = Math.round(sum[q]! / seen);
    if (channels === 4) out[o + 3] = Math.round(seen / all * 255);
  }
  return out;
}

/** rassemble des PNG carrés dans un fichier .ico, celui des programmes Windows */
export function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let at = head.length;
  images.forEach(({ size, data }, i) => {
    const o = 6 + i * 16;
    head[o] = head[o + 1] = size & 255; // 256 s'écrit 0
    head.writeUInt16LE(1, o + 4);
    head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(data.length, o + 8);
    head.writeUInt32LE(at, o + 12);
    at += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

/** quatre pixels par carré : la finesse des meilleurs écrans */
export const androidIcon = (): Buffer => png(resize(appIcon(ADAPTIVE), ADAPTIVE, ADAPTIVE * 4, 3), ADAPTIVE * 4, ADAPTIVE * 4, 3);

/** tous les fichiers de l'icône ; leurs noms sont repris dans index.html, le manifeste du site et la version Windows */
export function appFiles(): Record<string, Buffer> {
  const full = appIcon(), wide = appIcon(WIDE), soft = rounded(full);
  const plain = (size: number) => png(resize(full, GRID, size, 3), size, size, 3), cut = (size: number) => png(resize(soft, GRID, size, 4), size, size, 4);
  return {
    'icon-192.png': plain(192), 'icon-512.png': plain(512), 'icon-1024.png': plain(1024),
    'icon-round.png': png(resize(wide, WIDE, 352, 3), 352, 352, 3),
    'favicon.png': cut(64),
    'icon.ico': ico([16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, data: cut(size) }))),
  };
}

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AirportId, ElementId } from '../src/sim/types.ts';
import { EMPTY, LIGHT_MAX, LUT_WIDTH, OBJECT, SHADED, type Manifest, type MapArt, type PatchRect, type Rect, type SpriteRect } from '../src/scene/format.ts';
import { ISO, M, Model, ORDER, rampCount, render, sprite, SUN, table, type Render, type Sprite } from './engine.ts';
import { iconFiles } from './icons.ts';
import { aerodrome } from './maps/aerodrome.ts';
import { regional } from './maps/regional.ts';
import { GLYPH_NAMES, glyph, person, type Look, type PersonSprites } from './people.ts';
import { LIVERY, plane, PLANES, type PlaneSpec } from './planes.ts';
import { png } from './png.ts';
import { CAR, P } from './props.ts';
import { STAGES } from './stages.ts';

/** Fabrique public/art à partir des modèles. Ne refait rien si les sources n'ont pas changé. */
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'public/art');
export const MAP = { w: 560, h: 560, ox: 280, oy: 250 };
const MODELS: Record<AirportId, () => Model> = { aerodrome, regional, national: regional };

function sourcesHash(): string {
  const files = [...fs.readdirSync(path.join(ROOT, 'art'), { recursive: true }).map((f) => path.join(ROOT, 'art', String(f))), path.join(ROOT, 'src/scene/routes.ts'), path.join(ROOT, 'src/scene/format.ts')]
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).sort();
  const h = createHash('sha256');
  for (const f of files) h.update(fs.readFileSync(f, 'utf8').replace(/\r/g, ''));
  return h.digest('hex').slice(0, 16);
}

/** image de travail : couleur codée et lumière */
export class Sheet {
  readonly a: Uint8Array; readonly l: Uint8Array;
  readonly w: number; readonly h: number;
  constructor(w: number, h: number) {
    this.w = w; this.h = h;
    this.a = new Uint8Array(w * h * 3);
    this.l = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) { this.a[i * 3] = EMPTY & 255; this.a[i * 3 + 1] = EMPTY >> 8; }
  }
  put(x: number, y: number, code: number, flags: number, depth: number): void {
    const i = (y * this.w + x) * 3;
    this.a[i] = code & 255;
    this.a[i + 1] = (code >> 8) | flags;
    this.a[i + 2] = Math.max(0, Math.min(255, Math.round(depth)));
  }
  light(x: number, y: number, r: number, g: number, b: number): void {
    const i = (y * this.w + x) * 3;
    [r, g, b].forEach((v, k) => { this.l[i + k] = Math.round(Math.min(1, v / LIGHT_MAX) * 255); });
  }
  copy(from: Sheet, r: Rect, x: number, y: number): void {
    for (let j = 0; j < r.h; j++) {
      const s = ((r.y + j) * from.w + r.x) * 3, d = ((y + j) * this.w + x) * 3;
      this.a.set(from.a.subarray(s, s + r.w * 3), d);
      this.l.set(from.l.subarray(s, s + r.w * 3), d);
    }
  }
}

/** range des rectangles en étagères, renvoie la hauteur utilisée */
function pack(rects: Rect[], width: number): number {
  let x = 0, y = 0, shelf = 0;
  for (const r of [...rects].sort((a, b) => b.h - a.h)) {
    if (x + r.w > width) { x = 0; y += shelf; shelf = 0; }
    r.x = x; r.y = y;
    x += r.w;
    shelf = Math.max(shelf, r.h);
  }
  return y + shelf;
}

const mapDepth = (z: number) => (z + 4) * 2;

/** zone de l'écran qu'un ensemble de solides peut changer : volume, ombre et lumière */
function reach(m: Model, from: number, lightsFrom: number): Rect {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const see = (sx: number, sy: number, r = 2) => { x0 = Math.min(x0, sx - r); x1 = Math.max(x1, sx + r); y0 = Math.min(y0, sy - r); y1 = Math.max(y1, sy + r); };
  for (const { bb } of m.p.slice(from)) for (let c = 0; c < 8; c++) {
    const x = bb[c & 1 ? 3 : 0], y = bb[c & 2 ? 4 : 1], z = bb[c & 4 ? 5 : 2];
    see(...ISO.p(x, y, z));
    see(...ISO.p(x - SUN[0] / SUN[2] * z, y - SUN[1] / SUN[2] * z, 0));
  }
  for (const [x, y, z, r] of m.lights.slice(lightsFrom)) see(...ISO.p(x, y, z), r * 1.5);
  x0 = Math.max(0, Math.floor(x0 + MAP.ox)); y0 = Math.max(0, Math.floor(y0 + MAP.oy));
  return { x: x0, y: y0, w: Math.min(MAP.w, Math.ceil(x1 + MAP.ox)) - x0, h: Math.min(MAP.h, Math.ceil(y1 + MAP.oy)) - y0 };
}

export interface Patch { sheet: Sheet; at: Rect; changed: number }
/** ce qui change dans la carte quand un élément passe au stade donné */
export function bakePatch(id: AirportId, base: Render, el: ElementId, stage: number): Patch {
  const m = MODELS[id](), solids = m.p.length, lights = m.lights.length;
  STAGES[id][el]!(m, stage);
  const zone = reach(m, solids, lights), r = render(m, ISO, zone.w, zone.h, MAP.ox - zone.x, MAP.oy - zone.y);
  const s = new Sheet(zone.w, zone.h);
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, changed = 0;
  for (let y = 0; y < zone.h; y++) for (let x = 0; x < zone.w; x++) {
    const i = y * zone.w + x, b = (y + zone.y) * MAP.w + x + zone.x, object = r.z[i]! > base.z[b]! + .3;
    const other = object || r.code[i] !== base.code[b] || r.sh[i] !== base.sh[b];
    const l = [0, 1, 2].map((q) => (object ? r.L[i * 3 + q]! : Math.max(0, r.L[i * 3 + q]! - base.L[b * 3 + q]!)));
    if (!other && l.every((v) => v < .02)) continue;
    if (other) { s.put(x, y, r.code[i]!, (object ? OBJECT : 0) | (r.sh[i] ? SHADED : 0), mapDepth(r.z[i]!)); changed++; }
    s.light(x, y, l[0]!, l[1]!, l[2]!);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const at = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, out = new Sheet(at.w, at.h);
  out.copy(s, at, 0, 0);
  return { sheet: out, at: { ...at, x: x0 + zone.x, y: y0 + zone.y }, changed };
}

export const bakeBase = (id: AirportId): Render => render(MODELS[id](), ISO, MAP.w, MAP.h, MAP.ox, MAP.oy);

function objectBox(p: Patch): Rect {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < p.sheet.h; y++) for (let x = 0; x < p.sheet.w; x++) if (p.sheet.a[(y * p.sheet.w + x) * 3 + 1]! & OBJECT && p.sheet.a[(y * p.sheet.w + x) * 3 + 1]! !== EMPTY >> 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: p.at.x + x0, y: p.at.y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** le nom change avec le contenu : après une mise à jour, aucune image ancienne ne peut rester en mémoire */
let stamp = '';
const save = (name: string, data: Buffer): string => { const f = `${name}.${stamp}.png`; fs.writeFileSync(path.join(OUT, f), data); return f; };

function bakeMap(id: AirportId): MapArt {
  const base = bakeBase(id), full = new Sheet(MAP.w, MAP.h);
  for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
    const i = y * MAP.w + x;
    full.put(x, y, base.code[i]!, base.sh[i] ? SHADED : 0, mapDepth(base.z[i]!));
    full.light(x, y, base.L[i * 3]!, base.L[i * 3 + 1]!, base.L[i * 3 + 2]!);
  }
  const elements: MapArt['elements'] = {}, hit: MapArt['hit'] = {}, all: { rect: PatchRect; patch: Patch }[] = [];
  for (const el of Object.keys(STAGES[id]) as ElementId[]) {
    const boxes: Rect[] = [];
    elements[el] = [1, 2, 3, 4, 5].map((stage) => {
      const patch = bakePatch(id, base, el, stage), rect = { x: 0, y: 0, w: patch.sheet.w, h: patch.sheet.h, px: patch.at.x, py: patch.at.y };
      all.push({ rect, patch });
      boxes.push(objectBox(patch));
      return rect;
    });
    hit[el] = boxes[0]!;
  }
  const width = 2048, height = pack(all.map((a) => a.rect), width), patches = new Sheet(width, height);
  for (const { rect, patch } of all) patches.copy(patch.sheet, { x: 0, y: 0, w: rect.w, h: rect.h }, rect.x, rect.y);
  const put = (name: string, px: Uint8Array, w: number, h: number) => save(`${id}-${name}`, png(px, w, h, 3));
  return {
    ...MAP, elements, hit,
    image: put('map', full.a, MAP.w, MAP.h), light: put('light', full.l, MAP.w, MAP.h),
    patches: put('patches', patches.a, width, height), patchLight: put('patches-light', patches.l, width, height),
  };
}

const YAWS = 48;
const quarter = Math.PI / 2;
export const STAFF: Look[] = [
  { bag: false, top: '#1fb3a7' }, { bag: false, vest: true, cap: '#ffc93a', top: '#ff8a4d' }, { bag: false, top: '#35435f', cap: '#ff6d57' },
  { bag: false, top: '#35435f', cap: '#35435f' }, { bag: false, top: '#f8f6f1' },
];
export const WALKERS = 16;

function sprites(): Record<string, Sprite> {
  const out: Record<string, Sprite> = {};
  const model = (f: (m: Model) => void) => { const m = new Model(); f(m); return m; };
  for (const [name, spec] of Object.entries(PLANES) as [string, PlaneSpec][]) for (let f = 0; f < 2; f++) {
    const m = plane(spec, f * Math.PI / 4), size = Math.ceil(Math.max(spec.L, spec.span) * .75 + 24);
    for (let y = 0; y <= YAWS / 4; y++) for (let p = 0; p < (y ? 1 : 4); p++) out[`${name}.${y}.${p}.${f}`] = sprite(m, { yaw: y * 2 * Math.PI / YAWS, pitch: p / 16, size });
  }
  ['#ff6d57', '#f8f6f1', '#4b93e6', '#ffc93a'].forEach((c, i) => [0, 1].forEach((d) => { out[`car${i}.${d}`] = sprite(CAR.car(c), { yaw: d * Math.PI, size: 26 }); }));
  [0, 1].forEach((d) => { out[`bus.${d}`] = sprite(CAR.bus(), { yaw: d * Math.PI, size: 42 }); });
  [CAR.tug(), CAR.cart(0), CAR.cart(1)].forEach((m, i) => [0, 1, 2, 3].forEach((d) => { out[`train${i}.${d}`] = sprite(m, { yaw: d * quarter, size: 20 }); }));
  ['#ff6d57', '#4b93e6', '#ffc93a', '#8c5bb5', '#ad7446', '#1fb3a7'].forEach((c, i) => { out[`bag${i}`] = sprite(model((m) => P.suitcase(m, M(c))), { size: 12 }); });
  const people = (name: string, p: PersonSprites) => {
    p.walk.forEach((flips, back) => flips.forEach((frames, flip) => frames.forEach((s, f) => { out[`${name}.${back}${flip}${f}`] = s; })));
    out[`${name}.sit`] = p.sit;
  };
  for (let i = 0; i < WALKERS; i++) people(`p${i}`, person(i + 1));
  STAFF.forEach((look, i) => people(`s${i}`, person(21 + i * 3, look)));
  for (const c of GLYPH_NAMES) out[`g${c}`] = glyph(c);
  // ombre sous les pieds, et repère du goulot
  out.foot = { px: [], shadow: [-2, 0, -1, 0, 0, 0, 1, 0, 2, 0, 3, 0, -1, -1, 0, -1, 1, -1, 2, -1] };
  out.alert = marker();
  const gold = M('#ffd76a', { glow: '#ffd76a' }).r * 5, light = M('#ffffff', { glow: '#ffffff' }).r * 5 + 3;
  const spark = (rows: string[]): Sprite => ({ px: rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === '.' ? [] : [x - 2, y - 2, 40, c === 'w' ? light : gold + 3]))), shadow: [] });
  out.spark0 = spark(['..y..', '..y..', 'yywyy', '..y..', '..y..']);
  out.spark1 = spark(['.....', '..y..', '.ywy.', '..y..']);
  out.spark2 = spark(['.....', '.....', '..y..']);
  return out;
}

function marker(): Sprite {
  const rows = ['..#########..', '.###########.', '#####www#####', '#####www#####', '#####www#####', '#####www#####', '######w######', '#############', '#####www#####', '.####www####.', '..#########..', '.....###.....', '......#......'];
  const red = M('#ff6d57', { glow: '#ff6d57' }).r * 5, white = M('#ffffff', { glow: '#ffffff' }).r * 5 + 3, px: number[] = [];
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') px.push(x - 6, y - 13, 60, c === 'w' ? white : red + (y > 9 ? 1 : 3)); }));
  return { px, shadow: [] };
}

function bakeSprites(): { atlas: string; rects: Record<string, SpriteRect> } {
  const rects: Record<string, SpriteRect> = {}, list = sprites(), drawn: { rect: SpriteRect; pts: number[]; step: number }[] = [];
  const add = (name: string, pts: number[], step: number) => {
    if (!pts.length) return;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < pts.length; i += step) { x0 = Math.min(x0, pts[i]!); x1 = Math.max(x1, pts[i]!); y0 = Math.min(y0, pts[i + 1]!); y1 = Math.max(y1, pts[i + 1]!); }
    const rect = { x: 0, y: 0, w: x1 - x0 + 1, h: y1 - y0 + 1, ox: x0, oy: y0 };
    rects[name] = rect;
    drawn.push({ rect, pts, step });
  };
  for (const [name, s] of Object.entries(list)) {
    add(name, s.px, 4);
    if (!name.endsWith('.1') || !(name.split('.')[0]! in PLANES)) add(`${name}.sh`, s.shadow, 2);
  }
  const width = 1024, height = pack(drawn.map((d) => d.rect), width), sheet = new Sheet(width, height);
  for (const { rect, pts, step } of drawn) for (let i = 0; i < pts.length; i += step) sheet.put(rect.x + pts[i]! - rect.ox, rect.y + pts[i + 1]! - rect.oy, step === 4 ? pts[i + 3]! : 0, 0, step === 4 ? (pts[i + 2]! + 4) * 4 : 16);
  return { atlas: save('atlas', png(sheet.a, width, height, 3)), rects };
}

function bakeLut(): string {
  const codes = rampCount() * 5, folds = Math.ceil(codes / LUT_WIDTH), px = new Uint8Array(LUT_WIDTH * folds * 6 * 3);
  ORDER.forEach((name, a) => {
    const t = table(name);
    for (let c = 0; c < codes; c++) for (const [row, src] of [[a, t.out], [a + 3, t.raw]] as const) {
      const o = ((Math.floor(c / LUT_WIDTH) * 6 + row) * LUT_WIDTH + c % LUT_WIDTH) * 3;
      for (let q = 0; q < 3; q++) px[o + q] = Math.max(0, Math.min(255, Math.round(src[c * 3 + q]!)));
    }
  });
  return save('lut', png(px, LUT_WIDTH, folds * 6, 3));
}

export function bakeAll(): void {
  const hash = sourcesHash(), file = path.join(OUT, 'manifest.json');
  if (fs.existsSync(file) && (JSON.parse(fs.readFileSync(file, 'utf8')) as Manifest).hash === hash) return console.log('Images déjà à jour.');
  const t0 = Date.now();
  fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.rmSync(path.join(OUT, f));
  stamp = hash.slice(0, 8);
  for (const [name, data] of Object.entries(iconFiles())) fs.writeFileSync(path.join(OUT, 'icons', `${name}.png`), data);
  const maps = { aerodrome: bakeMap('aerodrome'), regional: bakeMap('regional'), national: bakeMap('national') }, { atlas, rects } = bakeSprites(), lut = bakeLut();
  if (rampCount() * 5 >= EMPTY) throw new Error('Trop de couleurs pour le format des images');
  const manifest: Manifest = { hash, lut, atlas, sprites: rects, livery: LIVERY, maps };
  fs.writeFileSync(file, JSON.stringify(manifest));
  console.log(`Images fabriquées en ${((Date.now() - t0) / 1000).toFixed(1)} s (${rampCount()} rampes, ${Object.keys(rects).length} sprites).`);
}
if (import.meta.main) bakeAll();

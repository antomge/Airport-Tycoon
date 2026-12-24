import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AirportId, ElementId } from '../src/sim/types.ts';
import { PLANS, type AirportPlan, type StandPlan } from '../src/scene/routes.ts';
import { EMPTY, LIGHT_MAX, LUT_WIDTH, OBJECT, SHADED, type Manifest, type MapArt, type PatchRect, type Rect, type SpriteRect } from '../src/scene/format.ts';
import { ISO, M, Model, ORDER, ramp, rampCount, render, sprite, SUN, table, type Render, type Sprite } from './engine.ts';
import { swaps } from './decor.ts';
import { LIVERY, type PlaneSpec } from './hull.ts';
import { appFiles } from './app-icon.ts';
import { iconFiles } from './icons.ts';
import { aerodrome } from './maps/aerodrome.ts';
import { hub } from './maps/hub.ts';
import { international } from './maps/international.ts';
import { megahub } from './maps/megahub.ts';
import { national } from './maps/national.ts';
import { regional } from './maps/regional.ts';
import { GLYPH_NAMES, glyph, person, type Look, type PersonSprites } from './people.ts';
import { metroCar } from './metro.ts';
import { plane, PLANES, vip } from './planes.ts';
import { turned } from './kit.ts';
import { png } from './png.ts';
import { C, CAR, P, r } from './props.ts';
import { STAGES } from './stages.ts';

/** Fabrique public/art à partir des modèles. Ne refait rien si les sources n'ont pas changé. */
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = process.env.ART_OUT ?? path.join(ROOT, 'public/art');
export const MODELS: Record<AirportId, () => Model> = { aerodrome, regional, national, international, hub, megahub };

function sourcesHash(): string {
  const files = [...fs.readdirSync(path.join(ROOT, 'art'), { recursive: true }).map((f) => path.join(ROOT, 'art', String(f))), ...fs.readdirSync(path.join(ROOT, 'src/scene/plans')).map((f) => path.join(ROOT, 'src/scene/plans', f)), path.join(ROOT, 'src/scene/routes.ts'), path.join(ROOT, 'src/scene/format.ts')]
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

/** range des rectangles au plus bas, le long d'une ligne d'horizon : on essaie quelques ordres et on garde le plus compact. Renvoie la hauteur utilisée. */
function pack(rects: Rect[], width: number): number {
  const orders = [(a: Rect, b: Rect) => b.h - a.h || b.w - a.w, (a: Rect, b: Rect) => b.w * b.h - a.w * a.h, (a: Rect, b: Rect) => Math.max(b.w, b.h) - Math.max(a.w, a.h), (a: Rect, b: Rect) => b.w + b.h - a.w - a.h], heights = orders.map((o) => settle(rects, width, o)), best = heights.indexOf(Math.min(...heights));
  return best === orders.length - 1 ? heights[best]! : settle(rects, width, orders[best]!);
}
function settle(rects: Rect[], width: number, order: (a: Rect, b: Rect) => number): number {
  const top = new Int32Array(width);
  let height = 0;
  for (const r of [...rects].sort(order)) {
    let best = 1e9, at = 0;
    for (let x = 0; x + r.w <= width; x++) {
      let y = 0, last = x;
      for (let i = x; i < x + r.w; i++) if (top[i]! >= y) { y = top[i]!; last = i; if (y >= best) break; }
      if (y < best) { best = y; at = x; } else x = last; // tant que cette colonne est dessous, rien de mieux
    }
    r.x = at; r.y = best;
    top.fill(best + r.h, at, at + r.w);
    height = Math.max(height, best + r.h);
  }
  return height;
}

const mapDepth = (z: number) => (z + 4) * 2;

/** Zone de l'écran que des solides ajoutés peuvent changer : volume, ombre et lumière de chacun. Le reste n'est pas recalculé. */
function reach(m: Model, from: number, lightsFrom: number, map: AirportPlan['map']): { zone: Rect; mask: Uint8Array } {
  const parts: [x0: number, y0: number, x1: number, y1: number][] = [], part = (pts: [number, number][], r: number) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); parts.push([Math.floor(Math.min(...xs) - r + map.ox), Math.floor(Math.min(...ys) - r + map.oy), Math.ceil(Math.max(...xs) + r + map.ox), Math.ceil(Math.max(...ys) + r + map.oy)]); };
  for (const { bb } of m.p.slice(from)) {
    const pts = Array.from({ length: 8 }, (_, c) => [bb[c & 1 ? 3 : 0], bb[c & 2 ? 4 : 1], bb[c & 4 ? 5 : 2]] as const);
    part([...pts.map((p) => ISO.p(...p)), ...pts.map(([x, y, z]) => ISO.p(x - SUN[0] / SUN[2] * z, y - SUN[1] / SUN[2] * z, 0))], 3);
  }
  for (const [x, y, z, r] of m.lights.slice(lightsFrom)) part([ISO.p(x, y, z)], r * 1.5);
  const edge = (i: 0 | 1 | 2 | 3, f: (...n: number[]) => number) => f(...parts.map((p) => p[i]));
  const x0 = Math.max(0, edge(0, Math.min)), y0 = Math.max(0, edge(1, Math.min)), zone = { x: x0, y: y0, w: Math.min(map.w, edge(2, Math.max)) - x0, h: Math.min(map.h, edge(3, Math.max)) - y0 }, mask = new Uint8Array(zone.w * zone.h);
  // deux pixels de plus autour, pour que les contours soient justes : 1 = voisin, 2 = peut changer
  for (const [wide, value] of [[2, 1], [0, 2]] as const) for (const [a, b, c, d] of parts) for (let y = Math.max(0, b - wide - y0); y < Math.min(zone.h, d + wide - y0); y++) mask.fill(value, y * zone.w + Math.max(0, Math.min(zone.w, a - wide - x0)), y * zone.w + Math.max(0, Math.min(zone.w, c + wide - x0)));
  return { zone, mask };
}

export interface Patch { sheet: Sheet; at: Rect; changed: number }
/** ce qui change dans la carte quand un élément passe au stade donné */
export function bakePatch(id: AirportId, base: Render, el: ElementId, stage: number): Patch {
  const { map } = PLANS[id], m = MODELS[id](), solids = m.p.length, lights = m.lights.length;
  STAGES[id][el]!(m, stage);
  const { zone, mask } = reach(m, solids, lights, map), r = render(m, ISO, zone.w, zone.h, map.ox - zone.x, map.oy - zone.y, { mask, base: { render: base, x: zone.x, y: zone.y, solids, lights } });
  const s = new Sheet(zone.w, zone.h);
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, changed = 0;
  for (let y = 0; y < zone.h; y++) for (let x = 0; x < zone.w; x++) {
    const i = y * zone.w + x, b = (y + zone.y) * map.w + x + zone.x;
    if (mask[i] !== 2) continue;
    const object = r.z[i]! > base.z[b]! + .3;
    const other = object || r.code[i] !== base.code[b] || r.sh[i] !== base.sh[b];
    if (!other && r.L[i * 3] === base.L[b * 3] && r.L[i * 3 + 1] === base.L[b * 3 + 1] && r.L[i * 3 + 2] === base.L[b * 3 + 2]) continue;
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

export function bakeBase(id: AirportId): Render { const { w, h, ox, oy } = PLANS[id].map; return render(MODELS[id](), ISO, w, h, ox, oy); }

function objectBox(p: Patch): Rect {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < p.sheet.h; y++) for (let x = 0; x < p.sheet.w; x++) if (p.sheet.a[(y * p.sheet.w + x) * 3 + 1]! & OBJECT && p.sheet.a[(y * p.sheet.w + x) * 3 + 1]! !== EMPTY >> 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: p.at.x + x0, y: p.at.y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function planeBox({ plane: p, x, y }: StandPlan, { ox, oy }: AirportPlan['map']): Rect {
  const { L, span } = PLANES[p], half = (L + span) * .42;
  return { x: Math.round(x - y + ox - half), y: Math.round((x + y) / 2 + oy - half / 2 - 10), w: Math.round(half * 2), h: Math.round(half + 10) };
}

/** le nom change avec le contenu : après une mise à jour, aucune image ancienne ne peut rester en mémoire */
let stamp = '';
const save = (name: string, data: Buffer): string => { const f = `${name}.${stamp}.png`; fs.writeFileSync(path.join(OUT, f), data); return f; };

function bakeMap(id: AirportId): MapArt {
  const { map, stands } = PLANS[id], base = bakeBase(id), full = new Sheet(map.w, map.h);
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const i = y * map.w + x;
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
    // un avion se touche là où il se gare, même quand il est en vol
    const parked = stands.filter((s) => s.plane === el);
    hit[el] = parked.length ? parked.map((s) => planeBox(s, map)) : [boxes[0]!];
  }
  const width = 2048, height = Math.max(1, pack(all.map((a) => a.rect), width)), patches = new Sheet(width, height);
  for (const { rect, patch } of all) patches.copy(patch.sheet, { x: 0, y: 0, w: rect.w, h: rect.h }, rect.x, rect.y);
  const put = (name: string, px: Uint8Array, w: number, h: number) => save(`${id}-${name}`, png(px, w, h, 3));
  return {
    ...map, elements, hit,
    image: put('map', full.a, map.w, map.h), light: put('light', full.l, map.w, map.h),
    patches: put('patches', patches.a, width, height), patchLight: put('patches-light', patches.l, width, height),
  };
}

const YAWS = 48;
const quarter = Math.PI / 2;
export const STAFF: Look[] = [
  { bag: false, top: '#1fb3a7' }, { bag: false, vest: true, cap: '#ffc93a', top: '#ff8a4d' }, { bag: false, top: '#35435f', cap: '#ff6d57' },
  { bag: false, top: '#35435f', cap: '#35435f' }, { bag: false, top: '#f8f6f1' }, { bag: false, top: '#f8f6f1', cap: '#f8f6f1' },
];
export const WALKERS = 16;

const twin = (name: string, yaw: number): boolean => (name === 'widebody' || name === 'superjumbo' || name === 'supersonic') && yaw > 6 && yaw % 2 === 1;
function sprites(): Record<string, Sprite> {
  const out: Record<string, Sprite> = {};
  const model = (f: (m: Model) => void) => { const m = new Model(); f(m); return m; };
  for (const [name, spec] of Object.entries(PLANES) as [string, PlaneSpec][]) for (let f = 0; f < (spec.low ? 1 : 2); f++) { // deux images pour les hélices, une pour les réacteurs
    const m = plane(spec, f * Math.PI / 4), size = Math.ceil(Math.max(spec.L, spec.span) * .75 + 24);
    // un avion ne tourne pas plus que la direction de ses places
    const most = Math.round(Math.max(...Object.values(PLANS).flatMap((p) => p.stands.filter((s) => s.plane === name).map((s) => s.yaw ?? quarter))) / (2 * Math.PI) * YAWS);
    // au-delà de 45°, un gros avion ne tourne plus que d'un cran sur deux : l'image voisine sert aux deux
    for (let y = 0; y <= most; y++) if (!twin(name, y)) for (let p = 0; p < (y ? 1 : 4); p++) out[`${name}.${y}.${p}.${f}`] = sprite(m, { yaw: y * 2 * Math.PI / YAWS, pitch: p / 16, size });
  }
  ['#ff6d57', '#f8f6f1', '#4b93e6', '#ffc93a'].forEach((c, i) => [0, 1].forEach((d) => { out[`car${i}.${d}`] = sprite(CAR.car(c), { yaw: d * Math.PI, size: 26 }); }));
  const gold = vip();
  for (let p = 0; p < 4; p++) out[`vip.0.${p}.0`] = sprite(gold, { pitch: p / 16, size: 46 });
  out['coach.0'] = sprite(CAR.coach(), { size: 46 });
  [false, true].forEach((long, i) => { out[`shuttle${i}.0`] = sprite(CAR.shuttle(long), { size: 44 }); });
  out.cab = sprite(model(cab), { size: 30 });
  out.caby = sprite(model((m) => turned(m, 0, 0, 0, cab)), { size: 30 });
  // embouts des passerelles de face, puis les voitures du train automatique
  out.cabu = sprite(model(cab), { yaw: Math.PI * .75, size: 30 }); out.cabv = sprite(model(cab), { yaw: -Math.PI / 4, size: 30 });
  for (const look of [0, 1]) for (const kind of [0, 1, 2, 3]) { const car = metroCar(look, kind); out[`metro${look}${kind}.x`] = sprite(car, { size: 36 }); out[`metro${look}${kind}.y`] = sprite(car, { yaw: quarter, size: 36 }); }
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
  for (const [kind, rows] of Object.entries(BUBBLES)) out[`bubble-${kind}`] = bubble(rows);
  [0, 1].forEach((on) => { out[`stuck${on}`] = sprite(model((m) => stuckBag(m, on > 0)), { size: 16 }); });
  const amber = M('#ffd76a', { glow: '#ffd76a' }).r * 5, light = M('#ffffff', { glow: '#ffffff' }).r * 5 + 3;
  const spark = (rows: string[]): Sprite => ({ px: rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === '.' ? [] : [x - 2, y - 2, 40, c === 'w' ? light : amber + 3]))), shadow: [] });
  out.spark0 = spark(['..y..', '..y..', 'yywyy', '..y..', '..y..']);
  out.spark1 = spark(['.....', '..y..', '.ywy.', '..y..']);
  out.spark2 = spark(['.....', '.....', '..y..']);
  return out;
}

/** embout mobile de la passerelle : cabine blanche et soufflet sombre côté avion */
function cab(m: Model): void {
  m.box(-8, -4.4, 9.8, 0, 4.4, 18.6, M('#f4f7fb', { tex: (x, _y, z, _nx, ny, nz) => nz > .9 ? (x < -5.4 ? r.ink : undefined) : x < -5.4 ? (Math.floor(x * 1.2) & 1 ? r.ink : r.dark) : Math.abs(ny) > .9 && z > 12 && z < 17 ? r.glass : undefined }));
  m.box(-9.6, -4.8, 9.4, -8, 4.8, 19, C.ink);
}
/** la valise coincée : plus grosse que les autres, elle clignote en clair */
function stuckBag(m: Model, on: boolean): void {
  const c = on ? '#ffe27a' : '#ff6d57', band = ramp(on ? '#ffffff' : '#ffc93a', { glow: on ? '#ffffff' : '#ffc93a' });
  m.box(-4, -2.2, 0, 4, 2.2, 8, M(c, { glow: c, tex: (x) => Math.abs(x) > 1.8 && Math.abs(x) < 3 ? band : undefined }));
  m.box(-1.6, -.7, 8, 1.6, .7, 9.6, C.ink);
}

/** Bulles des petites actions : cadre doré, dessin lisible sans la couleur (couronne, groupe, valise). */
const BUBBLES: Record<'vip' | 'rush' | 'bag', string[]> = {
  vip: ['.....o.....', 'o...ooo...o', 'oo..ooo..oo', 'ooo.ooo.ooo', 'ooooooooooo', 'ooooooooooo', 'orooobooroo', 'ooooooooooo', '.nnnnnnnnn.'],
  rush: ['..bb...rr..', '..bb...rr..', '....nnn....', '.bb.nnn.rr.', 'bbb.nnn.rrr', 'bb.ooooo.rr', 'bb.ooooo.rr', '...ooooo...', '...ooooo...'],
  bag: ['....nnn....', '...n...n...', '.rrrrrrrrr.', '.roorrroor.', '.roorrroor.', '.roorrroor.', '.roorrroor.', '.roorrroor.', '.rrrrrrrrr.'],
};
function bubble(rows: string[]): Sprite {
  const flat = (c: string) => M(c, { glow: c }).r * 5 + 3, ink = flat('#2b3553'), white = flat('#ffffff'), gold = flat('#ffc93a'), pale = flat('#ffe7a0');
  const tint: Record<string, number> = { o: flat('#f29a1f'), n: ink, r: flat('#f0555f'), b: flat('#3f8cf0') }, px: number[] = [], W = 21, H = 19;
  const put = (x: number, y: number, c: number) => px.push(x, y, 40, c);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // coins arrondis : distance au bord, en marches de pixels
    const cx = Math.max(5 - x, x - (W - 6), 0), cy = Math.max(5 - y, y - (H - 6), 0), d = Math.min(x, y, W - 1 - x, H - 1 - y, 5.4 - Math.hypot(cx, cy) + (cx && cy ? 0 : 9));
    if (d < 0) continue;
    const at = rows[y - 5]?.[x - 5];
    put(x - 10, y - H - 4, d < 1 ? ink : d < 3 ? (y < 4 ? pale : gold) : at && at !== '.' ? tint[at]! : white);
  }
  // pointe
  [[-3, 3], [-2, 2], [-1, 1], [0, 0]].forEach(([a, b], i) => { for (let x = a!; x <= b!; x++) put(x, i - 4, x === a || x === b ? ink : gold); });
  for (let x = -2; x < 3; x++) put(x, -5, gold);
  return { px, shadow: [] };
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
  for (const name of Object.keys(PLANES)) for (let y = 1; y < YAWS; y++) if (twin(name, y) && rects[`${name}.${y + 1}.0.0`]) for (const end of ['', '.sh']) rects[`${name}.${y}.0.0${end}`] = rects[`${name}.${y + 1}.0.0${end}`]!;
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
  for (const folder of ['icons', 'app']) fs.mkdirSync(path.join(OUT, folder), { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.rmSync(path.join(OUT, f));
  stamp = hash.slice(0, 8);
  for (const [name, data] of Object.entries(iconFiles())) fs.writeFileSync(path.join(OUT, 'icons', `${name}.png`), data);
  const maps = Object.fromEntries((Object.keys(PLANS) as AirportId[]).map((id) => [id, bakeMap(id)])) as Manifest['maps'], { atlas, rects } = bakeSprites(), decor = swaps(), lut = bakeLut();
  if (rampCount() * 5 >= EMPTY) throw new Error('Trop de couleurs pour le format des images');
  // en dernier : ses couleurs à elle n'ont pas à entrer dans la palette du jeu
  for (const [name, data] of Object.entries(appFiles())) fs.writeFileSync(path.join(OUT, 'app', name), data);
  const manifest: Manifest = { hash, lut, atlas, sprites: rects, livery: LIVERY, decor, maps };
  fs.writeFileSync(file, JSON.stringify(manifest));
  console.log(`Images fabriquées en ${((Date.now() - t0) / 1000).toFixed(1)} s (${rampCount()} rampes, ${Object.keys(rects).length} sprites).`);
}
if (import.meta.main) bakeAll();

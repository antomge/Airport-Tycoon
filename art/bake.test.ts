import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../src/content/airports.ts';
import { EMPTY } from '../src/scene/format.ts';
import type { AirportId } from '../src/sim/types.ts';
import { brief } from '../src/ui/format.ts';
import { bakeBase, bakePatch } from './bake.ts';
import { iconFiles } from './icons.ts';
import { GLYPH_NAMES } from './people.ts';
import { png } from './png.ts';
import { STAGES } from './stages.ts';

/** relit une image faite par png() */
function decode(file: Buffer): { w: number; h: number; px: Uint8Array; n: number } {
  const w = file.readUInt32BE(16), h = file.readUInt32BE(20), n = file[25] === 2 ? 3 : 4, idat: Buffer[] = [];
  for (let o = 8; o < file.length;) { const len = file.readUInt32BE(o); if (file.toString('latin1', o + 4, o + 8) === 'IDAT') idat.push(file.subarray(o + 8, o + 8 + len)); o += len + 12; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * n, px = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < row; x++) px[y * row + x] = raw[y * (row + 1) + 1 + x]! + (y ? px[(y - 1) * row + x]! : 0);
  return { w, h, px, n };
}

describe('png', () => {
  it('rend exactement les octets donnés', () => {
    const px = Uint8Array.from({ length: 7 * 5 * 3 }, (_, i) => (i * 97 + 13) & 255);
    expect(decode(png(px, 7, 5, 3))).toMatchObject({ w: 7, h: 5, px });
  });
});

describe.each(Object.keys(AIRPORTS) as AirportId[])('%s', (id) => {
  const base = bakeBase(id);
  it('chaque élément a son décor', () => {
    expect(Object.keys(STAGES[id]).sort()).toEqual(AIRPORTS[id].elements.map((e) => e.id).sort());
  });
  it.each(AIRPORTS[id].elements.map((e) => e.id))('%s : cinq stades, chacun nettement différent du précédent', (el) => {
    const looks = [1, 2, 3, 4, 5].map((stage) => {
      const { sheet, at, changed } = bakePatch(id, base, el, stage), look = new Map<number, number>();
      expect(changed).toBeGreaterThan(el === 'tourism' || el === 'turboprop' ? 10 : 80);
      for (let y = 0; y < sheet.h; y++) for (let x = 0; x < sheet.w; x++) {
        const i = (y * sheet.w + x) * 3, code = sheet.a[i]! + (sheet.a[i + 1]! & 63) * 256;
        if (code !== EMPTY) look.set((y + at.y) * 4096 + x + at.x, code);
      }
      return look;
    });
    for (let i = 1; i < 5; i++) {
      const [a, b] = [looks[i - 1]!, looks[i]!];
      let differ = 0;
      for (const k of new Set([...a.keys(), ...b.keys()])) if (a.get(k) !== b.get(k)) differ++;
      expect(differ, `stade ${i} → ${i + 1}`).toBeGreaterThan(40);
    }
  });
});

describe('les icônes', () => {
  const icons = iconFiles();
  const wanted = [...new Set(Object.values(AIRPORTS).flatMap((a) => a.elements.map((e) => e.id))), 'coin', 'wing', 'pax', 'services', 'shops', 'planes', 'team', 'flight', 'settings', 'lock', 'alert', 'team-services', 'team-shops', 'team-runway', 'event-vip', 'event-rush', 'event-bag'];
  it.each(wanted)('%s : 32 × 32, remplie et sans pixels noirs', (name) => {
    const { w, h, px } = decode(icons[name]!);
    expect([w, h]).toEqual([32, 32]);
    let filled = 0, black = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i + 3]) { filled++; if (px[i]! + px[i + 1]! + px[i + 2]! < 30) black++; }
    expect(filled).toBeGreaterThan(100);
    expect(black).toBe(0);
  });
});

it('tous les montants du jeu ont leurs caractères dans les images', () => {
  const known = new Set([...GLYPH_NAMES, ' ']), odd = new Set<string>();
  for (const lang of ['fr', 'en'] as const) for (let n = .5; n < 1e60; n *= 1.7) for (const c of brief(n, lang).replace(/\s/g, ' ')) if (!known.has(c)) odd.add(c);
  expect([...odd]).toEqual([]);
});

it('les noms demandés par la scène existent dans les images', () => {
  const file = path.resolve(import.meta.dirname, '../public/art/manifest.json');
  if (!fs.existsSync(file)) return; // images pas encore fabriquées
  const { sprites } = JSON.parse(fs.readFileSync(file, 'utf8')) as { sprites: Record<string, unknown> };
  const need = ['alert', 'spark0', 'spark1', 'spark2', 'foot.sh', 'bag0', 'bag5', 'car0.1', 'car2.1', 'car3.0', 'bus.0', 'bus.0.sh', 'train0.0', 'train2.3', 'p0.000', 'p15.112', 'p3.sit', 's0.000', 's4.000', 'g$', 'g+', 'g0', 'g9', 'gK', 'gM', 'g.', 'g,', 'gd', 'gT', 'gz', 'tourism.0.3.1', 'tourism.12.0.0', 'turboprop.12.0.1', 'turboprop.0.0.0.sh',
    'jet.0.3.0', 'jet.12.0.0', 'jet.6.0.0.sh', 'vip.0.0.0', 'vip.0.3.0', 'vip.0.0.0.sh', 'coach.0', 'coach.0.sh', 'shuttle0.0', 'shuttle1.0', 'shuttle1.0.sh', 'cab', 'stuck0', 'stuck1', 'bubble-vip', 'bubble-rush', 'bubble-bag'];
  expect(need.filter((n) => !sprites[n])).toEqual([]);
});

it('aucune image fabriquée n’est vide, et le tout reste léger', () => {
  const dir = path.resolve(import.meta.dirname, '../public/art');
  if (!fs.existsSync(dir)) return;
  let total = 0;
  for (const f of fs.readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    const file = path.join(dir, f);
    if (fs.statSync(file).isDirectory()) continue;
    const bytes = fs.readFileSync(file);
    total += bytes.length;
    if (f.endsWith('.png')) expect(Math.min(bytes.readUInt32BE(16), bytes.readUInt32BE(20)), f).toBeGreaterThan(0);
  }
  expect(total).toBeLessThan(1e6);
});

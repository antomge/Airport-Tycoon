import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../src/content/airports.ts';
import { flight, level, Life, parked } from '../src/scene/actors.ts';
import { PLANS } from '../src/scene/routes.ts';
import type { SceneInput } from '../src/scene/types.ts';
import { computeFlow, createState } from '../src/sim/index.ts';
import type { AirportId, ElementId } from '../src/sim/types.ts';
import { MODELS } from './bake.ts';
import type { Model } from './engine.ts';
import { plane, PLANES } from './planes.ts';
import { STAGES } from './stages.ts';

/** Personne ne traverse le mobilier, et aucun avion ne touche le matériel posé autour de lui, à aucun stade. */
type Solid = Model['p'][number];
function inside(p: Solid, x: number, y: number, z: number): boolean {
  if (p.k === 0) return x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1 && z > p.z0 && z < p.z1;
  if (p.k === 1) { const [a, b, c] = p.a === 0 ? [x, y, z] : p.a === 1 ? [y, x, z] : [z, x, y]; return a > p.h0 && a < p.h1 && (b - p.b) ** 2 + (c - p.c) ** 2 < p.r ** 2; }
  if (p.k === 2) return ((x - p.cx) / p.rx) ** 2 + ((y - p.cy) / p.ry) ** 2 + ((z - p.cz) / p.rz) ** 2 < 1;
  if (p.k === 4) return Math.abs(Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry, (z - p.cz) / p.rz) - 1) < .02 && p.keep(x, y, z);
  if (p.k === 5) { const [a, b, c] = p.a === 0 ? [x, y, z] : p.a === 1 ? [y, x, z] : [z, x, y]; return a > p.h0 && a < p.h1 && Math.abs(Math.hypot(b - p.b, c - p.c) - p.r) < 1 && p.keep(x, y, z); }
  for (let i = 0; i < p.pl.length; i += 4) if (p.pl[i]! * x + p.pl[i + 1]! * y + p.pl[i + 2]! * z > p.pl[i + 3]!) return false;
  return true;
}
const LEVEL = [0, 1, 10, 25, 50, 100], airports = Object.keys(AIRPORTS) as AirportId[], cases = airports.flatMap((id) => [1, 2, 3, 4, 5].map((stage) => [id, stage] as const));
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function dressed(id: AirportId, stage: number): Model {
  const m = MODELS[id]();
  for (const f of Object.values(STAGES[id])) f(m, stage);
  return m;
}
function input(id: AirportId, stage: number): SceneInput {
  const levels = Object.fromEntries(AIRPORTS[id].elements.map((e) => [e.id, LEVEL[stage]!])) as Partial<Record<ElementId, number>>;
  return { airport: id, levels, flow: computeFlow({ ...createState(0), airport: id, levels }), alert: null, event: null, collected: 0, livery: 'house', style: 'original', rush: false, reducedMotion: false, eco: false };
}

describe.each(cases)('%s, stade %i', (id, stage) => {
  const m = dressed(id, stage), W = 1400, H = W / 2, at = (x: number, y: number) => (Math.floor(y) + H) * W + Math.floor(x) + H;
  it('les personnages contournent tout ce qui est posé au sol', () => {
    // plan de ce qui gêne un corps, entre les chevilles et le menton ; un par hauteur, pour les quais et les rampes du train
    const floors = new Map<number, Int32Array>(), ground = (h: number): Int32Array => {
      let plan = floors.get(h);
      if (plan) return plan;
      floors.set(h, plan = new Int32Array(W * W).fill(-1));
      m.p.forEach((p, i) => {
        if (p.bb[2] > h + 9 || p.bb[5] < h + 2.6) return;
        for (let y = Math.max(1 - H, Math.floor(p.bb[1])); y < Math.min(H - 1, p.bb[4]); y++) for (let x = Math.max(1 - H, Math.floor(p.bb[0])); x < Math.min(H - 1, p.bb[3]); x++) if ((p.k === 0 && !h) || [3, 4, 5, 6.5, 8].some((z) => inside(p, x + .5, y + .5, h + z))) plan![at(x, y)] = i;
      });
      return plan;
    };
    const life = new Life(id, random(7)), i = input(id, stage), bad = new Map<string, string>();
    const check = (who: string, x: number, y: number, wide = 1) => { const plan = ground(Math.max(0, Math.round(level(PLANS[id], x, y)) - 1)); for (const [a, b] of [[-wide, 0], [wide, 0], [0, -wide], [0, wide]] as const) { const k = plan[at(x + a, y + b)]!; if (k >= 0 && !bad.has(`${who} ${k}`)) bad.set(`${who} ${k}`, `${who} en ${x.toFixed(1)}, ${y.toFixed(1)} dans ${m.p[k]!.bb.map((v) => v.toFixed(1)).join(' ')}`); } };
    for (const [s, slots] of [...Object.entries(PLANS[id].queues), ...Object.entries(PLANS[id].back ?? {}).map(([s, q]) => [s, q.line] as const)]) for (const p of slots) check(`file ${s}`, ...p);
    for (let t = 0; t < 240; t += .06) {
      // un car de touristes : la file attend, puis entre
      const event = t > 60 && t < 76 ? { kind: 'rush' as const, left: 80 - t } : null;
      life.update(.06, { ...i, event, rush: t >= 76 && t < 106 });
      for (const w of life.walkers) if (!w.aboard) check(w.lane, w.x, w.y);
    }
    // les chariots à bagages, plus larges
    const { train } = PLANS[id];
    train?.path.slice(1).forEach(([x, y], k) => { const [a, b] = train.path[k]!; for (let q = 0; q <= 1; q += .01) check('chariots', a + (x - a) * q, b + (y - b) * q, 3.8); });
    for (const s of PLANS[id].staff) if (stage >= (s.from ?? 1) && stage <= (s.to ?? 5)) check(`employé ${s.needs}`, ...s.at, 0);
    expect([...bad.values()]).toEqual([]);
  }, 20_000);

  it('les avions roulent et se garent sans rien toucher', () => {
    const bad = new Set<string>();
    for (const s of PLANS[id].stands) {
      const parts = plane(PLANES[s.plane], 0).p.filter((p) => p.bb[5] > 2), { L, span } = PLANES[s.plane];
      // ce qui est posé près de la place et de la voie ; un avion garé nez au mur a sa passerelle au-dessus de l'aile
      const yaw = s.yaw ?? Math.PI / 2, [c, n] = [Math.cos(yaw), Math.sin(yaw)], reach = Math.max(L, span) / 2;
      const start = flight(6.8, s, PLANS[id].runway)!.x; // l'autre bout de la voie
      const near = m.p.filter((p) => !p.m.ns && p.bb[5] > 1.8 && p.bb[2] < 20 && p.bb[3] > Math.min(start, s.x) - reach && p.bb[0] < s.x + reach && p.bb[4] > PLANS[id].runway + 18 && p.bb[1] < s.y + reach && (s.yaw ? p.bb[3] - p.bb[0] < 200 : p.bb[4] < 3));
      const points: [number, number, number, number][] = near.flatMap((p, k) => [.05, .35, .65, .95].flatMap((a) => [.05, .35, .65, .95].flatMap((b) => [.05, .5, .95].flatMap((c): [number, number, number, number][] => {
        const q: [number, number, number] = [p.bb[0] + (p.bb[3] - p.bb[0]) * a, p.bb[1] + (p.bb[4] - p.bb[1]) * b, p.bb[2] + (p.bb[5] - p.bb[2]) * c];
        return inside(p, ...q) ? [[...q, k]] : [];
      }))));
      // dans le repère de l'avion : son avance suit la direction du nez, son aile est à gauche
      for (let t = 6.8; t < parked(s) + .1; t += .1) {
        const pose = flight(t, s, PLANS[id].runway)!;
        for (const [x, y, z, k] of points) if (parts.some((p) => inside(p, (x - pose.x) * c + (y - pose.y) * n, (y - pose.y) * c - (x - pose.x) * n, z))) bad.add(`${s.plane} : ${near[k]!.bb.map((v) => v.toFixed(1)).join(' ')}`);
      }
    }
    expect([...bad]).toEqual([]);
  }, 20_000);
});

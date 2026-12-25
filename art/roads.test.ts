import { describe, expect, it } from 'vitest';
import { PLANS } from '../src/scene/routes.ts';
import type { AirportId } from '../src/sim/types.ts';
import { MODELS } from './bake.ts';
import { ramp } from './engine.ts';
import { G } from './ground.ts';

/** Les routes de chaque carte : aucune ne s'arrête dans le vide, et rien n'est planté dessus. */
const TAR = new Set([G.asph, G.road, G.run, ramp('#6b7790'), ramp('#7c879c')]), ROAD = new Set([...TAR, G.white, G.yel]);
/** elles relient deux bâtiments, sans avoir à rejoindre le reste : les chariots à bagages, et les citernes au tarmac */
const INNER: Partial<Record<AirportId, [number, number][]>> = { hub: [[345, 120]], international: [[-190, 100]] };
/** la sortie des piétons, au milieu du parking */
const FINE: Partial<Record<AirportId, string[]>> = { national: ['99,100'] };

const N = 1100, SIDE = 2 * N, key = (x: number, y: number) => (y + N) * SIDE + x + N;
interface Piece { cells: Set<number>; tar: number; edge: boolean; box: [number, number, number, number] }
function survey(id: AirportId) {
  const m = MODELS[id](), ground = m.p[0]!.m, { w, h, ox, oy } = PLANS[id].map;
  const code = (x: number, y: number) => (ground.tex!(x + .5, y + .5, 0, 0, 0, 1) ?? ground.r) & 4095, road = (x: number, y: number) => ROAD.has(code(x, y));
  const out = (x: number, y: number) => { const u = x - y, v = (x + y) / 2; return u < -ox || u >= w - ox || v < -oy || v >= h - oy; };
  /** de proche en proche, tout ce qui se touche */
  const pieces: Piece[] = [], seen = new Uint8Array(SIDE * SIDE);
  for (let v = -oy; v < h - oy; v += 3) for (let u = -ox; u < w - ox; u += 3) {
    const X = Math.round(v + u / 2), Y = Math.round(v - u / 2);
    if (out(X, Y) || seen[key(X, Y)] || !road(X, Y)) continue;
    const p: Piece = { cells: new Set(), tar: 0, edge: false, box: [X, Y, X, Y] }, todo: [number, number][] = [[X, Y]];
    seen[key(X, Y)] = 1;
    for (let at = todo.pop(); at; at = todo.pop()) {
      const [x, y] = at;
      p.cells.add(key(x, y)); if (TAR.has(code(x, y))) p.tar++;
      p.box = [Math.min(p.box[0], x), Math.min(p.box[1], y), Math.max(p.box[2], x), Math.max(p.box[3], y)];
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (out(a, b)) p.edge = true; else if (!seen[key(a, b)] && road(a, b)) { seen[key(a, b)] = 1; todo.push([a, b]); }
      }
    }
    if (p.tar > 60) pieces.push(p);
  }
  /** troncs, poteaux et bornes : ce qui est mince, haut et posé au sol */
  const planted = m.p.slice(1).flatMap(({ bb: [a, b, c, d, e, f] }) => {
    const x = Math.floor((a + d) / 2), y = Math.floor((b + e) / 2);
    return c < .1 && f >= 4 && d - a <= 7 && e - b <= 7 && !out(x, y) && road(x, y) ? [`${x},${y}`] : [];
  });
  return { pieces, planted };
}

describe('les routes', () => {
  for (const id of Object.keys(MODELS) as AirportId[]) it(`${id} : toutes reliées, et dégagées`, () => {
    const { pieces, planted } = survey(id);
    const alone = pieces.filter((p) => !p.edge && !INNER[id]?.some(([x, y]) => p.cells.has(key(x, y)))).map((p) => `de ${p.box[0]},${p.box[1]} à ${p.box[2]},${p.box[3]}`);
    expect(alone, 'routes coupées du reste').toEqual([]);
    expect([...new Set(planted)].filter((p) => !FINE[id]?.includes(p)), 'plantés sur la route').toEqual([]);
  });
});

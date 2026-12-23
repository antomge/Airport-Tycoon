import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { computeFlow, createState } from '../sim/index.ts';
import type { AirportId, ElementId, ServiceId } from '../sim/types.ts';
import { flight, Life, MAX_PEOPLE, PARKED, type Sink } from './actors.ts';
import { PLANS } from './routes.ts';
import type { SceneInput } from './types.ts';

const random = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function input(airport: AirportId, level: number, over: Partial<Record<ElementId, number>> = {}, more: Partial<SceneInput> = {}): SceneInput {
  const state = { ...createState(0), airport, levels: { ...Object.fromEntries(AIRPORTS[airport].elements.map((e) => [e.id, level])), ...over } };
  return { airport, levels: state.levels, flow: computeFlow(state), alert: null, event: null, rush: false, reducedMotion: false, eco: false, ...more };
}
function run(life: Life, i: SceneInput, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += .05) { life.update(.05, i); each?.(); }
}
const recorder = () => { const names: string[] = []; const sink: Sink = { sprite: (n) => { names.push(n); }, shadow: () => {} }; return { names, sink }; };
const airports: AirportId[] = ['aerodrome', 'regional'];

describe('les passagers', () => {
  it.each(airports)('%s : entrent, avancent et repartent sans jamais dépasser le maximum', (id) => {
    const life = new Life(id, random()), i = input(id, 30), seen = new Set<object>();
    let most = 0;
    run(life, i, 300, () => { most = Math.max(most, life.walkers.length); life.walkers.forEach((w) => seen.add(w)); });
    expect(most).toBeLessThanOrEqual(MAX_PEOPLE);
    expect(seen.size).toBeGreaterThan(60);
    expect(seen.size - life.walkers.length).toBeGreaterThan(40);
  });

  it.each(airports)('%s : aucun ne reste coincé', (id) => {
    const life = new Life(id, random(5)), i = input(id, 30), age = new Map<object, number>();
    run(life, i, 400, () => life.walkers.forEach((w) => age.set(w, (age.get(w) ?? 0) + .05)));
    expect(Math.max(...life.walkers.map((w) => age.get(w)!))).toBeLessThan(150);
  });

  const cases = airports.flatMap((id) => (Object.keys(PLANS[id].queues) as ServiceId[]).map((s) => [id, s] as const));
  it.each(cases)('%s : la file s’allonge devant %s quand ce service limite', (id, service) => {
    const strong = Object.fromEntries(AIRPORTS[id].elements.map((e) => [e.id, e.id === service ? 1 : 120])), i = input(id, 1, strong), life = new Life(id, random(3));
    const total: Partial<Record<ServiceId, number>> = {};
    expect(i.flow.load[service]).toBe(1);
    run(life, i, 60);
    run(life, i, 120, () => (Object.keys(PLANS[id].queues) as ServiceId[]).forEach((s) => { total[s] = (total[s] ?? 0) + life.queueLength(s); }));
    // l'autre circuit (arrivées ou départs) a son propre service qui limite
    for (const [s, n] of Object.entries(total)) if ((i.flow.load[s as ServiceId] ?? 0) < .999) expect(n, s).toBeLessThan(total[service]!);
  });

  it('ne plante pas quand rien ne circule', () => {
    const none = input('regional', 0), life = new Life('regional', random());
    run(life, none, 30);
    life.draw(recorder().sink);
    expect(life.walkers).toHaveLength(0);
  });
});

describe('les avions', () => {
  it.each(airports.flatMap((id) => PLANS[id].stands.map((s) => [id, s] as const)))('%s : trajet continu, jamais sous le sol', (id, s) => {
    let before = flight(0, s, PLANS[id].runway);
    for (let t = .02; t < s.loop; t += .02) {
      const p = flight(t, s, PLANS[id].runway);
      if (p) expect(p.z).toBeGreaterThanOrEqual(0);
      if (p && before) expect(Math.hypot(p.x - before.x, p.y - before.y), `à ${t.toFixed(2)} s`).toBeLessThan(6);
      before = p;
    }
    expect(flight(PARKED + 1, s, PLANS[id].runway)).toMatchObject({ x: s.x, y: s.y, z: 0 });
  });

  it('n’affiche pas un avion pas encore acheté', () => {
    const life = new Life('regional', random()), out = recorder();
    life.settle(input('regional', 5, { tourism: 0 }));
    life.draw(out.sink);
    expect(out.names.some((n) => n.startsWith('turboprop'))).toBe(true);
    expect(out.names.some((n) => n.startsWith('tourism'))).toBe(false);
  });
});

describe('les signes', () => {
  it('montre une bulle d’argent à l’arrivée d’un avion', () => {
    const life = new Life('aerodrome', random()), i = input('aerodrome', 30);
    let shown = false;
    run(life, i, 60, () => { const out = recorder(); life.draw(out.sink); shown ||= out.names.includes('g$'); });
    expect(shown).toBe(true);
  });
  it.each(airports.flatMap((id) => AIRPORTS[id].elements.map((e) => [id, e.id] as const)))('%s : une amélioration de %s fait des étincelles, puis plus rien', (id, el) => {
    const life = new Life(id, random()), sparks = () => { const out = recorder(); life.draw(out.sink); return out.names.filter((n) => n.startsWith('spark')).length; };
    life.settle(input(id, 9));
    life.update(.02, input(id, 9));
    expect(sparks()).toBe(0);
    life.update(.02, input(id, 9, { [el]: 10 }));
    expect(sparks()).toBe(14);
    run(life, input(id, 9, { [el]: 10 }), 1.2);
    expect(sparks()).toBe(0);
  });
  it('signale le goulot, et rien quand le circuit est équilibré', () => {
    for (const alert of ['baggage', null] as const) {
      const life = new Life('aerodrome', random()), out = recorder();
      life.update(.1, input('aerodrome', 5, {}, { alert }));
      life.draw(out.sink);
      expect(out.names.includes('alert')).toBe(alert !== null);
    }
  });
  it('en mouvements réduits, avions garés et aucune bulle', () => {
    const life = new Life('regional', random()), i = input('regional', 40, {}, { reducedMotion: true }), out = recorder();
    run(life, i, 80);
    life.draw(out.sink);
    expect(out.names.filter((n) => n.startsWith('g'))).toEqual([]);
    expect(out.names.some((n) => n.startsWith('turboprop.12.'))).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { EVENTS } from '../content/events.ts';
import { computeFlow, createState } from '../sim/index.ts';
import type { AirportId, ElementId, ServiceId } from '../sim/types.ts';
import { CAR_LENGTH, flight, level, Life, MAX_PEOPLE, metroAt, parked, type Sink } from './actors.ts';
import { PLANS } from './routes.ts';
import type { SceneInput } from './types.ts';

const random = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function input(airport: AirportId, level: number, over: Partial<Record<ElementId, number>> = {}, more: Partial<SceneInput> = {}): SceneInput {
  const state = { ...createState(0), airport, levels: { ...Object.fromEntries(AIRPORTS[airport].elements.map((e) => [e.id, level])), ...over } };
  return { airport, levels: state.levels, flow: computeFlow(state), alert: null, event: null, collected: 0, livery: 'house', style: 'original', rush: false, reducedMotion: false, eco: false, ...more };
}
function run(life: Life, i: SceneInput, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += .05) { life.update(.05, i); each?.(); }
}
interface Drawn { name: string; x: number; y: number; z: number }
const recorder = () => { const names: string[] = [], all: Drawn[] = []; const sink: Sink = { sprite: (name, x, y, z) => { names.push(name); all.push({ name, x, y, z }); }, shadow: () => {} }; return { names, all, sink }; };
const drawn = (life: Life) => { const out = recorder(); life.draw(out.sink); return out; };
const sparks = (life: Life) => drawn(life).names.filter((n) => n.startsWith('spark')).length;
const airports = Object.keys(AIRPORTS) as AirportId[];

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
    run(life, i, 150);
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
    expect(flight(parked(s) + 1, s, PLANS[id].runway)).toMatchObject({ x: s.x, y: s.y, z: 0 });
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
    const life = new Life(id, random());
    life.settle(input(id, 9));
    life.update(.02, input(id, 9));
    expect(sparks(life)).toBe(0);
    life.update(.02, input(id, 9, { [el]: 10 }));
    expect(sparks(life)).toBe(14);
    run(life, input(id, 9, { [el]: 10 }), 1.2);
    expect(sparks(life)).toBe(0);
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

describe('la piste et la rue', () => {
  it.each(airports)('%s : un seul avion à la fois sur la piste, VIP compris', (id) => {
    const life = new Life(id, random(4)), i = input(id, 60), y = PLANS[id].runway;
    life.settle(i);
    for (let t = 0; t < 200; t += .05) {
      const left = 25 - t % 40;
      life.update(.05, { ...i, event: left > 0 ? { kind: 'vip', left } : null });
      const busy = drawn(life).all.filter((s) => /^(tourism|turboprop|jet|widebody|superjumbo|supersonic|vip)\./.test(s.name) && Math.abs(s.y - y) < 4 && s.z < 2);
      expect(busy.length, busy.map((s) => `${s.name} ${s.x.toFixed(0)}`).join(', ')).toBeLessThan(2);
    }
  });

  it.each(airports)('%s : les véhicules se suivent sans se toucher, même quand un car s’arrête', (id) => {
    const life = new Life(id, random(8)), i = input(id, 60), half = (n: string) => (n.startsWith('car') ? 9 : n.startsWith('coach') ? 21 : 18);
    for (let t = 0; t < 200; t += .05) {
      const left = EVENTS.rush.stays - t % 45;
      life.update(.05, { ...i, event: left > 0 ? { kind: 'rush', left } : null });
      const cars = drawn(life).all.filter((s) => /^(car\d|bus|shuttle\d|coach)\./.test(s.name)).sort((a, b) => a.y - b.y || a.x - b.x);
      cars.slice(1).forEach((c, k) => { const o = cars[k]!; if (o.y === c.y) expect(c.x - o.x, `${o.name} et ${c.name}`).toBeGreaterThan(half(o.name) + half(c.name)); });
    }
  });
});

describe.each(airports.filter((id) => PLANS[id].metro))('le train, %s', (id) => {
  const m = PLANS[id].metro!, far = Math.abs(m.to - m.from);
  it('va d’un quai à l’autre sans saut et sans dépasser les bouts de la voie', () => {
    for (const cars of new Set(m.cars.slice(1))) m.tracks.forEach((_, i) => {
      const seen = new Set<string>();
      let before = metroAt(m, i, 0, cars).s;
      for (let t = .05; t < 60; t += .05) {
        const { s, quay } = metroAt(m, i, t, cars), half = cars * CAR_LENGTH / 2;
        expect(Math.abs(s - before)).toBeLessThan(far * .05);
        expect(s - half).toBeGreaterThan(Math.min(m.from, m.to) - .01);
        expect(s + half).toBeLessThan(Math.max(m.from, m.to) + .01);
        if (quay) seen.add(quay); before = s;
      }
      expect([...seen].sort()).toEqual(['from', 'to']);
    });
  });
  it('il y a toujours une rame visible, plus longue quand le service grandit', () => {
    const count = (level: number) => { const life = new Life(id, random()); life.settle(input(id, level)); return drawn(life).names.filter((n) => /^metro\d\d\.[xy]$/.test(n)).length; };
    expect(count(1)).toBe(m.tracks.length * m.cars[1]!);
    expect(count(100)).toBe(m.tracks.length * m.cars[5]!);
    expect(count(100)).toBeGreaterThan(count(1));
  });
  it.each([1, 30, 100])('niveau %i : les départs montent, voyagent à bord et descendent à l’autre quai', (lv) => {
    const life = new Life(id, random(11)), i = input(id, lv), aboard = new Set<object>(), out = new Set<object>(), since = new Map<object, number>();
    let longest = 0, crowd = 0;
    run(life, i, 300, () => {
      let now = 0;
      for (const w of life.walkers) {
        if (!w.aboard) { if (aboard.has(w)) out.add(w); since.delete(w); continue; }
        now++; aboard.add(w); expect(w.lane).not.toBe('arrivals');
        since.set(w, (since.get(w) ?? 0) + .05); longest = Math.max(longest, since.get(w)!);
      }
      crowd = Math.max(crowd, now);
    });
    expect(out.size).toBeGreaterThan(15);
    expect(crowd).toBeGreaterThan(1);
    expect(longest).toBeLessThan((m.ride + m.stay) * 2); // jamais emporté pour un deuxième tour
  });
  it('sur le quai, on se tient à sa hauteur', () => {
    for (const { wait, land } of m.tracks) for (const [x, y] of [...wait, ...land]) expect(level(PLANS[id], x, y)).toBe(m.z);
    const [x, y] = m.out.at(-1)!;
    expect(level(PLANS[id], x, y)).toBe(1);
  });
});

const KINDS = ['vip', 'rush', 'bag'] as const, OBJECT = { vip: 'vip.', rush: 'coach.', bag: 'stuck' } as const;
type Kind = (typeof KINDS)[number];
const each = airports.flatMap((id) => KINDS.map((kind) => [id, kind] as const));
/** joue l'action pendant `seconds` ; rend ce qu'il en reste */
function play(life: Life, i: SceneInput, kind: Kind, seconds: number, from: number = EVENTS[kind].stays): number {
  let left = from;
  for (let t = 0; t < seconds; t += .05) { left -= .05; life.update(.05, { ...i, event: { kind, left } }); }
  return left;
}
const shows = (life: Life, kind: Kind) => { const { names } = drawn(life); return { object: names.some((n) => n.startsWith(OBJECT[kind])), bubble: names.includes(`bubble-${kind}`) }; };

describe('les petites actions', () => {
  it.each(each)('%s, %s : l’objet arrive avec sa bulle, et se touche', (id, kind) => {
    const life = new Life(id, random()), i = input(id, 30), { map } = PLANS[id];
    life.settle(i);
    expect(life.hotspots()).toEqual([]);
    // l'avion VIP peut attendre que la piste se libère
    play(life, i, kind, 13);
    expect(shows(life, kind)).toEqual({ object: true, bubble: true });
    const bubble = drawn(life).all.find((s) => s.name === `bubble-${kind}`)!, x = bubble.x - bubble.y + map.ox, y = (bubble.x + bubble.y) / 2 - bubble.z + map.oy;
    // la bulle est dans la carte, et on la touche en plein milieu
    expect(x > 12 && x < map.w - 12 && y > 26 && y < map.h).toBe(true);
    expect(life.hotspots().some((r) => x >= r.x && x <= r.x + r.w && y - 13 >= r.y && y - 13 <= r.y + r.h)).toBe(true);
  });

  it.each(each)('%s, %s : réussie, une gerbe d’étincelles ; puis plus rien', (id, kind) => {
    const life = new Life(id, random()), i = input(id, 30);
    life.settle(i);
    play(life, i, kind, 13);
    const calm = sparks(life);
    life.update(.05, { ...i, collected: 1, rush: kind === 'rush' });
    expect(sparks(life) - calm).toBe(24);
    expect(life.hotspots()).toEqual([]);
    run(life, i, 25);
    expect(shows(life, kind)).toEqual({ object: false, bubble: false });
    expect(sparks(life)).toBe(0);
  });

  it.each(each)('%s, %s : expirée, elle s’en va sans signe d’échec', (id, kind) => {
    const life = new Life(id, random()), i = input(id, 30);
    life.settle(i);
    const left = play(life, i, kind, EVENTS[kind].stays - .03);
    expect(left).toBeLessThan(.1);
    const calm = sparks(life);
    life.update(.05, i);
    expect(sparks(life)).toBeLessThanOrEqual(calm);
    expect(shows(life, kind).bubble).toBe(false);
    expect(life.hotspots()).toEqual([]);
    run(life, i, 25);
    expect(shows(life, kind).object).toBe(false);
    expect(life.walkers.some((w) => w.lane === 'coach')).toBe(false);
  });

  it.each(KINDS)('%s : la carte ne devine pas, une action perdue en pleine attente ne se fête pas', (kind) => {
    const life = new Life('regional', random()), i = input('regional', 30);
    life.settle(i);
    play(life, i, kind, 6);
    const calm = sparks(life);
    life.update(.05, i);
    expect(sparks(life)).toBeLessThanOrEqual(calm);
  });

  it.each(KINDS)('%s : touchée à la toute dernière seconde, elle se fête quand même', (kind) => {
    const life = new Life('regional', random()), i = input('regional', 30, {}, { collected: 4 });
    life.settle(i);
    play(life, i, kind, EVENTS[kind].stays - .1);
    const calm = sparks(life);
    life.update(.05, { ...i, collected: 5 });
    expect(sparks(life) - calm).toBe(24);
  });

  it.each(airports)('%s : les touristes descendent un par un, attendent, puis entrent tous', (id) => {
    const life = new Life(id, random()), i = input(id, 30), waiting = () => life.walkers.filter((w) => w.lane === 'coach').length, n = PLANS[id].coach.line.length;
    life.settle(i);
    play(life, i, 'rush', 1);
    expect(waiting()).toBe(0);
    let before = 0;
    let left: number = EVENTS.rush.stays - 1;
    for (let t = 0; t < 14; t += .05) { left -= .05; life.update(.05, { ...i, event: { kind: 'rush', left } }); expect(waiting() - before).toBeLessThan(2); before = waiting(); }
    expect(waiting()).toBe(n);
    run(life, { ...i, rush: true }, 60);
    expect(waiting()).toBe(0);
  });

  it.each(airports)('%s : même quand un car fait déborder les files, personne n’est debout sur quelqu’un', (id) => {
    let shared = 0, most = 0, looks = 0;
    for (const seed of [3, 8, 21]) {
      const life = new Life(id, random(seed)), i = input(id, 30);
      life.settle(i);
      play(life, i, 'rush', 13);
      run(life, { ...i, rush: true, collected: 1 }, 90, () => {
        const at = new Map<string, number>();
        for (const w of life.walkers) if (!w.aboard && !w.path.length && w.lane !== 'coach') { const key = `${w.x.toFixed(1)},${w.y.toFixed(1)}`; at.set(key, (at.get(key) ?? 0) + 1); }
        looks++;
        const now = Math.max(1, ...at.values());
        if (now > 1) shared++;
        most = Math.max(most, now);
      });
    }
    // deux passants peuvent se croiser au même point, jamais y rester
    expect(shared / looks, `jusqu'à ${most} ensemble`).toBeLessThan(.02);
  });

  it.each(each)('%s, %s : la bulle reste dans la partie visible, et s’y touche', (id, kind) => {
    const life = new Life(id, random()), i = input(id, 30, {}, { event: { kind, left: 8 } }), { map } = PLANS[id];
    life.settle(i);
    for (const view of [{ x: 0, y: 0, w: 195, h: 170 }, { x: map.w - 195, y: map.h - 170, w: 195, h: 170 }, { x: map.w / 2 - 97, y: map.h / 2 - 85, w: 195, h: 170 }]) {
      life.view = view;
      const b = drawn(life).all.find((s) => s.name.startsWith('bubble'))!, x = b.x - b.y + map.ox, y = (b.x + b.y) / 2 - b.z + map.oy;
      expect(x - 12 >= view.x && x + 12 <= view.x + view.w && y - 27 >= view.y && y <= view.y + view.h, `${x} ${y}`).toBe(true);
      expect(life.hotspots().some((r) => x >= r.x && x <= r.x + r.w && y - 13 >= r.y && y - 13 <= r.y + r.h)).toBe(true);
    }
  });

  it('pendant un rush, plus de monde et des pas plus rapides', () => {
    const people = (rush: boolean) => {
      const life = new Life('national', random(3)), i = input('national', 60, {}, { rush });
      life.settle(i);
      const seen = new Set<object>();
      let sum = 0;
      run(life, i, 60, () => { sum += life.walkers.length; life.walkers.forEach((w) => seen.add(w)); });
      return { sum, seen: seen.size };
    };
    const [calm, rush] = [people(false), people(true)];
    expect(rush.seen).toBeGreaterThan(calm.seen * 1.2);
    expect(rush.sum).toBeGreaterThan(calm.sum);
  });

  it.each(each)('%s, %s : reprise en route, tout est déjà en place', (id, kind) => {
    const life = new Life(id, random()), i = input(id, 30, {}, { event: { kind, left: 8 } });
    life.settle(i);
    expect(shows(life, kind)).toEqual({ object: true, bubble: true });
    expect(life.hotspots().length).toBeGreaterThan(0);
  });

  it.each(each)('%s, %s : en mouvements réduits, tout est posé, immobile, et disparaît d’un coup', (id, kind) => {
    const life = new Life(id, random()), i = input(id, 30, {}, { reducedMotion: true }), event = { kind, left: 10 };
    life.settle(i);
    const only = () => drawn(life).all.filter((s) => s.name.startsWith(OBJECT[kind]) || s.name.startsWith('bubble'));
    life.update(0, { ...i, event });
    const before = only();
    expect(before.length).toBe(2);
    life.update(0, { ...i, event: { kind, left: 4 } });
    expect(only()).toEqual(before);
    life.update(0, { ...i, rush: kind === 'rush' });
    expect(only()).toEqual([]);
    expect(sparks(life)).toBe(0);
    expect(life.walkers.some((w) => w.lane === 'coach')).toBe(false);
  });
});

import { AIRPORTS } from '../content/airports.ts';
import { visualStage } from '../sim/index.ts';
import type { AirportId, ElementId, ServiceId, ShopId } from '../sim/types.ts';
import { PLANS, type AirportPlan, type Pt, type StandPlan } from './routes.ts';
import type { SceneInput } from './types.ts';

/** Tout ce qui bouge. Illustre les chiffres du jeu sans jamais les calculer. */
export interface SpriteOptions { bias?: number; alpha?: number; livery?: number }
export interface Sink {
  sprite(name: string, x: number, y: number, z: number, o?: SpriteOptions): void;
  shadow(name: string, x: number, y: number, z: number, base: number): void;
}
export const MAX_PEOPLE = 40;
const WALK = 14, FLOOR = 1, WALKERS = 16;

type Lane = 'departures' | 'arrivals' | 'apron';
type Stop = { k: 'go'; to: Pt[] } | { k: 'queue'; service: ServiceId } | { k: 'shop'; id: ShopId } | { k: 'browse' };
interface Walker { look: number; x: number; y: number; path: Pt[]; stops: Stop[]; lane: Lane; shop: ShopId | null; wait: number; dist: number; dx: number; dy: number }
interface Pop { x: number; y: number; z: number; text: string; age: number }
/** étincelles d'une amélioration */
interface Burst { at: [number, number, number]; big: boolean; turn: number; age: number }

export class Life {
  readonly walkers: Walker[] = [];
  private readonly plan: AirportPlan;
  private readonly queues = new Map<ServiceId, { line: Walker[]; timer: number }>();
  private readonly spawn = { departures: 0, arrivals: 0 };
  private readonly stands: { plan: StandPlan; t: number; owned: boolean; boarded: number }[];
  private readonly earned: Partial<Record<string, number>> = {};
  private readonly random: () => number;
  private readonly id: AirportId;
  private readonly money: (n: number) => string;
  private pops: Pop[] = [];
  private bursts: Burst[] = [];
  private t = 0;
  private pile = 0;
  private input: SceneInput | null = null;
  /** les bulles d'argent restent muettes pendant la mise en place */
  private quiet = false;

  constructor(id: AirportId, random: () => number, money: (n: number) => string = (n) => `${Math.round(n)}$`) {
    this.id = id;
    this.money = money;
    this.random = random;
    this.plan = PLANS[id];
    for (const s of Object.keys(this.plan.queues) as ServiceId[]) this.queues.set(s, { line: [], timer: 0 });
    this.stands = this.plan.stands.map((plan, i) => ({ plan, t: PARKED + 2 + i * plan.loop / this.plan.stands.length, owned: false, boarded: 0 }));
  }

  /** remplit l'aéroport d'un coup, pour ne pas ouvrir sur un terminal vide */
  settle(input: SceneInput, seconds = 45): void {
    this.quiet = true;
    for (let i = 0; i < seconds * 10; i++) this.update(.1, input);
    this.quiet = false;
    for (const s of this.stands) if (s.owned) s.t = Math.max(PARKED + 1, Math.min(s.t, leave(s.plan) - 1));
  }

  queueLength(s: ServiceId): number { return this.queues.get(s)?.line.length ?? 0; }

  update(dt: number, input: SceneInput): void {
    if (this.input && !this.quiet && !input.reducedMotion) this.cheer(this.input.levels, input.levels);
    this.input = input;
    this.t += dt;
    const { flow } = input;
    this.spawnLane('departures', dt, flow.departures);
    this.spawnLane('arrivals', dt, flow.arrivals);
    for (const [service, q] of this.queues) this.serve(service, q, dt);
    for (let i = this.walkers.length - 1; i >= 0; i--) if (!this.walk(this.walkers[i]!, dt)) this.walkers.splice(i, 1);
    this.stands.forEach((s) => this.fly(s, dt));
    const jam = flow.load.baggage === 1 && this.plan.pile ? this.plan.pile.length : 0;
    this.pile += Math.sign(jam - this.pile) * Math.min(Math.abs(jam - this.pile), dt * .8);
    for (const [id, perSec] of Object.entries(flow.byElement)) this.earned[id] = (this.earned[id] ?? 0) + perSec * dt;
    this.pops = this.pops.filter((p) => (p.age += dt) < 1.5);
    this.bursts = this.bursts.filter((b) => (b.age += dt) < (b.big ? 1 : .6));
  }

  private cheer(before: SceneInput['levels'], after: SceneInput['levels']): void {
    if (before === after) return;
    for (const [id, level] of Object.entries(after) as [ElementId, number][]) {
      const old = before[id] ?? level, at = this.spot(id);
      if (level > old && at && this.bursts.length < 8) this.bursts.push({ at, big: visualStage(level) > visualStage(old), turn: this.random() * 6, age: 0 });
    }
  }
  /** point de la carte qui représente un élément */
  private spot(id: ElementId): [number, number, number] | null {
    const { plan } = this, stand = plan.stands.find((s) => s.plane === id);
    if (stand) return [stand.x, stand.y, 24];
    const at = plan.queues[id as ServiceId]?.[0] ?? plan.shops[id as ShopId] ?? (id === 'baggage' ? plan.pile?.[0] : undefined);
    return at ? [at[0], at[1], 20] : null;
  }

  /** secondes entre deux passagers à l'écran : quelques-uns au début, un flot continu ensuite */
  private interval(perMin: number): number { return 1 / Math.min(.85, .2 + .13 * Math.log2(1 + perMin / 6)); }

  private spawnLane(lane: 'departures' | 'arrivals', dt: number, perMin: number): void {
    if (perMin <= 0) return;
    this.spawn[lane] += dt;
    if (this.spawn[lane] < this.interval(perMin)) return;
    if (this.walkers.length >= MAX_PEOPLE - 6 || !this.room(lane)) return;
    this.spawn[lane] = 0;
    const { plan } = this, stops: Stop[] = [], shop = this.random() < .45 ? this.openShop(lane) : null;
    const chain = AIRPORTS[this.id][lane].filter((s) => this.queues.has(s));
    if (lane === 'departures') stops.push({ k: 'go', to: plan.street.in.slice(1) });
    else stops.push({ k: 'go', to: plan.after.land ?? [] });
    chain.forEach((service, i) => {
      if (lane === 'departures' && shop && i === chain.length - 1) stops.push({ k: 'shop', id: shop });
      stops.push({ k: 'queue', service });
    });
    if (lane === 'arrivals' && shop) stops.push({ k: 'shop', id: shop });
    const exit: Pt[] = lane === 'departures' ? [[this.gateX(), 1], [this.gateX(), -3]] : plan.street.out;
    stops.push({ k: 'go', to: exit });
    const from = lane === 'departures' ? plan.street.in[0]! : ([this.gateX(), -3] as Pt);
    this.add(lane, from, stops);
  }
  private gateX(): number { return (this.plan.gateDoor[0] + this.plan.gateDoor[1]) / 2; }

  /** On n'envoie personne si la file du service qui limite est déjà pleine : elle ne déborde pas sur les autres. */
  private room(lane: 'departures' | 'arrivals'): boolean {
    return AIRPORTS[this.id][lane].every((s) => {
      const slots = this.plan.queues[s];
      if (!slots) return true;
      return this.walkers.filter((w) => this.queues.get(s)!.line.includes(w) || w.stops.some((q) => q.k === 'queue' && q.service === s)).length < slots.length;
    });
  }
  private openShop(lane: 'departures' | 'arrivals'): ShopId | null {
    const open = this.plan.visits[lane].filter((s) => (this.input?.levels[s] ?? 0) > 0 && !this.walkers.some((w) => w.shop === s));
    return open[Math.floor(this.random() * open.length)] ?? null;
  }
  private add(lane: Lane, at: Pt, stops: Stop[]): void {
    const shop = stops.find((s) => s.k === 'shop');
    this.walkers.push({ look: Math.floor(this.random() * WALKERS), x: at[0], y: at[1], path: [], stops, lane, shop: shop?.k === 'shop' ? shop.id : null, wait: 0, dist: this.random() * 9, dx: 0, dy: 0 });
  }

  private serve(service: ServiceId, q: { line: Walker[]; timer: number }, dt: number): void {
    const head = q.line[0], slots = this.plan.queues[service]!;
    if (!head) { q.timer = 0; return; }
    if (Math.hypot(head.x - slots[0]![0], head.y - slots[0]![1]) > 1) return;
    const { flow } = this.input!, lane = head.lane === 'arrivals' ? flow.arrivals : flow.departures, load = flow.load[service] ?? 0;
    q.timer += dt;
    if (q.timer < this.interval(lane) * (load >= .999 ? 1.35 : .3 + .4 * load)) return;
    q.timer = 0;
    q.line.shift();
    head.path = [...(this.plan.after[service] ?? [])];
    q.line.forEach((w, i) => { w.path = [slots[Math.min(i, slots.length - 1)]!]; });
  }

  /** faux quand le personnage quitte la carte */
  private walk(w: Walker, dt: number): boolean {
    if (w.wait > 0) {
      w.wait -= dt;
      if (w.wait <= 0 && w.shop) { const [x, y] = this.plan.shops[w.shop]!; this.pop(w.shop, x, y - 4, 20); w.shop = null; }
      return true;
    }
    let left = WALK * dt;
    while (left > 0) {
      const to = w.path[0];
      if (!to) {
        w.dx = w.dy = 0;
        if ([...this.queues.values()].some((q) => q.line.includes(w))) return true;
        const next = w.stops.shift();
        if (!next) return false;
        if (next.k === 'go') w.path = [...next.to];
        else if (next.k === 'shop') { w.path = [this.plan.shops[next.id]!]; w.stops.unshift({ k: 'browse' }); }
        else if (next.k === 'browse') { w.wait = 2.2; return true; }
        else { const { line } = this.queues.get(next.service)!, slots = this.plan.queues[next.service]!; line.push(w); w.path = [slots[Math.min(line.length - 1, slots.length - 1)]!]; }
        if (!w.path.length) return true;
        continue;
      }
      const dx = to[0] - w.x, dy = to[1] - w.y, d = Math.hypot(dx, dy);
      if (d <= left) { w.x = to[0]; w.y = to[1]; w.path.shift(); left -= d; w.dist += d; if (d > 0) { w.dx = dx; w.dy = dy; } continue; }
      w.x += dx / d * left; w.y += dy / d * left;
      w.dx = dx; w.dy = dy; w.dist += left;
      left = 0;
    }
    return true;
  }

  private fly(s: (typeof this.stands)[number], dt: number): void {
    const { input } = this, owned = (input!.levels[s.plan.plane] ?? 0) > 0;
    if (owned && !s.owned && !this.quiet) { s.t = 0; s.boarded = 0; }
    s.owned = owned;
    if (!owned || input!.reducedMotion) { s.t = Math.max(s.t, PARKED + 1); if (owned) s.t = Math.min(s.t, leave(s.plan) - 1); return; }
    const before = s.t;
    s.t += dt;
    if (s.t >= s.plan.loop) { s.t -= s.plan.loop; s.boarded = 0; return; }
    if (before < PARKED && s.t >= PARKED) this.pop(s.plan.plane, s.plan.x, s.plan.y, 26);
    // six passagers descendent, puis six montent
    const n = Math.floor((s.t - PARKED - .8) / .9);
    if (n > s.boarded && s.boarded < 14 && s.t < leave(s.plan) - 3) {
      s.boarded++;
      if (this.walkers.length >= MAX_PEOPLE || s.boarded === 7 || s.boarded === 8) return;
      const side: Pt = [s.plan.x + 7, s.plan.y + 7], door: Pt[] = [[this.gateX(), -9], [this.gateX(), -3]];
      if (s.boarded < 7) this.add('apron', side, [{ k: 'go', to: door }]);
      else this.add('apron', door[1]!, [{ k: 'go', to: [door[0]!, side] }]);
    }
  }

  private pop(id: string, x: number, y: number, z: number): void {
    const amount = this.earned[id] ?? 0;
    this.earned[id] = 0;
    if (this.quiet || this.input?.reducedMotion || amount < .5) return;
    this.pops.push({ x, y, z, text: `+${this.money(amount)}`, age: 0 });
  }

  draw(out: Sink): void {
    const { plan, input } = this;
    if (!input) return;
    const stage = (id: string) => visualStage(input.levels[id as ServiceId] ?? 0);
    for (const s of this.stands) this.drawPlane(out, s, stage(s.plan.plane));
    this.traffic(out);
    for (const w of this.walkers) {
      const z = w.y > 0 && w.y < plan.terminal.y1 && w.x > plan.terminal.x0 && w.x < plan.terminal.x1 ? FLOOR : 0;
      const sx = w.dx - w.dy, sy = w.dx + w.dy, moving = w.dx !== 0 || w.dy !== 0, waiting = !moving && w.lane !== 'apron';
      const frame = moving ? [0, 1, 0, 2][Math.floor(w.dist / 2.2) & 3]! : 0;
      out.shadow('foot.sh', w.x, w.y, z, z);
      out.sprite(`p${w.look}.${sy < -.01 || waiting ? 1 : 0}${sx < -.01 ? 1 : 0}${frame}`, w.x, w.y, z, { bias: 1.2 });
    }
    for (const s of plan.staff) {
      const st = stage(s.needs), z = s.at[1] > 0 ? FLOOR : 0;
      if (st < (s.from ?? 1) || st > (s.to ?? 5)) continue;
      out.shadow('foot.sh', ...s.at, z, z);
      out.sprite(`s${s.look}.000`, ...s.at, z, { bias: .6 });
    }
    const seated = Math.min(plan.seatCount[stage('gate')] ?? 0, Math.ceil((input.flow.load.gate ?? 0) * plan.seats.length));
    plan.seats.slice(0, seated).forEach(([x, y], i) => out.sprite(`p${(i * 5 + 3) % WALKERS}.sit`, x, y, FLOOR + 2.4, { bias: 1.5 }));
    if (plan.belt && stage(plan.belt.needs) > 0) for (let i = 0; i < 6; i++) { const [x, y] = along(plan.belt.path, this.t * 8 + i * 13.6); out.sprite(`bag${i}`, x, y, 5, { bias: .4 }); }
    plan.pile?.slice(0, Math.floor(this.pile)).forEach(([x, y], i) => { out.sprite(`bag${i % 6}`, x, y, 0, { bias: .5 }); if (i % 2) out.sprite(`bag${(i + 2) % 6}`, x + 1.5, y, 5, { bias: .5 }); });
    this.marker(out);
    for (const p of this.pops) {
      const k = p.age / 1.5, z = p.z + 16 * (1 - (1 - k) ** 3), alpha = k > .7 ? (1 - k) / .3 : 1;
      // une espace, même insécable, prend la moitié de la place d'une lettre
      const wide = (c: string) => (/\s/.test(c) ? 2 : 4);
      let at = -[...p.text].reduce((sum, c) => sum + wide(c), 0) / 2;
      for (const c of p.text) { if (wide(c) > 2) out.sprite(`g${c}`, p.x + at / 2, p.y - at / 2, z, { bias: 120, alpha }); at += wide(c); }
    }
    for (const b of this.bursts) {
      const k = b.age / (b.big ? 1 : .6), n = b.big ? 14 : 6, far = (b.big ? 26 : 13) * (1 - (1 - k) ** 3), [x, y, z] = b.at;
      for (let i = 0; i < n; i++) {
        const a = b.turn + i * 6.283 / n, r = far * (i & 1 ? 1 : .62), dx = Math.cos(a) * r, dy = Math.sin(a) * r * .8 + 9 * k * k;
        out.sprite(`spark${Math.min(2, Math.floor(k * 3) + (i & 1 && !b.big ? 1 : 0))}`, x + dx / 2, y - dx / 2, z - 8 - dy, { bias: 120 });
      }
    }
  }

  /** bulle au-dessus de ce qui limite le circuit */
  private marker(out: Sink): void {
    const id = this.input!.flow.bottleneck, at = id && this.spot(id);
    if (at) out.sprite('alert', at[0], at[1], at[2] + (this.input!.reducedMotion ? 0 : Math.round(Math.sin(this.t * 4) * 1.4)), { bias: 110 });
  }

  private drawPlane(out: Sink, s: (typeof this.stands)[number], stage: number): void {
    if (!s.owned) return;
    const p = flight(s.t, s.plan, this.plan.runway);
    if (!p) return;
    const yaw = Math.round(p.yaw / (Math.PI / 24)), pitch = yaw ? 0 : Math.max(0, Math.min(3, Math.round(p.pitch * 16))), name = `${s.plan.plane}.${yaw}.${pitch}`;
    out.shadow(`${name}.0.sh`, p.x, p.y, p.z, 0);
    out.sprite(`${name}.${p.spin ? Math.floor(this.t * 24) & 1 : 0}`, p.x, p.y, p.z, { livery: stage - 1 + (s.plan.plane === 'turboprop' ? 5 : 0) });
  }

  private traffic(out: Sink): void {
    const { plan, t } = this, [near, far] = plan.lanes, still = this.input!.reducedMotion;
    const car = (name: string, x: number, y: number) => { out.shadow(`${name}.sh`, x, y, 0, 0); out.sprite(name, x, y, 0); };
    for (let i = 0; i < 3; i++) car(`car${i}.1`, 430 - mod((still ? 0 : t * (30 + i * 2)) + i * 300 + 60, 860), far);
    car('car3.0', mod((still ? 0 : t * 33) + 220, 860) - 430, near);
    if (plan.busStop !== undefined) {
      const k = still ? 9 : mod(t, 26), x = k < 7 ? plan.busStop - 430 * (1 - k / 7) ** 2 : k < 13 ? plan.busStop : plan.busStop + 430 * ((k - 13) / 7) ** 2;
      if (k < 20) car('bus.0', x, near);
    }
    if (plan.train && (this.input!.levels[plan.train.needs] ?? 0) > 0) for (let i = 0; i < 3; i++) {
      const d = (still ? 40 : t * 17) + 400 - i * 14, [x, y] = along(plan.train.path, d), [nx, ny] = along(plan.train.path, d + .5);
      const dir = Math.abs(nx - x) > Math.abs(ny - y) ? (nx > x ? 0 : 2) : ny > y ? 1 : 3;
      car(`train${i}.${dir}`, x, y);
    }
  }
}
/** instant où l'avion est garé, et celui où il repart */
export const PARKED = 9;
const leave = (s: StandPlan) => s.loop - 11;
const ease = (k: number) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));
const mod = (a: number, b: number) => ((a % b) + b) % b;

interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; spin: boolean }
/** cycle d'un avion : approche, roulage, stationnement, repoussage, décollage */
export function flight(t: number, s: StandPlan, runway: number): Pose | null {
  const rad = 16, turn = s.x - rad, quarter = Math.PI / 2, D = leave(s), pose = { z: 0, pitch: 0, spin: true };
  if (t < 5) { const q = t / 5; return { ...pose, x: turn - 460 * (1 - q) ** 1.35, y: runway, z: Math.max(0, 118 * (1 - q * 1.45)), yaw: 0, pitch: q < .69 ? .12 : .12 * Math.max(0, 1 - (q - .69) * 8) }; }
  const arc = (a: number): Pose => ({ ...pose, x: turn + rad * Math.sin(a), y: runway + rad * (1 - Math.cos(a)), yaw: a });
  const lane = (q: number): Pose => ({ ...pose, x: s.x, y: runway + rad + (s.y - runway - rad) * q, yaw: quarter });
  if (t < 6.8) return arc(ease((t - 5) / 1.8) * quarter);
  if (t < PARKED) return lane(ease((t - 6.8) / (PARKED - 6.8)));
  if (t < D) return { ...lane(1), spin: false };
  if (t < D + 2.4) return lane(1 - ease((t - D) / 2.4));
  if (t < D + 4.4) return arc(quarter * (1 - ease((t - D - 2.4) / 2)));
  const q = (t - D - 4.4) / 5;
  if (q > 1) return null;
  const run = q * q * 560;
  return { ...pose, x: turn + run, y: runway, z: Math.max(0, run - 110) * .4, yaw: 0, pitch: run > 90 ? .2 : 0 };
}

/** point à la distance d le long d'une boucle */
function along(path: Pt[], d: number): Pt {
  const len = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1])), total = len.reduce((a, b) => a + b, 0);
  let left = mod(d, total);
  for (let i = 0; i < len.length; i++) {
    if (left <= len[i]!) { const k = left / len[i]!, a = path[i]!, b = path[i + 1]!; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    left -= len[i]!;
  }
  return path[0]!;
}

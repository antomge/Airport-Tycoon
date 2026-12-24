import { AIRPORTS } from '../content/airports.ts';
import { EVENTS } from '../content/events.ts';
import { visualStage } from '../sim/index.ts';
import type { AirportId, ElementId, EventKind, ServiceId, ShopId } from '../sim/types.ts';
import { clamp } from './camera.ts';
import type { Rect } from './format.ts';
import { PLANS, type AirportPlan, type MetroPlan, type Pt, type StandPlan } from './routes.ts';
import type { SceneInput } from './types.ts';

/** Tout ce qui bouge. Illustre les chiffres du jeu sans jamais les calculer. */
export interface SpriteOptions {
  bias?: number;
  alpha?: number;
  livery?: number;
  /** un avion : la lumière du sol faiblit avec la hauteur, au lieu de se voir à travers ses ailes */
  plane?: boolean;
}
export interface Sink {
  sprite(name: string, x: number, y: number, z: number, o?: SpriteOptions): void;
  shadow(name: string, x: number, y: number, z: number, base: number): void;
}
/** personnes à l'écran, au plus : par défaut, et pendant un rush sur la plus grande carte */
const PEOPLE = 40;
export const MAX_PEOPLE = 120;
const WALK = 14, FLOOR = 1, WALKERS = 16;
/** pendant un rush : pas plus rapide, passages plus fréquents */
const HURRY = 1.6, RUSH = 1.9;
/** le service qui limite sert moins vite que les gens n'arrivent : sa file s'allonge */
const SLOW = 1.35;

/** noms des images de marche, rangés par personnage, dos, sens et pas */
const WALKING = Array.from({ length: WALKERS * 12 }, (_, i) => `p${Math.floor(i / 12)}.${Math.floor(i / 6) % 2}${Math.floor(i / 3) % 2}${i % 3}`), STEP = [0, 1, 0, 2], ON_FLOOR: SpriteOptions = { bias: 1.2 };

type Lane = 'departures' | 'arrivals' | 'apron' | 'coach';
/** 'line' : attend dans la file du car. `near` : déjà au bout de la file, il y prend rang. 'ride' : attend sa rame ; 'board' : y monte ; 'pass' : patiente à la descente tant que la file suivante est pleine. */
type Stop = { k: 'go'; to: Pt[] } | { k: 'queue'; service: ServiceId; near?: boolean } | { k: 'shop'; id: ShopId } | { k: 'browse' } | { k: 'line' } | { k: 'ride' } | { k: 'board' } | { k: 'pass'; service: ServiceId };
/** `track` : voie de la rame qu'il attend ou qui l'emporte ; `spot` : sa place sur le quai ; `aboard` : on ne le voit plus */
interface Walker { look: number; x: number; y: number; path: Pt[]; stops: Stop[]; lane: Lane; shop: ShopId | null; wait: number; dist: number; dx: number; dy: number; track: number; spot: Pt | null; aboard: boolean }
/** file d'un service ; un service traversé dans les deux sens en a deux */
interface Queue { service: ServiceId; line: Walker[]; timer: number; slots: Pt[]; before: Pt[]; after: Pt[] }
type Way = 'departures' | 'arrivals';
interface Pop { x: number; y: number; z: number; text: string; age: number }
/** étincelles : petite amélioration, palier, petite action réussie */
interface Burst { at: [number, number, number]; size: 0 | 1 | 2; turn: number; age: number }
const SPARKS = [{ n: 6, far: 13, lasts: .6 }, { n: 14, far: 26, lasts: 1 }, { n: 24, far: 40, lasts: 1.2 }] as const;

export class Life {
  readonly walkers: Walker[] = [];
  /** partie visible de la carte : la bulle d'une petite action reste au bord quand celle-ci se passe plus loin */
  view: Rect | null = null;
  private readonly plan: AirportPlan;
  private readonly queues: Queue[] = [];
  /** les files réservées à ceux qui arrivent */
  private readonly back = new Map<ServiceId, Queue>();
  private readonly spawn = { departures: 0, arrivals: 0 };
  private readonly stands: { plan: StandPlan; t: number; owned: boolean; boarded: number }[];
  private readonly road: Road[];
  /** secondes avant que la piste soit libre : un seul avion à la fois s'y pose ou en décolle */
  private busy = 0;
  /** l'avion VIP : `t` depuis son approche (négatif = attend la piste), `gone` depuis son départ */
  private vip: { t: number; gone: number } | null = null;
  private event: { kind: EventKind; left: number } | null = null;
  private collected = 0;
  private coach: Vehicle | null = null;
  /** la file du car peut entrer */
  private invited = false;
  /** touristes déjà descendus, et secondes avant le prochain mouvement de la file */
  private landed = 0;
  private pace = 0;
  private readonly crowd: number;
  /** secondes de marche entre l'entrée et chaque file, selon le circuit */
  private readonly reach: Record<'departures' | 'arrivals', Partial<Record<ServiceId, number>>>;
  private belt = 0;
  /** par voie du train : secondes avant la prochaine descente */
  private readonly doors: number[];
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
    const { queues, before, after, back } = this.plan;
    for (const [service, slots] of Object.entries(queues) as [ServiceId, Pt[]][]) this.queues.push({ service, line: [], timer: 0, slots, before: before?.[service] ?? [], after: after[service] ?? [] });
    for (const [service, q] of Object.entries(back ?? {}) as [ServiceId, NonNullable<NonNullable<AirportPlan['back']>[ServiceId]>][]) this.back.set(service, { service, line: [], timer: 0, slots: q.line, before: q.before, after: q.after });
    this.queues.push(...this.back.values());
    this.stands = this.plan.stands.map((plan, i) => ({ plan, t: Math.min(parked(plan) + 2 + i * plan.loop / this.plan.stands.length, leave(plan) - .5), owned: false, boarded: 0 }));
    this.crowd = this.plan.people ?? PEOPLE;
    this.road = roads(this.plan);
    this.doors = (this.plan.metro?.tracks ?? []).map(() => 0);
    this.reach = { departures: this.walkTimes('departures'), arrivals: this.walkTimes('arrivals') };
  }

  /** remplit l'aéroport d'un coup, pour ne pas ouvrir sur un terminal vide */
  settle(input: SceneInput, seconds = 45 * this.crowd / PEOPLE): void {
    this.quiet = true;
    for (let i = 0; i < seconds * 10; i++) this.update(.1, input);
    this.quiet = false;
    for (const s of this.stands) if (s.owned) s.t = Math.max(parked(s.plan) + 2, Math.min(s.t, leave(s.plan) - 2));
    this.busy = 0;
    if (this.vip) this.vip.t = VIP_LANDS;
  }

  /** personnes debout dans la file (la plus longue des deux, s'il y en a une par sens), sans celles qui marchent encore vers elle */
  queueLength(s: ServiceId): number { return Math.max(0, ...this.queues.map((q) => (q.service === s ? q.line.filter((w) => { const to = w.path.at(-1); return !to || Math.hypot(to[0] - w.x, to[1] - w.y) < 7; }).length : 0))); }
  /** la file d'un service, selon le sens de passage */
  private queue(way: Way, s: ServiceId): Queue { return (way === 'arrivals' && this.back.get(s)) || this.queues.find((q) => q.service === s)!; }

  update(dt: number, input: SceneInput): void {
    if (this.input && !this.quiet && !input.reducedMotion) this.cheer(this.input.levels, input.levels);
    this.input = input;
    this.t += dt;
    this.busy = Math.max(0, this.busy - dt);
    this.follow(input);
    if (this.event?.kind !== 'bag') this.belt += dt;
    if (this.vip) this.flyVip(this.vip, dt);
    for (const r of this.road) drive(r, dt, this.random);
    this.doors.forEach((d, i) => { this.doors[i] = Math.max(0, d - dt); });
    this.unload(dt);
    const { flow } = input;
    this.spawnLane('departures', dt, flow.departures);
    this.spawnLane('arrivals', dt, flow.arrivals);
    for (const q of this.queues) this.serve(q, dt);
    // du plus ancien au plus récent : à une porte, le premier arrivé passe le premier
    for (const w of [...this.walkers]) if (!this.walk(w, dt)) this.walkers.splice(this.walkers.indexOf(w), 1);
    this.stands.forEach((s) => this.fly(s, dt));
    const jam = flow.load.baggage === 1 && this.plan.pile ? this.plan.pile.length : 0;
    this.pile += Math.sign(jam - this.pile) * Math.min(Math.abs(jam - this.pile), dt * .8);
    for (const [id, perSec] of Object.entries(flow.byElement)) this.earned[id] = (this.earned[id] ?? 0) + perSec * dt;
    this.pops = this.pops.filter((p) => (p.age += dt) < 1.5);
    this.bursts = this.bursts.filter((b) => (b.age += dt) < SPARKS[b.size].lasts);
  }

  /* ---------- petites actions ---------- */

  private follow(input: SceneInput): void {
    const next = input.event, was = this.event, done = input.collected > this.collected;
    this.collected = input.collected;
    this.event = next && { ...next };
    if (was && (!next || next.kind !== was.kind || next.left > was.left + .5)) {
      // expirée, elle s'en va sans rien dire
      this.finish(was.kind, done, input.reducedMotion);
    } else if (was || !next) return;
    if (next) this.begin(next.kind, input.reducedMotion || this.quiet || EVENTS[next.kind].stays - next.left > 1.5, input.reducedMotion);
  }

  /** `placed` : l'action a déjà commencé (ou rien ne doit bouger), tout est posé d'emblée */
  private begin(kind: EventKind, placed: boolean, still: boolean): void {
    const { coach } = this.plan;
    if (kind === 'vip') this.vip = { t: placed && (still || this.clear()) ? VIP_LANDS : -1, gone: -1 };
    if (kind !== 'rush') return;
    this.leaveCoach();
    this.walkers.splice(0, Infinity, ...this.walkers.filter((w) => w.lane !== 'coach'));
    this.invited = false;
    this.landed = 0;
    const road = this.road.find((r) => r.coach)!, car: Vehicle = { name: 'coach.0', half: 21, s: placed ? coach.stop : road.from - 21, v: placed ? 0 : 90, speed: 90, stop: coach.stop, wait: Infinity };
    this.coach = car;
    road.cars.push(car);
    makeRoom(road, car);
    if (placed) for (const at of coach.line) this.tourist(at);
  }

  /** les touristes descendent un par un, une fois le car à l'arrêt */
  private unload(dt: number): void {
    const { coach, plan } = this;
    this.pace = Math.max(0, this.pace - dt);
    if (!coach) return;
    if (!this.road.some((r) => r.cars.includes(coach))) { this.coach = null; return; }
    if ((this.event?.kind === 'rush' || this.invited) && coach.stop !== null && coach.stop - coach.s < .5 && this.pace <= 0 && this.landed < plan.coach.line.length) { this.tourist(this.coachDoor()); this.pace = .4; }
  }

  private finish(kind: EventKind, done: boolean, still: boolean): void {
    if (done && !still && !this.quiet) this.bursts.push({ at: this.tip(kind), size: 2, turn: this.random() * 6, age: 0 });
    if (kind === 'vip') { if (still || !this.vip || this.vip.t < 0) this.vip = null; else this.vip.gone = 0; }
    if (kind !== 'rush') return;
    this.invited = done;
    const door = this.coachDoor(), { coach } = this.plan;
    if (still) { this.walkers.splice(0, Infinity, ...this.walkers.filter((w) => w.lane !== 'coach')); for (const r of this.road) r.cars = r.cars.filter((c) => c !== this.coach); this.coach = null; return; }
    // réussie : le car repart et la file entre ; expirée : tout le monde remonte à bord
    if (!done) for (const w of this.walkers) if (w.lane === 'coach') { w.stops = [{ k: 'go', to: [door] }]; w.path = []; }
    if (this.coach) this.coach.wait = done ? 1.5 + .4 * (coach.line.length - this.landed) : 5;
  }
  private leaveCoach(): void { if (this.coach) { this.coach.wait = 0; this.coach = null; } }
  private coachDoor(): Pt { const { coach } = this.plan, road = this.road.find((r) => r.coach)!; return [coach.stop + 17, road.y - 7]; }
  private tourist(at: Pt): void {
    this.add('coach', at, [{ k: 'line' }]);
    this.walkers.at(-1)!.look = this.landed++ * 5 % WALKERS;
  }

  /** la piste est à lui dès qu'il l'attend : les autres avions patientent */
  private clear(): boolean { return this.busy <= 0 && !(this.vip && this.vip.gone < 0); }
  private flyVip(v: { t: number; gone: number }, dt: number): void {
    if (v.t < 0) { if (this.busy > 0 || dt <= 0) return; v.t = 0; }
    v.t = Math.min(VIP_LANDS, v.t + dt);
    if (v.gone < 0 || v.t < VIP_LANDS) return;
    if (v.gone === 0) this.busy = 5;
    if ((v.gone += dt) > 5) this.vip = null;
  }
  private vipPose(): Pose | null { return this.vip && this.vip.t >= 0 ? vipFlight(this.vip.t, this.vip.gone, this.plan.vip, this.plan.runway) : null; }

  /** la valise coincée : sur un tapis qui tourne, celle qui se trouve le plus près de l'endroit prévu */
  private stuck(): { at: [number, number, number]; bag: number } {
    const { plan } = this, { at, needs } = plan.stuck, st = visualStage(this.input?.levels[needs] ?? 0), [x, y, z] = at[Math.min(Math.max(st, 1), at.length) - 1]!;
    if (!plan.belt || st === 0) return { at: [x, y, z], bag: -1 };
    const far = (i: number) => { const [a, b] = this.beltBag(i); return Math.hypot(a - x, b - y); };
    let bag = 0;
    for (let i = 1; i < 6; i++) if (far(i) < far(bag)) bag = i;
    return { at: [...this.beltBag(bag), z], bag };
  }
  private beltBag(i: number): Pt { return along(this.plan.belt!.path, this.belt * 8 + i * 13.6); }

  /** où se passe l'action : le point au-dessus duquel flotte la bulle */
  private stage(kind: EventKind): [number, number, number] {
    if (kind === 'bag') { const [x, y, z] = this.stuck().at; return [x, y, z + 10]; }
    if (kind === 'vip') { const p = this.vipPose(); return p ? [p.x, p.y, p.z + 24] : [this.plan.vip, this.plan.runway, 24]; }
    const road = this.road.find((r) => r.coach)!;
    return [this.coach?.s ?? this.plan.coach.stop, road.y, 28];
  }
  /** où pointe la bulle */
  private tip(kind: EventKind): [number, number, number] {
    const [x, y, z] = this.stage(kind), { view: v, plan: { map } } = this;
    if (!v || v.w < 40 || v.h < 50) return [x, y, z];
    const px = x - y + map.ox, py = (x + y) / 2 - z + map.oy, dx = clamp(px, v.x + 15, v.x + v.w - 15) - px, dy = clamp(py, v.y + 30, v.y + v.h - 3) - py;
    return [x + dx / 2, y - dx / 2, z - dy];
  }
  /** zones à toucher pour faire l'action, en pixels de la carte ; vide tant qu'il n'y a rien à voir */
  hotspots(): Rect[] {
    const { event, plan: { map, coach } } = this;
    if (!event || (event.kind === 'vip' && !this.vipPose())) return [];
    const box = (x: number, y: number, z: number, l: number, r: number, up: number, down: number): Rect => ({ x: x - y + map.ox - l, y: (x + y) / 2 - z + map.oy - up, w: l + r, h: up + down });
    const [x, y, z] = this.stage(event.kind), bubble = box(...this.tip(event.kind), 12, 12, 26, 2);
    if (event.kind === 'bag') return [bubble, box(x, y, z - 10, 7, 7, 9, 4)];
    if (event.kind === 'vip') return [bubble, box(x, y, z - 24, 27, 27, 20, 14)];
    const [a, b] = [coach.line[0]!, coach.line.at(-1)!];
    return [bubble, box(x, y, 0, 27, 27, 30, 13), { x: b[0] - b[1] + map.ox - 5, y: (b[0] + b[1]) / 2 + map.oy - 14, w: a[0] - b[0] + 10, h: (a[0] - b[0]) / 2 + 17 }];
  }

  private cheer(before: SceneInput['levels'], after: SceneInput['levels']): void {
    if (before === after) return;
    for (const [id, level] of Object.entries(after) as [ElementId, number][]) {
      const old = before[id] ?? level, at = this.spot(id);
      if (level > old && at && this.bursts.length < 8) this.bursts.push({ at, size: visualStage(level) > visualStage(old) ? 1 : 0, turn: this.random() * 6, age: 0 });
    }
  }
  /** point de la carte qui représente un élément */
  private spot(id: ElementId): [number, number, number] | null {
    const { plan } = this, stand = plan.stands.find((s) => s.plane === id);
    if (stand) return [stand.x, stand.y, 24];
    const at = plan.spots?.[id] ?? (id === 'customs' ? plan.center : undefined) ?? plan.queues[id as ServiceId]?.[0] ?? plan.shops[id as ShopId] ?? (id === 'baggage' ? plan.pile?.[0] : undefined);
    return at ? [at[0], at[1], 20] : null;
  }

  /** secondes entre deux passagers à l'écran : quelques-uns au début, un flot continu ensuite */
  private interval(perMin: number): number { return 1 / Math.min(this.plan.rate ?? .85 * this.crowd / PEOPLE, .2 + .13 * Math.log2(1 + perMin / 6)) / (this.input?.rush ? RUSH : 1); }

  private spawnLane(lane: 'departures' | 'arrivals', dt: number, perMin: number): void {
    if (perMin <= 0) return;
    this.spawn[lane] += dt;
    if (this.spawn[lane] < this.interval(perMin)) return;
    // aucun des deux sens ne prend toute la place de l'autre
    if (this.walkers.length >= this.most() - 6 || this.walkers.filter((w) => w.lane === lane).length > .64 * this.most() || this.full(lane, this.chain(lane)[0]!) || !this.room(lane)) return;
    this.spawn[lane] = 0;
    const { plan } = this;
    if (lane === 'departures') {
      if (this.invited && this.walkers.some((w) => w.lane === 'coach')) return; // les touristes du car d'abord
      return this.add(lane, plan.street.in[0]!, [{ k: 'go', to: plan.street.in.slice(1) }, ...this.journey(this.chain(lane))]);
    }
    const stops: Stop[] = this.chain(lane).map((service) => ({ k: 'queue', service })), bridge = this.pickBridge();
    // avec un couloir, on passe devant les boutiques avant de prendre ses bagages
    this.shopping(stops, this.pickShop(lane), plan.aisle === undefined ? stops.length : 0);
    this.add(lane, bridge?.[0] ?? [this.gateX('in'), -3], [{ k: 'go', to: bridge?.slice(1) ?? plan.after.land ?? this.foot('in') }, ...stops, { k: 'go', to: plan.street.out }]);
  }
  /** services à file visible d'un circuit */
  private chain(lane: 'departures' | 'arrivals'): ServiceId[] { return AIRPORTS[this.id][lane].filter((s) => this.plan.queues[s]); }
  /** un départ : les services, une boutique peut-être, puis l'avion */
  private journey(chain: ServiceId[]): Stop[] {
    const { plan } = this, x = this.gateX('out'), shop = this.pickShop('departures'), bridge = this.pickBridge();
    const stops = chain.flatMap((service): Stop[] => [{ k: 'queue', service }, ...(service === plan.metro?.needs ? [{ k: 'ride' } as const] : [])]);
    this.shopping(stops, shop, stops.length - 1);
    return [...stops, { k: 'go', to: bridge ? [...(plan.toBridge ?? []), ...[...bridge].reverse()] : plan.foot ? [...(plan.toBridge ?? []), ...this.foot('out').reverse(), [x, -3]] : [[x, 1], [x, -3]] }];
  }
  /** glisse la visite d'une boutique dans le voyage : juste avant le service voulu par le plan, sinon à l'étape `usual` */
  private shopping(stops: Stop[], shop: ShopId | null, usual: number): void {
    if (!shop) return;
    const when = this.plan.when?.[shop], at = when === 'end' ? stops.length : when ? stops.findIndex((s) => s.k === 'queue' && s.service === when) : -1;
    stops.splice(at < 0 ? usual : at, 0, { k: 'shop', id: shop });
  }
  /** à pied entre la porte de la piste et le couloir */
  private foot(way: 'in' | 'out'): Pt[] { const x = this.gateX(way); return (this.plan.foot ?? []).map(([, y]): Pt => [x, y]); }
  private most(): number { return Math.round(this.crowd * (this.input?.rush ? 1.25 : 1)); }
  private gateX(way: 'in' | 'out'): number { const { gateDoor: [a, b], gateIn, gateOut } = this.plan; return (way === 'in' ? gateIn : gateOut) ?? (a + b) / 2; }
  /** passerelle d'un des avions du joueur, ou rien : on passe alors par la piste */
  private pickBridge(): Pt[] | undefined {
    const open = this.stands.filter((s) => (this.input?.levels[s.plan.plane] ?? 0) > 0);
    return open[Math.floor(this.random() * open.length)]?.plan.bridge;
  }
  private pickShop(lane: 'departures' | 'arrivals'): ShopId | null { return this.random() < .45 ? this.openShop(lane) : null; }

  private walkTimes(lane: 'departures' | 'arrivals'): Partial<Record<ServiceId, number>> {
    const { street, after } = this.plan, [first, ...rest] = lane === 'departures' ? street.in : after.land ?? [], times: Partial<Record<ServiceId, number>> = {};
    let at = first, far = 0;
    const go = (path: Pt[] = []) => { for (const p of path) { if (at) far += Math.hypot(p[0] - at[0], p[1] - at[1]); at = p; } };
    go(rest);
    if (!first) { // pas d'entrée unique : on compte sur les portes d'embarquement les plus proches
      const { stands } = this.plan, goal = this.queue(lane, this.chain(lane)[0]!).before[0] ?? this.queue(lane, this.chain(lane)[0]!).slots[0]!;
      far = stands.map(({ bridge }) => { const path = bridge ?? this.foot('in'), [x, y] = path[0]!, way = this.around({ x, y }, [...path.slice(1), goal]); return way.reduce((sum, p, i) => sum + Math.hypot(p[0] - (way[i - 1]?.[0] ?? x), p[1] - (way[i - 1]?.[1] ?? y)), 0); }).reduce((a, b) => a + b, 0) / stands.length * .6;
      at = goal;
    }
    for (const s of this.chain(lane)) { const q = this.queue(lane, s); go(q.before); go([q.slots[0]!]); times[s] = far / WALK; go(q.after); const m = this.plan.metro; if (m?.needs === s) { far += WALK * (m.ride + m.stay + (m.ride + m.stay) / m.tracks.length); at = m.out[0]; go(m.out); } }
    return times;
  }
  /** On n'envoie personne si la file du service qui limite va déborder : les places devant lui, plus ceux qu'il aura servis le temps d'y arriver. */
  private room(lane: 'departures' | 'arrivals'): boolean {
    const each = this.each(lane), chain = this.chain(lane), ride = this.plan.metro ? chain.indexOf(this.plan.metro.needs) : -1;
    return chain.every((s, i) => {
      const { line, slots } = this.queue(lane, s), coming = this.walkers.filter((w) => line.includes(w) || (this.queue(this.way(w), s).line === line && w.stops.some((q) => q.k === 'queue' && q.service === s))).length;
      // quand ça bloque après le train, on retient un peu plus tôt : le trop-plein attendrait devant le train au lieu du service qui limite
      const early = ride >= 0 && i > ride && !chain.slice(0, i).some((q) => (this.input!.flow.load[q] ?? 0) >= .999);
      return coming < slots.length - (early ? 5 : 3) + this.reach[lane][s]! / each;
    });
  }
  /** secondes entre deux passagers servis là où ça bloque */
  private each(lane: 'departures' | 'arrivals'): number { const { flow } = this.input!; return this.interval(lane === 'arrivals' ? flow.arrivals : flow.departures) * SLOW; }
  /** même calcul entre un service et le suivant, avec ceux qui marchent déjà vers lui */
  private full(lane: 'departures' | 'arrivals', s: ServiceId): boolean {
    const { line, slots } = this.queue(lane, s), here = line.length, chain = this.chain(lane), before = chain[chain.indexOf(s) - 1], leg = this.reach[lane][s]! - (before ? this.reach[lane][before]! : 0);
    const coming = this.walkers.filter((w) => { const next = w.stops.find((q) => q.k === 'queue'); return next?.k === 'queue' && next.service === s && this.queue(this.way(w), s).line === line && !this.queues.some((q) => q.line.includes(w)); }).length;
    return here + coming >= slots.length - 3 + leg / this.each(lane);
  }
  /** les touristes du car partent en voyage */
  private way(w: Walker): Way { return w.lane === 'arrivals' ? 'arrivals' : 'departures'; }
  private openShop(lane: 'departures' | 'arrivals'): ShopId | null {
    const open = this.plan.visits[lane].filter((s) => (this.input?.levels[s] ?? 0) > 0 && !this.walkers.some((w) => w.shop === s));
    return open[Math.floor(this.random() * open.length)] ?? null;
  }
  private add(lane: Lane, at: Pt, stops: Stop[]): void {
    const shop = stops.find((s) => s.k === 'shop');
    this.walkers.push({ look: Math.floor(this.random() * WALKERS), x: at[0], y: at[1], path: [], stops, lane, shop: shop?.k === 'shop' ? shop.id : null, wait: 0, dist: this.random() * 9, dx: 0, dy: 0, track: 0, spot: null, aboard: false });
  }

  private serve(q: Queue, dt: number): void {
    const head = q.line[0], { service, slots } = q;
    if (!head) { q.timer = 0; return; }
    if (Math.hypot(head.x - slots[0]![0], head.y - slots[0]![1]) > 1) return;
    const { flow } = this.input!, way = this.way(head), load = flow.load[service] ?? 0;
    q.timer += dt;
    if (q.timer < this.interval(flow[way]) * (load >= .999 ? SLOW : .3 + .4 * load)) return;
    // la file suivante est pleine : il patiente ici plutôt que de se tenir sur quelqu'un
    const next = head.stops.find((s) => s.k === 'queue');
    if (next?.k === 'queue' && this.full(way, next.service)) return;
    q.timer = 0;
    q.line.shift();
    head.path = this.around(head, q.after);
    // chacun avance d'une place en suivant la file, sans couper au plus court
    this.close(q);
  }
  /** Chacun va à son rang. Quand la file déborde, tout le monde se serre le long du même chemin plutôt que de se tenir à plusieurs au bout. */
  private close({ line, slots }: Queue): void {
    const last = slots.length - 1, step = line.length > slots.length ? last / (line.length - 1) : 1;
    line.forEach((w, i) => {
      const at = Math.min(i * step, last), k = Math.min(Math.floor(at), Math.max(0, last - 1)), [a, b] = [slots[k]!, slots[Math.min(k + 1, last)]!];
      w.path.push([a[0] + (b[0] - a[0]) * (at - k), a[1] + (b[1] - a[1]) * (at - k)]);
    });
  }

  /* ---------- le train entre les terminaux ---------- */

  /** les voyageurs qui attendent une rame ou en descendent tiennent chacun leur place */
  private place(spots: Pt[], w: Walker): Pt {
    const free = spots.find((p) => !this.walkers.some((o) => o !== w && !o.aboard && o.track === w.track && o.spot === p));
    return free ?? spots[Math.floor(this.random() * spots.length)]!;
  }
  /** la voie dont la rame ouvrira ses portes la première, avec le temps d'y aller */
  private nextTrack(m: MetroPlan): number {
    const wait = m.tracks.map((_, i) => { const { quay, left, next } = metroAt(m, i, this.t); return quay === 'from' && left > 4 ? 0 : next; });
    return wait.indexOf(Math.min(...wait));
  }
  /** où l'on franchit la porte de la rame : la plus proche de sa place */
  private carDoor(m: MetroPlan, i: number, spot: Pt, quay: 'from' | 'to'): Pt {
    const { axis } = m.tracks[i]!, n = this.cars(m), mid = metroStop(m, quay, n), along = m.along === 'x' ? 0 : 1, a = spot[along], b = spot[1 - along]!, across = axis + Math.sign(b - axis) * 5;
    let door = 1e9;
    for (let c = 0; c < n; c++) for (const s of [-1, 1]) { const at = mid + (c - (n - 1) / 2) * CAR_LENGTH + s * CAR_DOOR; if (Math.abs(at - a) < Math.abs(door - a)) door = at; }
    return along ? [across, door] : [door, across];
  }
  private cars(m: MetroPlan): number { return Math.max(1, m.cars[visualStage(this.input?.levels[m.needs] ?? 0)] ?? 1); }
  /** à bord : il descend à son tour, une fois la rame à l'autre quai */
  private travel(w: Walker): void {
    const m = this.plan.metro!, { quay, left } = metroAt(m, w.track, this.t);
    if (quay !== 'to' || (this.doors[w.track]! > 0 && left > .5)) return;
    this.doors[w.track] = .3;
    w.spot = this.place(m.tracks[w.track]!.land, w);
    w.aboard = false;
    [w.x, w.y] = this.carDoor(m, w.track, w.spot, 'to');
    w.path = [w.spot];
    const next = w.stops.find((s) => s.k === 'queue');
    w.stops.unshift(...(next?.k === 'queue' ? [{ k: 'pass', service: next.service } as const] : []), { k: 'go', to: m.out });
  }
  /** reste-t-il une place dans la file, en comptant ceux qui s'y rendent ? */
  private roomIn(way: Way, service: ServiceId): boolean {
    const q = this.queue(way, service);
    return q.line.length + this.walkers.filter((o) => { const next = o.stops.find((s) => s.k !== 'go'); return !o.aboard && next?.k === 'queue' && next.service === service && this.queue(this.way(o), service) === q && !this.queues.some((k) => k.line.includes(o)); }).length < q.slots.length;
  }

  /** Terminal en angle : d'une aile à l'autre, on suit le couloir par ses coudes au lieu de couper à travers le hall. */
  private around(w: { x: number; y: number }, path: Pt[]): Pt[] {
    const { bend } = this.plan, out: Pt[] = [];
    if (!bend) return [...path];
    const side = ([x, y]: Pt) => (!bend.air(x, y) ? 'town' : y < 50 && x > bend.north[0] ? 'north' : x < 50 && y > bend.west[1] ? 'west' : 'middle');
    let at: Pt = [w.x, w.y];
    for (const p of path) {
      const a = side(at), b = side(p);
      if (a !== b && a !== 'town' && b !== 'town') { if (a !== 'middle') out.push(bend[a]); if (b !== 'middle') out.push(bend[b]); }
      out.push(p);
      at = p;
    }
    return out;
  }

  /** faux quand le personnage quitte la carte */
  private walk(w: Walker, dt: number): boolean {
    if (w.aboard) { this.travel(w); return true; }
    if (w.wait > 0) {
      w.wait -= dt;
      if (w.wait <= 0 && w.shop) { const [x, y] = this.plan.shops[w.shop]!; this.pop(w.shop, x, y - 4, 20); w.shop = null; }
      return true;
    }
    let left = WALK * (this.input!.rush ? HURRY : 1) * dt;
    while (left > 0) {
      const to = w.path[0];
      if (!to) {
        w.dx = w.dy = 0;
        if (this.queues.some((q) => q.line.includes(w))) return true;
        const next = w.stops.shift();
        if (!next) return false;
        if (next.k === 'go') w.path = this.around(w, next.to);
        else if (next.k === 'shop') {
          const at = this.plan.shops[next.id]!, { aisle, via } = this.plan, way: Pt[] = via?.[next.id] ?? (aisle === undefined ? [] : [[at[0], aisle]]);
          w.path = this.around(w, [...way, at]);
          if (this.plan.stays?.includes(next.id)) w.stops = [{ k: 'browse' }];
          else w.stops.unshift({ k: 'browse' }, { k: 'go', to: [...way].reverse() });
        } else if (next.k === 'ride') {
          const m = this.plan.metro!;
          if (!w.spot) { w.track = this.nextTrack(m); w.spot = this.place(m.tracks[w.track]!.wait, w); w.path = [w.spot]; w.stops.unshift(next); continue; }
          const { quay, left } = metroAt(m, w.track, this.t);
          if (quay !== 'from' || left < 1.4 || left > m.stay - .7) { w.stops.unshift(next); return true; }
          w.path = [this.carDoor(m, w.track, w.spot, 'from')];
          w.stops.unshift({ k: 'board' });
        } else if (next.k === 'board') { w.spot = null; w.aboard = true; return true; }
        else if (next.k === 'pass') {
          if (!this.roomIn(this.way(w), next.service)) { w.stops.unshift(next); return true; }
          w.spot = null;
          continue;
        } else if (next.k === 'browse') { w.wait = 2.2; return true; }
        else if (next.k === 'line') {
          const rank = this.walkers.filter((o) => o.lane === 'coach').indexOf(w), slot = this.plan.coach.line[rank]!;
          // chacun avance quand la tête de file entre
          if (Math.hypot(w.x - slot[0], w.y - slot[1]) > .1) { w.stops.unshift(next); w.path = [slot]; continue; }
          if (!this.invited || rank > 0 || this.pace > 0 || !this.room('departures')) { w.stops.unshift(next); return true; }
          this.pace = .5;
          w.lane = 'departures';
          w.stops = [{ k: 'go', to: this.plan.coach.into }, ...this.journey(this.chain('departures').filter((s) => s !== 'parking'))];
          const shop = w.stops.find((s) => s.k === 'shop');
          w.shop = shop?.k === 'shop' ? shop.id : null;
          continue;
        } else {
          const q = this.queue(this.way(w), next.service), { line, slots, before } = q;
          // on prend rang en arrivant, pas de loin : personne n'attend derrière quelqu'un qui marche encore
          if (!next.near && before.length) { w.stops.unshift({ ...next, near: true }); w.path = this.around(w, before); continue; }
          line.push(w);
          if (line.length > slots.length) this.close(q); else w.path = [slots[line.length - 1]!];
        }
        if (!w.path.length) { if (next.k === 'go') continue; return true; }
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
    if (!owned || input!.reducedMotion) { s.t = Math.max(s.t, parked(s.plan) + 1); if (owned) s.t = Math.min(s.t, leave(s.plan) - 1); return; }
    const before = s.t, D = leave(s.plan), { ask, runs } = departure(s.plan), here = parked(s.plan);
    // atterrir et repartir demandent la piste : sinon il attend, hors de la carte, à sa place ou au point d'arrêt
    if (before === 0 || (before < ask && before + dt >= ask)) {
      if (dt <= 0 || !this.clear()) return;
      this.busy = before === 0 ? 6.5 : runs - ask + 1.6;
    }
    s.t += dt;
    if (s.t >= s.plan.loop) { s.t = 0; s.boarded = 0; return; }
    if (before < here && s.t >= here) this.pop(s.plan.plane, s.plan.x, s.plan.y, 26);
    // six passagers descendent, puis six montent
    const n = Math.floor((s.t - here - .8) / .9);
    if (n > s.boarded && s.boarded < 14 && s.t < D - 3 && !s.plan.bridge) {
      s.boarded++;
      if (this.walkers.length >= this.most() || s.boarded === 7 || s.boarded === 8) return;
      const x = this.gateX(s.boarded < 7 ? 'in' : 'out'), side: Pt = [s.plan.x + 7, s.plan.y + 7], { tarmac } = this.plan;
      const door: Pt[] = [...(s.plan.walk ? [s.plan.walk] : []), ...(tarmac === undefined ? [[x, -9], [x, -3]] as Pt[] : [[side[0], tarmac], [x, tarmac], [x, -3]] as Pt[])];
      if (s.boarded < 7) this.add('apron', side, [{ k: 'go', to: door }]);
      else this.add('apron', door.at(-1)!, [{ k: 'go', to: [...door.slice(0, -1).reverse(), side] }]);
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
    this.drawEvent(out);
    this.traffic(out);
    this.drawMetro(out);
    for (const w of this.walkers) {
      if (w.aboard) continue;
      const z = level(plan, w.x, w.y);
      const sx = w.dx - w.dy, sy = w.dx + w.dy, moving = w.dx !== 0 || w.dy !== 0, waiting = !moving && w.lane !== 'apron';
      const frame = moving ? STEP[Math.floor(w.dist / 2.2) & 3]! : 0;
      out.shadow('foot.sh', w.x, w.y, z, z);
      out.sprite(WALKING[w.look * 12 + (sy < -.01 || waiting ? 6 : 0) + (sx < -.01 ? 3 : 0) + frame]!, w.x, w.y, z, ON_FLOOR);
    }
    for (const s of plan.staff) {
      const st = stage(s.needs), z = level(plan, ...s.at);
      if (st < (s.from ?? 1) || st > (s.to ?? 5)) continue;
      out.shadow('foot.sh', ...s.at, z, z);
      out.sprite(`s${s.look}.000`, ...s.at, z, { bias: .6 });
    }
    const seated = Math.min(plan.seatCount[stage('gate')] ?? 0, Math.ceil((input.flow.load.gate ?? 0) * plan.seats.length));
    plan.seats.slice(0, seated).forEach(([x, y], i) => out.sprite(`p${(i * 5 + 3) % WALKERS}.sit`, x, y, FLOOR + 2.4, { bias: 1.5 }));
    const jammed = this.event?.kind === 'bag' ? this.stuck().bag : -1;
    if (plan.belt && stage(plan.belt.needs) > 0) for (let i = 0; i < 6; i++) if (i !== jammed) out.sprite(`bag${i}`, ...this.beltBag(i), 5, { bias: .4 });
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
      const { n, far: reach, lasts } = SPARKS[b.size], k = b.age / lasts, far = reach * (1 - (1 - k) ** 3), [x, y, z] = b.at;
      for (let i = 0; i < n; i++) {
        const a = b.turn + i * 6.283 / n, r = far * (i & 1 ? 1 : .62), dx = Math.cos(a) * r, dy = Math.sin(a) * r * .8 + 9 * k * k;
        out.sprite(`spark${Math.min(2, Math.floor(k * 3) + (i & 1 && !b.size ? 1 : 0))}`, x + dx / 2, y - dx / 2, z - 8 - dy, { bias: 120 });
      }
    }
  }

  /** l'objet de la petite action, et la bulle qui invite à le toucher */
  private drawEvent(out: Sink): void {
    const { event, t } = this, still = this.input!.reducedMotion, vip = this.vipPose();
    if (vip) {
      const name = `vip.0.${Math.max(0, Math.min(3, Math.round(vip.pitch * 16)))}.0`;
      out.shadow(`${name}.sh`, vip.x + vip.z * .529, vip.y - vip.z * .23, 0, 0);
      out.sprite(name, vip.x, vip.y, vip.z, { plane: true });
      // des reflets courent sur la carlingue
      if (!still) for (let i = 0; i < 2; i++) { const k = mod(t * .9 + i * .5, 1), a = Math.floor(t * .9 + i * .5) * 2.4 + i * 2; out.sprite(`spark${k < .25 || k > .75 ? 2 : k < .4 || k > .6 ? 1 : 0}`, vip.x + Math.cos(a) * 14, vip.y + Math.sin(a * 1.7) * 9, vip.z + 10, { bias: 60 }); }
    }
    if (!event || !this.hotspots().length) return;
    if (event.kind === 'bag') {
      const { at: [x, y, z] } = this.stuck(), shake = still ? 0 : Math.round(Math.sin(t * 22)) * (mod(t, 1.6) < .5 ? .7 : 0);
      out.sprite(`stuck${still || mod(t, .8) < .45 ? 1 : 0}`, x + shake, y - shake, z, { bias: 1.4 });
    }
    const [x, y, z] = this.tip(event.kind);
    out.sprite(`bubble-${event.kind}`, x, y, z + (still ? 0 : Math.round(Math.sin(t * 4) * 1.6)), { bias: 130 });
  }

  /** bulle au-dessus du goulot, quand il y en a un vrai */
  private marker(out: Sink): void {
    const id = this.input!.alert, at = id && this.spot(id);
    if (at) out.sprite('alert', at[0], at[1], at[2] + (this.input!.reducedMotion ? 0 : Math.round(Math.sin(this.t * 4) * 1.4)), { bias: 110 });
  }

  private drawPlane(out: Sink, s: (typeof this.stands)[number], stage: number): void {
    const { bridge, cabs = bridge ? [{ at: [bridge[0]![0], s.plan.y + 20] as Pt, along: 'x' as const }] : [] } = s.plan, D = leave(s.plan);
    // les embouts des passerelles s'avancent vers les portes de l'avion garé
    const away = 5.4 * (1 - (s.owned ? ease((s.t - parked(s.plan)) / 1.6) * (1 - ease((s.t - D + 1.8) / 1.6)) : 0));
    for (const { at: [x, y], along } of cabs) { const [dx, dy] = CAB_AWAY[along]; out.sprite(CAB_NAME[along], x + away * dx, y + away * dy, 0, { bias: .3 }); }
    const p = s.owned && s.t > 0 && flight(s.t, s.plan, this.plan.runway);
    if (!p) return;
    const yaw = Math.round(p.yaw / (Math.PI / 24)), pitch = yaw ? 0 : Math.max(0, Math.min(3, Math.round(p.pitch * 16))), name = `${s.plan.plane}.${yaw}.${pitch}`;
    // en vol, l'ombre s'écarte de l'avion, du côté opposé au soleil
    out.shadow(`${name}.0.sh`, p.x + p.z * .529, p.y - p.z * .23, 0, 0);
    out.sprite(`${name}.${p.spin && PROPELLERS.has(s.plan.plane) ? Math.floor(this.t * 24) & 1 : 0}`, p.x, p.y, p.z, { livery: stage - 1 + LIVERY_OF[s.plan.plane], plane: true });
  }

  /** une rame par voie, sur son viaduc */
  private drawMetro(out: Sink): void {
    const { metro: m } = this.plan, st = m ? visualStage(this.input!.levels[m.needs] ?? 0) : 0;
    if (!m || !st) return;
    const n = this.cars(m), look = st > 3 ? 1 : 0;
    m.tracks.forEach(({ axis }, i) => {
      const { s } = metroAt(m, i, this.t, n);
      for (let c = 0; c < n; c++) {
        const at = s + (c - (n - 1) / 2) * CAR_LENGTH, name = `metro${look}${n === 1 ? 3 : c === 0 ? 0 : c === n - 1 ? 2 : 1}.${m.along}`, [x, y] = m.along === 'x' ? [at, axis] : [axis, at];
        out.shadow(`${name}.sh`, x, y, m.z, m.z);
        out.sprite(name, x, y, m.z, { bias: .4 });
      }
    });
  }

  private traffic(out: Sink): void {
    const { plan, t } = this, still = this.input!.reducedMotion, long = visualStage(this.input!.levels.parking ?? 0) > 2;
    const car = (name: string, x: number, y: number) => { out.shadow(`${name}.sh`, x, y, 0, 0); out.sprite(name, x, y, 0); };
    for (const r of this.road) for (const c of r.cars) car(c.name === 'shuttle' ? `shuttle${long ? 1 : 0}.0` : c.name, c.s * r.dir, r.y);
    if (plan.train && (this.input!.levels[plan.train.needs] ?? 0) > 0) for (let i = 0; i < 3; i++) {
      const d = (still ? 40 : t * 17) + 400 - i * 14, [x, y] = along(plan.train.path, d), [nx, ny] = along(plan.train.path, d + .5);
      const dir = Math.abs(nx - x) > Math.abs(ny - y) ? (nx > x ? 0 : 2) : ny > y ? 1 : 3;
      car(`train${i}.${dir}`, x, y);
    }
  }
}
/** hauteur du sol : le plancher du terminal est un peu plus haut que la rue, un quai plus haut encore */
export function level({ terminal: { x0, x1, y1 }, wing, floor }: AirportPlan, x: number, y: number): number {
  if (floor) { const on = floor(x, y); return typeof on === 'number' ? on : on ? FLOOR : 0; }
  return y > 0 && x > x0 && ((x < x1 && y < y1) || (wing && x < wing.x1 && y < wing.y1)) ? FLOOR : 0;
}

/* ---------- le train ---------- */
/** longueur d'une voiture, attelage compris */
export const CAR_LENGTH = 25;
/** ses deux portes, de part et d'autre du milieu (voir art/metro.ts) */
export const CAR_DOOR = 5.2;
/** milieu d'une rame à quai, le long de la voie */
const metroStop = ({ from, to }: MetroPlan, quay: 'from' | 'to', cars: number): number => quay === 'from' ? from + Math.sign(to - from) * cars * CAR_LENGTH / 2 : to - Math.sign(to - from) * cars * CAR_LENGTH / 2;
/** La rame de la voie `i` à l'instant t : son milieu le long de la voie, à quel quai elle se trouve, combien de secondes il lui reste là où elle est (ou en route), et dans combien elle reviendra au départ. Les rames se partagent le temps : elles se croisent au milieu. */
export function metroAt(m: MetroPlan, i: number, t: number, cars = 1): { s: number; quay: 'from' | 'to' | null; left: number; next: number } {
  const half = m.ride + m.stay, period = half * 2, at = mod(t + i * period / m.tracks.length, period), leg = at % half, there = at >= half;
  const a = metroStop(m, there ? 'to' : 'from', cars), b = metroStop(m, there ? 'from' : 'to', cars), stopped = leg < m.stay;
  return { s: stopped ? a : a + (b - a) * ease((leg - m.stay) / m.ride), quay: stopped ? (there ? 'to' : 'from') : null, left: stopped ? m.stay - leg : half - leg, next: period - at };
}

/* ---------- la rue ---------- */
/** `s` : position dans le sens de la marche. `stop` : où il s'arrête, pendant `wait` secondes. */
interface Vehicle { name: string; half: number; s: number; v: number; speed: number; stop: number | null; wait: number }
interface Road { y: number; dir: 1 | -1; from: number; to: number; cars: Vehicle[]; coach: boolean; bus?: number }

function roads({ lanes: [near, far], bus, map }: AirportPlan): Road[] {
  const road = (y: number, dir: 1 | -1, names: string[], coach: boolean, stop?: number): Road => {
    // la voie traverse toute la carte, avec une marge pour entrer et sortir hors de vue
    const a = y - map.ox - 45, b = y - map.ox + map.w + 45, [from, to] = dir > 0 ? [a, b] : [-b, -a];
    const cars = names.map((name, i): Vehicle => ({ name, half: 9, s: from + (to - from) * (i + .35) / names.length, v: 0, speed: 34, stop: null, wait: 0 }));
    if (stop !== undefined) cars.push({ name: bus!.shuttle ? 'shuttle' : 'bus.0', half: 18, s: stop, v: 0, speed: 62, stop, wait: 4 });
    const r = { y, dir, from, to, cars, coach, bus: stop };
    if (stop !== undefined) makeRoom(r, cars.at(-1)!);
    return r;
  };
  const own = bus?.lane !== undefined, wide = map.w > 700;
  return [
    road(far, -1, wide ? ['car0.1', 'car1.1', 'car2.1', 'car3.1'] : ['car0.1', 'car1.1', 'car2.1'], false),
    road(near, 1, wide ? ['car3.0', 'car0.0', 'car1.0'] : ['car3.0'], !own, own ? undefined : bus?.stop),
    ...(own ? [road(bus!.lane!, 1, [], true, bus!.stop)] : []),
  ];
}
const GAP = 7;
/** pose un véhicule à sa place : ceux qui s'y trouvaient passent derrière */
function makeRoom(r: Road, car: Vehicle): void {
  let limit = car.s - car.half - GAP;
  for (const c of r.cars.filter((o) => o !== car && o.s - o.half < car.s + car.half + GAP).sort((a, b) => b.s - a.s)) { c.s = Math.min(c.s, limit - c.half); limit = c.s - c.half - GAP; }
}
/** Chacun suit celui de devant sans jamais le toucher ; un bus ou un car freine jusqu'à son arrêt. */
function drive(r: Road, dt: number, random: () => number): void {
  if (dt <= 0) return;
  const order = r.cars.sort((a, b) => b.s - a.s), rush = order.find((c) => c.name === 'coach.0' && c.wait > 0);
  order.forEach((c, i) => {
    const ahead = order[i - 1], free = (d: number) => Math.sqrt(Math.max(0, d) * 90);
    // on ne fait pas attendre un car de touristes derrière une voiture qui flâne
    let v = rush && c.s > rush.s ? Math.max(c.speed, 95) : c.speed;
    if (ahead) v = Math.min(v, free(ahead.s - ahead.half - c.s - c.half - GAP));
    if (c.stop !== null) {
      v = Math.min(v, free(c.stop - c.s));
      if (c.stop - c.s < .4) { v = 0; if ((c.wait -= dt) <= 0) c.stop = null; }
    }
    c.v = Math.min(v, c.v + 40 * dt);
    c.s += c.v * dt;
    if (c.stop !== null) c.s = Math.min(c.s, c.stop);
  });
  const out = r.cars.filter((c) => c.s - c.half > r.to);
  for (const c of out) {
    if (c.name === 'coach.0') { r.cars = r.cars.filter((o) => o !== c); continue; }
    c.s = Math.min(r.from - c.half, ...r.cars.filter((o) => o !== c).map((o) => o.s - o.half - c.half - 30)) - random() * 90;
    if (c.half > 9) { c.stop = r.bus ?? null; c.wait = 6; c.s -= 200; }
  }
}

/** bouts mobiles des passerelles : image, et sens où ils reculent quand l'avion n'est pas là */
const CAB_NAME = { x: 'cab', y: 'caby', u: 'cabu', v: 'cabv' } as const, CAB_AWAY = { x: [1, 0], y: [0, 1], u: [-Math.SQRT1_2, Math.SQRT1_2], v: [Math.SQRT1_2, -Math.SQRT1_2] } as const;
const LIVERY_OF = { tourism: 0, turboprop: 5, jet: 10, widebody: 15, superjumbo: 20, supersonic: 25 } as const, PROPELLERS = new Set(['tourism', 'turboprop']);
/** instant où l'avion est garé */
export const parked = (s: StandPlan): number => 9 + (s.taxi ?? 0);
/** Départ : `ask`, l'instant où il lui faut la piste (à sa place, ou au point d'arrêt d'une longue voie) ; `runs`, celui où il s'élance. */
function departure(s: StandPlan): { ask: number; pushed: number; runs: number } {
  const D = leave(s), wait = s.hold ? 1 + (s.taxi ?? 0) * .6 : 0, pushed = D + wait + 2.4 + (s.taxi ?? 0) * (s.hold ? .3 : .6);
  return { ask: D + wait, pushed, runs: pushed + 2 };
}
/** instant où il quitte sa place */
const leave = (s: StandPlan): number => s.loop - 11 - (s.taxi ? 3.4 + s.taxi : 0);
const ease = (k: number) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));
const mod = (a: number, b: number) => ((a % b) + b) % b;

interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; spin: boolean }
/** cycle d'un avion : approche, roulage, stationnement, repoussage, décollage */
export function flight(t: number, s: StandPlan, runway: number): Pose | null {
  const yaw = s.yaw ?? Math.PI / 2, rad = s.yaw ? 30 : 16, D = leave(s), { ask, pushed, runs } = departure(s), pose = { z: 0, pitch: 0, spin: true };
  // la voie part de la piste en virage, puis file tout droit vers la place
  const from = runway + rad * (1 - Math.cos(yaw)), long = (s.y - from) / Math.sin(yaw), turn = s.x - rad * Math.sin(yaw) - long * Math.cos(yaw), far = s.yaw ? 760 : 560;
  if (t < 5) { const q = t / 5; return { ...pose, x: turn - 460 * (1 - q) ** 1.35, y: runway, z: Math.max(0, 118 * (1 - q * 1.45)), yaw: 0, pitch: q < .69 ? .12 : .12 * Math.max(0, 1 - (q - .69) * 8) }; }
  const arc = (a: number): Pose => ({ ...pose, x: turn + rad * Math.sin(a), y: runway + rad * (1 - Math.cos(a)), yaw: a });
  const lane = (q: number): Pose => ({ ...pose, x: s.x - (1 - q) * long * Math.cos(yaw), y: q === 1 ? s.y : from + (s.y - from) * q, yaw });
  if (t < 6.8) return arc(ease((t - 5) / 1.8) * yaw);
  if (t < parked(s)) return lane(ease((t - 6.8) / (parked(s) - 6.8)));
  if (t < D) return { ...lane(1), spin: false };
  const stop = s.hold ?? 1;
  if (t < ask) return lane(1 - (1 - stop) * ease((t - D) / (ask - D - .4)));
  if (t < pushed) return lane(stop * (1 - ease((t - ask) / (pushed - ask))));
  if (t < runs) return arc(yaw * (1 - ease((t - pushed) / 2)));
  const q = (t - runs) / (s.yaw ? 5.8 : 5);
  if (q > 1) return null;
  const run = q * q * far, lift = s.yaw ? 150 : 110;
  return { ...pose, x: turn + run, y: runway, z: Math.max(0, run - lift) * .4, yaw: 0, pitch: run > lift - 20 ? .2 : 0 };
}

/** L'avion VIP se pose, s'arrête sur la piste devant l'aérogare, et redécolle quand `gone` avance. */
const VIP_LANDS = 5.5;
export function vipFlight(t: number, gone: number, stop: number, runway: number): Pose | null {
  const pose = { y: runway, yaw: 0, spin: false };
  if (gone <= 0) { const q = t / VIP_LANDS; return { ...pose, x: stop - 470 * (1 - q) ** 1.6, z: Math.max(0, 118 * (1 - q * 1.6)), pitch: q < .62 ? .12 : .12 * Math.max(0, 1 - (q - .62) * 8) }; }
  const run = (gone / 5) ** 2 * 600;
  return { ...pose, x: stop + run, z: Math.max(0, run - 100) * .42, pitch: run > 82 ? .2 : 0 };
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

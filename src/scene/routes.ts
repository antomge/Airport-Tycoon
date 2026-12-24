import type { AirportId, ElementId, PlaneId, ServiceId, ShopId } from '../sim/types.ts';
import { hub } from './plans/hub.ts';
import { international } from './plans/international.ts';
import { line } from './plans/line.ts';
import { megahub } from './plans/megahub.ts';

/** Plan de chaque aéroport, partagé entre la fabrication des décors et les personnages. Unités : 1 = un pixel dessiné. */
export type Pt = [x: number, y: number];

export interface StandPlan {
  plane: PlaneId; x: number; y: number; loop: number;
  /** passerelle : de la porte dans le mur jusqu'au couloir. On embarque par là, sans marcher sur la piste. */
  bridge?: Pt[];
  /** détour à pied entre l'avion et la porte */
  walk?: Pt;
  /** direction du nez une fois garé, en radians : π/2 (vers +y) par défaut. L'avion quitte la piste dans cette direction, tout droit. */
  yaw?: number;
  /** secondes de roulage entre la piste et la place, quand elle est loin */
  taxi?: number;
  /** longue voie : part du chemin où il s'arrête en repartant, le temps que la piste se libère */
  hold?: number;
  /** bouts mobiles des passerelles, quand il y en a plusieurs : le point fixe, et l'axe où ils s'avancent. 'u' : de gauche à droite à l'écran, 'v' : de droite à gauche. */
  cabs?: { at: Pt; along: 'x' | 'y' | 'u' | 'v' }[];
}
/**
 * Navette automatique entre deux quais, sur des voies droites et parallèles, une rame par voie. Ceux que le service `needs` a servis
 * suivent `after[needs]` jusqu'au quai, y attendent la prochaine rame, montent, descendent à l'autre bout et repartent par `out`.
 */
export interface MetroPlan {
  needs: ServiceId;
  /** sens des voies */
  along: 'x' | 'y';
  /** hauteur du quai et du tablier */
  z: number;
  /** par voie : son axe (l'autre coordonnée), les places où l'on attend au départ, et celles où l'on patiente en descendant */
  tracks: { axis: number; wait: Pt[]; land: Pt[] }[];
  /** où s'arrête la tête de la rame, au quai de départ puis au quai d'arrivée */
  from: number;
  to: number;
  /** secondes de trajet, et d'arrêt à chaque quai */
  ride: number;
  stay: number;
  /** voitures par rame à chaque stade, de 0 à 5 */
  cars: number[];
  /** du quai d'arrivée vers le service suivant */
  out: Pt[];
}
export interface AirportPlan {
  /** taille de la carte, et pixel où se trouve le point (0, 0, 0) */
  map: { w: number; h: number; ox: number; oy: number };
  /** axe de la piste (elle suit x) */
  runway: number;
  terminal: { x0: number; x1: number; y1: number; wall: number };
  /** aile du terminal, moins profonde, de terminal.x1 à x1 */
  wing?: { x1: number; y1: number };
  door: [number, number];
  gateDoor: [number, number];
  /** où l'on franchit la porte d'embarquement, en arrivant et en partant (au milieu par défaut) */
  gateIn?: number;
  gateOut?: number;
  stands: StandPlan[];
  /** allée que longent les passagers à pied vers leur avion (son y), pour contourner le matériel */
  tarmac?: number;
  /** file devant chaque service : le premier point est servi */
  queues: Partial<Record<ServiceId, Pt[]>>;
  /** où les bagages s'empilent quand le tri limite le circuit */
  pile?: Pt[];
  shops: Partial<Record<ShopId, Pt>>;
  /** boutiques visitées selon le sens de passage */
  visits: { departures: ShopId[]; arrivals: ShopId[] };
  /** couloir qui dessert les boutiques (son y) : on y revient entre deux étapes. Les arrivées font alors leurs achats avant les bagages. */
  aisle?: number;
  /** sans couloir : par où l'on va à une boutique, et par où l'on en revient */
  via?: Partial<Record<ShopId, Pt[]>>;
  /** un service traversé dans les deux sens : la file de ceux qui arrivent, son approche et sa sortie */
  back?: Partial<Record<ServiceId, { line: Pt[]; before: Pt[]; after: Pt[] }>>;
  /** terminal en angle : les deux coudes du couloir, et ce qui est du côté des avions. On ne coupe jamais au plus court entre les deux ailes. */
  bend?: { north: Pt; west: Pt; air(x: number, y: number): boolean };
  /** chemin de la porte de la piste au couloir, pour les avions sans passerelle (tout droit par défaut) */
  foot?: Pt[];
  /** ce qui est sur le plancher du terminal, quand il n'est pas rectangulaire ; un nombre donne la hauteur d'un quai ou d'une rampe */
  floor?(x: number, y: number): boolean | number;
  /** points de passage juste avant une file */
  before?: Partial<Record<ServiceId, Pt[]>>;
  /** points de passage juste après un service ('land' : à la descente d'avion) */
  after: Partial<Record<ServiceId | 'land', Pt[]>>;
  /** de la porte d'embarquement au couloir, pour rejoindre une passerelle */
  toBridge?: Pt[];
  /** places assises, et combien existent à chaque stade des portes */
  seats: Pt[];
  seatCount: number[];
  /** personnes à l'écran, au plus */
  people?: number;
  /** passagers par seconde dans chaque sens, au plus : moins quand les trajets sont longs, pour que départs et arrivées aient leur part */
  rate?: number;
  /** employés, présents entre deux stades de leur poste */
  staff: { at: Pt; needs: ServiceId | ShopId; look: number; from?: number; to?: number }[];
  street: { in: Pt[]; out: Pt[] };
  belt?: { path: Pt[]; needs: ServiceId };
  /** le train entre les terminaux */
  metro?: MetroPlan;
  /** une boutique se visite juste avant ce service, ou à la toute fin ('end') : par défaut, avant l'embarquement au départ, et d'abord à l'arrivée */
  when?: Partial<Record<ShopId, ServiceId | 'end'>>;
  /** boutiques dont on ne revient pas : l'hôtel garde ses clients */
  stays?: ShopId[];
  /** point qui représente un élément (repère de goulot, étincelles), quand ce n'est ni sa file ni sa vitrine */
  spots?: Partial<Record<ElementId, Pt>>;
  /** tournée des chariots à bagages */
  train?: { path: Pt[]; needs: ServiceId };
  /** axe des deux voies de la route */
  lanes: [number, number];
  /** arrêt de bus, sur sa propre voie s'il y en a une ; `shuttle` : navettes du parking à la place du bus */
  bus?: { stop: number; lane?: number; shuttle?: boolean };
  /** car de touristes : où il s'arrête, sa file sur le trottoir (la tête d'abord) et le chemin jusque dans le hall */
  coach: { stop: number; line: Pt[]; into: Pt[] };
  /** où l'avion VIP s'arrête sur la piste */
  vip: number;
  /** où une valise se coince, selon le stade de l'élément (x, y, z). Sur un tapis qui tourne : la valise la plus proche. */
  stuck: { needs: ServiceId; at: [x: number, y: number, z: number][] };
  center: Pt;
}

const FIRST_PLANS: Record<'aerodrome' | 'regional' | 'national', AirportPlan> = {
  aerodrome: {
    map: { w: 560, h: 560, ox: 280, oy: 250 },
    runway: -84,
    terminal: { x0: -38, x1: 54, y1: 46, wall: 20 },
    door: [14, 28], gateDoor: [22, 34],
    stands: [{ plane: 'tourism', x: 6, y: -34, loop: 34 }],
    queues: {
      checkin: [[0, 27], [0, 32.5], [0, 38], [5.5, 38], [11, 38], [11, 32.5]],
      baggage: [[-15, 22], [-15, 27.5], [-15, 33], [-15, 38.5], [-9.5, 38.5]],
      gate: [[28, 8], [28, 13.5], [28, 19], [28, 24.5], [33, 27], [38, 29]],
    },
    shops: { vending: [47, 14] },
    visits: { departures: ['vending'], arrivals: ['vending'] }, aisle: 24.5,
    before: { checkin: [[18, 41]], baggage: [[-8.5, 24.5]], gate: [[24.6, 24.5]] },
    after: { land: [[24.6, 3], [24.6, 24.5]], baggage: [[-8.5, 24.5]] },
    seats: [[38.6, 34.5], [44, 34.5], [49.4, 34.5]], seatCount: [0, 1, 2, 2, 3, 3],
    lanes: [65.5, 78.5],
    coach: { stop: -60, line: line(9, 59.3, -5.4, 0, 8), into: [[16, 57], [18, 42]] }, vip: -6,
    stuck: { needs: 'baggage', at: [[-27, 19.6, 4], [-25, 22, 3], [-27, 28, 6], [-22, 26.6, 5]] },
    staff: [{ at: [-1, 12.6], needs: 'checkin', look: 0, to: 3 }, { at: [-4, 12.6], needs: 'checkin', look: 0, from: 4 }, { at: [11, 12.6], needs: 'checkin', look: 4, from: 4 }, { at: [-18.4, 32.6], needs: 'baggage', look: 1 }, { at: [13, 7.4], needs: 'gate', look: 2 }],
    street: { in: [[84, 59.4], [24, 59.4], [21, 56], [21, 44]], out: [[14.5, 24.5], [17, 42], [21, 44], [21, 57], [-232, 57]] },
    center: [8, 0],
  },
  regional: {
    map: { w: 560, h: 560, ox: 280, oy: 250 },
    runway: -106,
    terminal: { x0: -52, x1: 76, y1: 62, wall: 25 },
    door: [16, 32], gateDoor: [8, 24], gateIn: 11, gateOut: 16,
    stands: [{ plane: 'turboprop', x: 0, y: -48, loop: 38, walk: [8, -24.6] }, { plane: 'tourism', x: 58, y: -38, loop: 38, walk: [65, -16] }],
    queues: {
      checkin: [[-2, 38], [-2, 43.5], [-2, 49], [3.5, 49], [9, 49], [9, 43.5], [9, 38]],
      security: [[28, 34], [28, 39.5], [28, 46], [33.5, 46.5], [39, 46.5], [36, 51.6], [30.5, 51.6]],
      gate: [[16, 8], [16, 13.5], [10.5, 13.5], [5, 13.5], [-.5, 13.5], [-6, 13.5]],
      carousel: line(-16.8, 26, 0, 5, 6),
    },
    pile: line(-17, -10, -3.6, 0, 9),
    shops: { vending: [36, 14.5], coffee: [61, 17.8], press: [58, 53] },
    visits: { departures: ['vending', 'coffee'], arrivals: ['press'] },
    via: { vending: [[33, 17]], press: [[33, 56]] },
    before: { checkin: [[13, 53], [9.4, 49.6]], gate: [[20, 17.5]], carousel: [[-16.6, 21.5]] },
    after: { land: [[11, 4], [10, 19], [-10, 19]], checkin: [[4, 45.5], [21, 45.5]], security: [[27, 27], [27, 18]], carousel: [[-16.4, 33], [-14.4, 38], [-12.5, 50], [-12, 57.6]] },
    seats: [[-9.4, 8.4], [-4, 8.4], [1.4, 8.4], [41, 8.4], [46.4, 8.4]], seatCount: [0, 2, 3, 5, 5, 5],
    train: { path: [[-65, -16], [-65, -70], [-100, -70], [-100, -16], [-65, -16]], needs: 'baggage' },
    lanes: [83, 99], bus: { stop: -10 },
    coach: { stop: -62, line: line(12, 75.5, -5.4, 0, 9), into: [[20, 73], [20, 58]] }, vip: -44,
    stuck: { needs: 'carousel', at: [[-33, 37, 5]] },
    staff: [{ at: [-4, 23], needs: 'checkin', look: 0, to: 3 }, { at: [-10, 23], needs: 'checkin', look: 0, from: 4 }, { at: [5, 23], needs: 'checkin', look: 4, from: 4 }, { at: [47, 20], needs: 'security', look: 3 }, { at: [26.5, 4.8], needs: 'gate', look: 2 }, { at: [-34, -4], needs: 'baggage', look: 1 }, { at: [61, 8], needs: 'coffee', look: 4 }, { at: [70, 43.4], needs: 'press', look: 0 }],
    street: { in: [[120, 72], [24, 72], [24, 60]], out: [[20, 57.6], [24, 60], [24, 73], [-216, 73]] },
    belt: { path: [[-42, 14], [-24, 14], [-24, 37], [-42, 37], [-42, 14]], needs: 'carousel' },
    center: [-2, 6],
  },
  // Du nord au sud : piste, avions, boutiques et salon d'embarquement, couloir (y = 33), enregistrement et sûreté, hall, parvis, boulevard.
  national: {
    map: { w: 820, h: 650, ox: 405, oy: 320 },
    runway: -176,
    terminal: { x0: -120, x1: 66, y1: 88, wall: 32 }, wing: { x1: 170, y1: 44 },
    door: [-4, 18], gateDoor: [-14, 6], gateIn: -9, gateOut: 1,
    stands: [
      { plane: 'jet', x: 40, y: -98, loop: 62, bridge: [[56, 1], [56, 33]] },
      { plane: 'turboprop', x: -38, y: -90, loop: 62 },
      { plane: 'jet', x: 118, y: -98, loop: 62, bridge: [[134, 1], [134, 33]] },
      { plane: 'tourism', x: -96, y: -80, loop: 62 },
    ], tarmac: -24,
    queues: {
      parking: line(30, 103, 5.5, 0, 8),
      checkin: [[-44, 53], [-44, 58.5], [-44, 64], [-44, 69.5], [-38.5, 69.5], [-33, 69.5], [-33, 64], [-33, 58.5]],
      security: [[57, 64], [57, 69.5], [57, 75], [51.5, 75], [46, 75], [40.5, 75], [35, 75]],
      gate: [[1, 8], [1, 13.5], [1, 19], [1, 24.5], [6.5, 24.5], [6.5, 19], [6.5, 13.5], [6.5, 8]],
      carousel: [[-72, 26], [-72, 31.5], [-72, 37], [-72, 42.5], [-72, 48], [-66.5, 48], [-66.5, 42.5]],
    },
    pile: line(-126, -3, -3.8, 0, 10),
    shops: { vending: [84, 15], coffee: [-27, 18], press: [-58, 18], cafe: [109, 27], souvenirs: [155, 25] },
    visits: { departures: ['vending', 'coffee', 'cafe', 'souvenirs'], arrivals: ['press'] }, aisle: 33,
    before: { checkin: [[2, 77.5], [-26, 77]], security: [[34, 79]], gate: [[4, 32]], carousel: [[-62, 33]] },
    after: { parking: [[22, 103], [11, 97], [11, 82]], checkin: [[-30, 55.2], [-22, 56], [-21, 73], [-8, 75]], security: [[57, 50], [57, 33]], land: [[-9, 4], [-9, 33]], carousel: [[-70, 29.5], [-61.5, 29.5], [-61.5, 76.5]] },
    toBridge: [[1, 3.5], [-5.8, 3.5], [-5.8, 33]],
    seats: [...line(20.6, 9, 5.4, 0, 5), ...line(20.6, 20, 5.4, 0, 5)], seatCount: [0, 3, 5, 8, 10, 10],
    train: { path: [[-123, -9], [-123, -139], [-194, -139], [-194, -9], [-123, -9]], needs: 'baggage' },
    lanes: [134.5, 155.5], bus: { stop: 44, lane: 122, shuttle: true },
    coach: { stop: -80, line: line(-6, 110, -5.4, 0, 10), into: [[7, 100], [8, 82]] }, vip: -40,
    stuck: { needs: 'carousel', at: [[-92, 30, 5]] },
    people: 60,
    staff: [
      { at: [-47, 42], needs: 'checkin', look: 0 }, { at: [-25, 42], needs: 'checkin', look: 4 }, { at: [48, 41], needs: 'security', look: 3 }, { at: [27, 41], needs: 'security', look: 3, from: 4 },
      { at: [13, 6], needs: 'gate', look: 2 }, { at: [-150, -15], needs: 'baggage', look: 1 }, { at: [-26, 8], needs: 'coffee', look: 4 }, { at: [-46, 8], needs: 'press', look: 0 },
      { at: [104, 10], needs: 'cafe', look: 4 }, { at: [150, 9], needs: 'souvenirs', look: 0 }, { at: [24, 98], needs: 'parking', look: 1 },
    ],
    street: { in: [[94, 97], [94, 109], [76, 104]], out: [[3, 76.5], [3, 98], [-138, 98]] },
    belt: { path: [[-108, 16], [-80, 16], [-80, 30], [-108, 30], [-108, 16]], needs: 'carousel' },
    center: [16, 16],
  },
};
export const PLANS: Record<AirportId, AirportPlan> = { ...FIRST_PLANS, international, hub, megahub };

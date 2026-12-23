import type { AirportId, PlaneId, ServiceId, ShopId } from '../sim/types.ts';

/** Plan de chaque aéroport, partagé entre la fabrication des décors et les personnages. Unités : 1 = un pixel dessiné. */
export type Pt = [x: number, y: number];

export interface StandPlan { plane: PlaneId; x: number; y: number; loop: number }
export interface AirportPlan {
  /** axe de la piste (elle suit x) */
  runway: number;
  terminal: { x0: number; x1: number; y1: number; wall: number };
  door: [number, number];
  gateDoor: [number, number];
  stands: StandPlan[];
  /** file devant chaque service : le premier point est servi */
  queues: Partial<Record<ServiceId, Pt[]>>;
  /** où les bagages s'empilent quand le tri limite le circuit */
  pile?: Pt[];
  shops: Partial<Record<ShopId, Pt>>;
  /** boutiques visitées selon le sens de passage */
  visits: { departures: ShopId[]; arrivals: ShopId[] };
  /** points de passage juste après un service ('land' : à la descente d'avion) */
  after: Partial<Record<ServiceId | 'land', Pt[]>>;
  /** places assises, et combien existent à chaque stade des portes */
  seats: Pt[];
  seatCount: number[];
  /** employés, présents entre deux stades de leur poste */
  staff: { at: Pt; needs: ServiceId | ShopId; look: number; from?: number; to?: number }[];
  street: { in: Pt[]; out: Pt[] };
  belt?: { path: Pt[]; needs: ServiceId };
  /** tournée des chariots à bagages */
  train?: { path: Pt[]; needs: ServiceId };
  /** axe des deux voies de la route, et arrêt de bus */
  lanes: [number, number];
  busStop?: number;
  center: Pt;
}

const line = (x: number, y: number, dx: number, dy: number, n: number): Pt[] => Array.from({ length: n }, (_, i): Pt => [x + dx * i, y + dy * i]);

const FIRST_PLANS: Record<'aerodrome' | 'regional', AirportPlan> = {
  aerodrome: {
    runway: -84,
    terminal: { x0: -38, x1: 54, y1: 46, wall: 20 },
    door: [14, 28], gateDoor: [22, 34],
    stands: [{ plane: 'tourism', x: 6, y: -34, loop: 34 }],
    queues: {
      checkin: [[0, 27], [0, 32.5], [0, 38], [5.5, 38], [11, 38], [11, 32.5]],
      baggage: [[-15, 22], [-15, 27.5], [-15, 33], [-10, 36], [-5, 36]],
      gate: [[28, 8], [28, 13.5], [28, 19], [28, 24.5], [33, 27], [38, 29]],
    },
    shops: { vending: [45, 14] },
    visits: { departures: ['vending'], arrivals: ['vending'] },
    after: { land: [[28, 3], [20, 26]] },
    seats: [[38.6, 34.5], [44, 34.5], [49.4, 34.5]], seatCount: [0, 1, 2, 2, 3, 3],
    lanes: [65.5, 78.5],
    staff: [{ at: [-1, 13], needs: 'checkin', look: 0, to: 3 }, { at: [-4, 13], needs: 'checkin', look: 0, from: 4 }, { at: [11, 13], needs: 'checkin', look: 4, from: 4 }, { at: [-31, 30], needs: 'baggage', look: 1 }, { at: [35, 7], needs: 'gate', look: 2 }],
    street: { in: [[80, 56], [21, 56], [21, 44]], out: [[21, 44], [21, 57], [-120, 57]] },
    center: [8, 0],
  },
  regional: {
    runway: -106,
    terminal: { x0: -52, x1: 76, y1: 62, wall: 25 },
    door: [16, 32], gateDoor: [8, 24],
    stands: [{ plane: 'turboprop', x: 0, y: -48, loop: 38 }, { plane: 'tourism', x: 58, y: -38, loop: 38 }],
    queues: {
      checkin: [[-2, 38], [-2, 43.5], [-2, 49], [3.5, 49], [9, 49], [9, 43.5], [9, 38]],
      security: [[28, 34], [28, 39.5], [33.5, 39.5], [39, 39.5], [39, 45], [33.5, 45], [28, 45]],
      gate: [[16, 8], [16, 13.5], [10.5, 13.5], [5, 13.5], [-.5, 13.5], [-6, 13.5]],
      carousel: [[-17, 26], [-17, 31.5], [-17, 37], [-17, 42.5], [-22, 46], [-27.5, 46]],
    },
    pile: line(-17, -10, -3.6, 0, 9),
    shops: { vending: [33, 14], coffee: [61, 17], press: [58, 53] },
    visits: { departures: ['vending', 'coffee'], arrivals: ['press'] },
    after: { land: [[16, 4], [-10, 19]], security: [[27, 27], [27, 18]], carousel: [[-14, 50]] },
    seats: [[-9.4, 8.4], [-4, 8.4], [1.4, 8.4], [41, 8.4], [46.4, 8.4]], seatCount: [0, 2, 3, 5, 5, 5],
    train: { path: [[-60, -16], [-60, -70], [-100, -70], [-100, -16], [-60, -16]], needs: 'baggage' },
    lanes: [83, 99], busStop: -10,
    staff: [{ at: [-4, 23], needs: 'checkin', look: 0, to: 3 }, { at: [-10, 23], needs: 'checkin', look: 0, from: 4 }, { at: [5, 23], needs: 'checkin', look: 4, from: 4 }, { at: [44, 27], needs: 'security', look: 3 }, { at: [26, 8], needs: 'gate', look: 2 }, { at: [-34, -4], needs: 'baggage', look: 1 }, { at: [61, 8], needs: 'coffee', look: 4 }, { at: [70, 44], needs: 'press', look: 0 }],
    street: { in: [[120, 72], [24, 72], [24, 60]], out: [[24, 60], [24, 73], [-160, 73]] },
    belt: { path: [[-42, 14], [-24, 14], [-24, 37], [-42, 37], [-42, 14]], needs: 'carousel' },
    center: [10, -2],
  },
};
/** Provisoire : le plan du national arrive avec sa carte. */
export const PLANS: Record<AirportId, AirportPlan> = { ...FIRST_PLANS, national: FIRST_PLANS.regional };

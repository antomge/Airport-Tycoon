/** Contrat entre les règles, la boucle, les menus et la scène. */
export type AirportId = 'aerodrome' | 'regional';
export type ServiceId = 'checkin' | 'security' | 'gate' | 'baggage' | 'carousel';
export type ShopId = 'vending' | 'coffee' | 'press';
export type PlaneId = 'tourism' | 'turboprop';
export type ElementId = ServiceId | ShopId | PlaneId;

interface BaseDef<F extends string, I extends ElementId> {
  family: F;
  id: I;
  /** 0 = à débloquer */
  startLevel: number;
  baseCost: number;
  growth: number;
}
export interface ServiceDef extends BaseDef<'service', ServiceId> {
  /** passagers par minute au niveau 1 */
  capacity: number;
}
export interface ShopDef extends BaseDef<'shop', ShopId> {
  /** part des passagers qui achètent, 0 à 1 */
  buyRate: number;
  /** dollars par achat au niveau 1 */
  basket: number;
}
export interface PlaneDef extends BaseDef<'plane', PlaneId> {
  seats: number;
  turnaroundSec: number;
  landingFee: number;
  stands: number;
}
export type ElementDef = ServiceDef | ShopDef | PlaneDef;

export interface AirportDef {
  id: AirportId;
  next: AirportId | null;
  startCash: number;
  /** part de l'argent en caisse ajoutée au budget du nouvel aéroport */
  saleShare: number;
  /** dollars par passager au départ */
  ticket: number;
  /** dollars par passager à l'arrivée */
  arrivalTax: number;
  /** services traversés, dans l'ordre */
  departures: ServiceId[];
  arrivals: ServiceId[];
  elements: ElementDef[];
  /** revenus à cumuler dans cet aéroport */
  goal: number;
  /** niveau minimal de chaque service pour déménager */
  goalServiceLevel: number;
}

export interface GameState {
  airport: AirportId;
  cash: number;
  levels: Partial<Record<ElementId, number>>;
  earnedHere: number;
  earnedTotal: number;
  pax: number;
  flights: number;
  playedSec: number;
  /** horodatage en millisecondes */
  lastSeen: number;
  tutorialStep: number;
}

export interface Flow {
  /** passagers par minute */
  departures: number;
  arrivals: number;
  /** vols par minute */
  flights: number;
  /** services et avions, en passagers par minute */
  capacity: Partial<Record<ElementId, number>>;
  /** 0 à 1 ; 1 = limite son circuit */
  load: Partial<Record<ElementId, number>>;
  /** l'étape la plus lente, même de peu ; pour ce qui mérite une alerte, voir `alertOf` */
  bottleneck: ServiceId | PlaneId | null;
  /** dollars par seconde */
  income: number;
  /** dollars par seconde rapportés par chaque boutique et avion */
  byElement: Partial<Record<ElementId, number>>;
}

export interface OfflineReport {
  awaySec: number;
  countedSec: number;
  cash: number;
  pax: number;
  flights: number;
  capped: boolean;
}

export type Qty = 1 | 10 | 'max';

/** Contrat entre les règles, la boucle, les menus et la scène. */
export type AirportId = 'aerodrome' | 'regional' | 'national' | 'international' | 'hub' | 'megahub';
export type ServiceId = 'parking' | 'checkin' | 'security' | 'customs' | 'gate' | 'baggage' | 'carousel' | 'train' | 'robots';
export type ShopId = 'vending' | 'coffee' | 'press' | 'cafe' | 'souvenirs' | 'dutyfree' | 'restaurant' | 'gourmet' | 'hotel' | 'mall' | 'panorama';
export type PlaneId = 'tourism' | 'turboprop' | 'jet' | 'widebody' | 'superjumbo' | 'supersonic';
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

/** Un responsable par famille : services, boutiques, piste. */
export type TeamId = 'services' | 'shops' | 'runway';
export interface TeamDef {
  id: TeamId;
  family: ElementDef['family'];
  baseCost: number;
  growth: number;
  /** rendement ajouté à sa famille par niveau : 0,1 = +10 % */
  perLevel: number;
  /** petite action dont il récupère une partie quand le joueur ne la fait pas */
  helps: EventKind;
}

/** Petites actions : avion VIP, car de touristes, bagage coincé. */
export type EventKind = 'vip' | 'rush' | 'bag';
export interface EventDef {
  kind: EventKind;
  /** fréquence, par rapport aux autres */
  weight: number;
  /** secondes pendant lesquelles on peut la faire */
  stays: number;
  /** argent gagné, en secondes de revenu */
  worth: number;
  /** secondes de rush gagnées */
  rush: number;
}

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
  /** l'équipe se recrute ici */
  team: boolean;
  /** l'Envol est possible depuis cet aéroport */
  takeOff: boolean;
}

/** Avantage permanent, débloqué par le nombre total d'Ailes. Pour un même genre, le plus grand compte. */
export type PerkKind = 'cash' | 'offline' | 'levels' | 'team' | 'auto';
export interface PerkDef {
  wings: number;
  kind: PerkKind;
  /** cash : budget de départ multiplié ; offline : heures d'absence payées ; levels : niveau de départ des services et des avions déjà là ; team : niveau de départ de l'équipe ; auto : étages du pilote automatique */
  value: number;
}

/** Étages du pilote automatique : services et avions ; boutiques et équipe ; petites actions et missions ; déménager ; s'envoler. */
export type AutoId = 'build' | 'grow' | 'chores' | 'move' | 'fly';

/** Compteurs de toute la vie du joueur. Rien ne les remet à zéro. Les cinq derniers retiennent un record. */
export type StatId = 'bought' | 'milestones' | 'vip' | 'rush' | 'bag' | 'takeoffs' | 'airports' | 'service' | 'shops' | 'team';
/** ce que missions et succès savent compter ; `events` : petites actions de toutes sortes */
export type CountId = StatId | 'events' | 'pax' | 'flights' | 'earnedRun' | 'earnedTotal';

export type MissionKind = 'earn' | 'pax' | 'flights' | 'buy' | 'events' | 'milestones';
export interface MissionDef {
  kind: MissionKind;
  count: CountId;
  /** taille : minutes du débit actuel, ou un nombre tel quel si `per` est nul */
  per: 'income' | 'pax' | 'flights' | null;
  size: [min: number, max: number];
  miles: number;
}
export interface Mission {
  kind: MissionKind;
  /** valeur du compteur au début de la mission */
  from: number;
  target: number;
  miles: number;
}

export type AwardId = 'pax' | 'flights' | 'earned' | 'airports' | 'vip' | 'bag' | 'rush' | 'service' | 'shops' | 'team' | 'takeoffs';
export interface AwardDef {
  id: AwardId;
  count: CountId;
  /** une étoile par palier */
  steps: [number, number, number];
  miles: [number, number, number];
}

/** Ce que les Miles achètent. `double` : revenus ×2 ; `warp` : du revenu tout de suite ; `vip` : appelle un avion VIP. */
export type BoostId = 'double' | 'warp' | 'vip';
export interface BoostDef {
  id: BoostId;
  miles: number;
  /** secondes de revenus doublés, ou de revenus donnés tout de suite */
  sec: number;
}
/** couleurs de la compagnie : tous les avions du joueur */
export type LiveryId = 'house' | 'sunset' | 'lagoon' | 'candy' | 'night' | 'gold';
/** couleur dominante du terminal */
export type StyleId = 'original' | 'coral' | 'forest' | 'plum' | 'midnight' | 'royal';
export type DecorId = LiveryId | StyleId;
export type DecorDef = { miles: number } & ({ slot: 'livery'; id: LiveryId } | { slot: 'style'; id: StyleId });

export interface GameState {
  /** date de création, en millisecondes : reconnaît une même partie d'un appareil à l'autre. 0 : commencée avant que le jeu la note */
  born: number;
  /** gestes du joueur dans cette partie ; ni le temps qui passe, ni les achats du pilote n'en sont */
  acts: number;
  /** heure du dernier ; avec leur nombre, distingue deux suites différentes de la même partie */
  lastAct: number;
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
  /** niveau de chaque responsable, 0 = pas encore recruté */
  team: Record<TeamId, number>;
  /** petite action en cours ; `left` : secondes pour la faire */
  event: { kind: EventKind; left: number } | null;
  /** secondes de jeu avant la prochaine petite action */
  nextEvent: number;
  /** secondes de rush restantes : revenus multipliés par RUSH_BOOST */
  rush: number;
  /** hasard des petites actions et des missions */
  seed: number;
  /** Ailes : +10 % de revenus chacune, pour toujours */
  wings: number;
  miles: number;
  /** secondes restantes de revenus doublés, achetées en Miles */
  boost: number;
  /** gagné depuis le dernier Envol. `earnedTotal` devient si grand que les premiers dollars s'y perdent en arrondis. */
  earnedRun: number;
  stats: Record<StatId, number>;
  missions: Mission[];
  /** étoiles déjà récupérées, 0 à 3 */
  stars: Record<AwardId, number>;
  /** récompense du jour : dernier jour pris, et combien en tout */
  daily: { day: number; count: number };
  /** pubs « ×2 » regardées ce jour-là */
  ads: { day: number; count: number };
  decor: { owned: DecorId[]; livery: LiveryId; style: StyleId };
  /** interrupteurs du pilote automatique : un étage n'agit que débloqué et allumé */
  auto: Record<AutoId, boolean>;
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
  /** dollars par seconde, Ailes comprises, hors rush et boost */
  income: number;
  /** dollars par seconde rapportés par chaque boutique et avion */
  byElement: Partial<Record<ElementId, number>>;
}

export interface OfflineReport {
  awaySec: number;
  countedSec: number;
  /** tout l'argent gagné, même dépensé depuis par le pilote automatique */
  cash: number;
  pax: number;
  flights: number;
  capped: boolean;
  /** ce que le pilote automatique a fait pendant ce temps */
  bought: number;
  moves: number;
  wings: number;
  /** reçus pour des missions et des succès */
  miles: number;
  /** ce qu'une pub peut encore ajouter ; 0 si l'absence est trop courte, ou déjà doublée */
  double: number;
}

export type Qty = 1 | 10 | 'max';

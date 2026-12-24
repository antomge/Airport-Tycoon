import type { AirportPlan, Pt } from '../routes.ts';
import { line } from './line.ts';

/**
 * Grand hub : deux terminaux et, entre eux, un dôme-jardin que traverse le train.
 * Au fond, le terminal 2, en croissant : un long mur de face (x + y = mid) entre deux ailes, l'une vers la droite (le long de x), l'autre vers la gauche (le long de y).
 * Les neuf avions l'entourent. Devant, le terminal 1, parallèle au boulevard : on y arrive, on passe la sûreté, on prend le train.
 */
const DIAG = 5.5 / Math.SQRT2;
/** rangée de face : x augmente quand y diminue */
const across = (x: number, y: number, n: number, way: 1 | -1): Pt[] => line(x, y, DIAG * way, -DIAG * way, n);
/** point donné comme à l'écran : `u` de gauche à droite, `v` vers le bas */
const at = (u: number, v: number): Pt => [v + u / 2, v - u / 2];
export const HUB = {
  /** terminal 2 : mur de face, cloison entre pistes et ville, bord côté dôme (sommes x + y) ; largeur et bout des ailes ; salle des arrivées */
  mid: 180, cut: 262, edge: 322, wing: 50, east: 455, south: 395, hall: { x1: 118, y1: 300 },
  /** terminal 1 */
  one: { x0: 165, x1: 390, y0: 290, y1: 385 },
  /** voies du train, de part et d'autre du quai central ; `t1`, `t2` : bouts des voies ; `foot1`, `foot2` : pieds des rampes */
  rail: { x: 200, gap: 22, z: 12, t1: 342, t2: 116, foot1: 362, foot2: 97 },
  dome: { x: 200, y: 216, r: 54, h: 49 },
  /** tri des bagages, dans la cour */
  bags: { x: 262, y: 200 },
  /** grand restaurant, au bord de l'aile droite */
  gourmet: { x: 300, y: 80, r: 29 },
} as const;
const { mid, cut, edge, wing, east, south, hall, one, rail, gourmet } = HUB;

/** hauteur du quai central et de ses rampes, ou rien */
function platform(x: number, y: number): number | undefined {
  if (Math.abs(x - rail.x) > 18) return undefined; // un pas de plus que le bord : le seuil des rames
  if ((y > one.y0 - 8 && y <= rail.t1) || (y >= rail.t2 && y < 170)) return rail.z;
  const k = y > rail.t1 && y < rail.foot1 ? (rail.foot1 - y) / (rail.foot1 - rail.t1) : y > rail.foot2 && y < rail.t2 ? (y - rail.foot2) / (rail.t2 - rail.foot2) : 0;
  return k && Math.abs(x - rail.x) < 8 ? 1 + k * (rail.z - 1) : undefined;
}
const inside = (x: number, y: number): boolean => (x > one.x0 && x < one.x1 && y > one.y0 && y < one.y1)
  || (x > 0 && y > 0 && x + y > mid && ((y < wing && x < east) || (x < wing && y < south) || (x + y < edge && x < 236) || (x < hall.x1 && y < hall.y1) || Math.hypot(x - gourmet.x, y - gourmet.y) < gourmet.r));
/** places sur le quai : deux rangs de chaque côté, le plus près de la voie d'abord */
const places = (side: 1 | -1, y: number, dy: number): Pt[] => [10.5, 5.4].flatMap((far, row) => line(rail.x + side * far, y + row * dy / 2, 0, dy, 7));

export const hub: AirportPlan = {
  map: { w: 1280, h: 940, ox: 600, oy: 345 },
  runway: -200,
  terminal: { x0: 0, x1: one.x1, y1: one.y1, wall: 30 },
  floor: (x, y) => platform(x, y) ?? inside(x, y),
  door: [340, 364], gateDoor: [429, 441], gateIn: 432, gateOut: 438,
  stands: [
    { plane: 'superjumbo', x: 42, y: -54, loop: 170, yaw: Math.PI / 4, taxi: 5, bridge: [at(48, 88), at(48, 99)], cabs: [{ at: at(68.6, 22.5), along: 'u' }, { at: at(68.6, 13), along: 'u' }] },
    { plane: 'jet', x: 299, y: -98, loop: 170, bridge: [[315, 1], [315, 38]] },
    { plane: 'widebody', x: 193, y: -65, loop: 170, yaw: Math.PI / 4, taxi: 4, bridge: [[271, 1], [271, 38]], cabs: [{ at: [236.6, -44], along: 'x' }, { at: [221.6, -58], along: 'x' }] },
    { plane: 'turboprop', x: 450, y: -72, loop: 170 },
    { plane: 'superjumbo', x: -54, y: 42, loop: 170, yaw: Math.PI / 4, taxi: 8, hold: .4, bridge: [at(-48, 88), at(-48, 99)], cabs: [{ at: at(-68.6, 22.5), along: 'v' }, { at: at(-68.6, 13), along: 'v' }] },
    { plane: 'jet', x: 377, y: -98, loop: 170, bridge: [[393, 1], [393, 38]] },
    { plane: 'widebody', x: -65, y: 193, loop: 170, yaw: Math.PI / 4, taxi: 10, hold: .42, bridge: [[1, 271], [38, 271]], cabs: [{ at: [-44, 236.6], along: 'y' }, { at: [-58, 221.6], along: 'y' }] },
    { plane: 'tourism', x: 505, y: -58, loop: 170 },
    { plane: 'widebody', x: -115, y: 301, loop: 170, yaw: Math.PI / 4, taxi: 12, hold: .4, bridge: [[1, 379], [38, 379]], cabs: [{ at: [-94, 344.6], along: 'y' }, { at: [-108, 329.6], along: 'y' }] },
  ], tarmac: -26,
  queues: {
    parking: line(376, 403, 5.4, 0, 10),
    checkin: [[340, 305], [340, 310.5], [340, 316], [340, 321.5], [345.5, 321.5], [351, 321.5], [351, 316], [351, 310.5]],
    security: [[264, 328], [269.5, 328], [275, 328], [280.5, 328], [286, 328], [291.5, 328], [291.5, 333.5], [286, 333.5]],
    train: [[200, 367], [200, 372.5], [205.5, 372.5], [211, 372.5], [216.5, 372.5], [222, 372.5], [227.5, 372.5], [233, 372.5], [238.5, 372.5], [244, 372.5]],
    customs: [...across(142.5, 129.5, 4, 1), ...across(142.5 + DIAG * 4, 129.5 - DIAG * 2, 4, -1)],
    gate: [...across(104, 104, 5, 1), ...across(104 + DIAG * 5, 104 - DIAG * 3, 5, -1)],
    carousel: [[97, 206], [97, 211.5], [97, 217], [97, 222.5], [97, 228], [102.5, 228], [102.5, 222.5], [102.5, 217]],
  },
  back: { customs: { line: [...across(119.5, 132.5, 6, -1), ...across(119.5 - DIAG * 6, 132.5 + DIAG * 4, 5, 1)], before: [at(-50, 106)], after: [at(-13, 143), [112, 182], [106, 194]] } },
  pile: line(314, 250, -3.8, 0, 10),
  shops: { dutyfree: [224, 27], vending: [299, 15], souvenirs: [339, 25], cafe: [27, 214], restaurant: [31, 326], gourmet: [299, 62], coffee: [308, 308], press: [67, 273], hotel: [405, 183] },
  visits: { departures: ['coffee', 'vending', 'dutyfree', 'souvenirs', 'cafe', 'restaurant', 'gourmet'], arrivals: ['press', 'hotel'] }, aisle: 38,
  when: { coffee: 'train', press: 'end', hotel: 'end' }, stays: ['hotel'],
  via: { cafe: [[38, 214]], restaurant: [[38, 326]], gourmet: [[299, 40]], coffee: [[262, 362], [306, 344]], press: [[99, 266]], hotel: [[112, 204], at(-20, 152), at(31, 149), [170, 112], [176, 94], [238, 95], [262, 112], [372, 176], [395, 187]] },
  spots: { customs: [131, 131], hotel: [420, 160], train: [200, 350] },
  bend: { north: [166, 36], west: [36, 166], air: (x, y) => x < wing || y < wing || x + y < cut },
  foot: [[435, 1], [435, 38]],
  before: { checkin: [[359, 345], [359, 328], [345.5, 327]], security: [[294, 339]], train: [[247, 366]], gate: [at(47, 109)], carousel: [[104, 198]] },
  after: { parking: [[366, 402], [352, 394], [352, 378], [360, 350]], checkin: [[332, 310], [318, 330]], security: [[239, 328], [236, 340], [236, 364]], train: [[200, 360], [200, 338]], customs: [at(13, 120), at(20, 114)], carousel: [[106, 214], [108, 240]] },
  toBridge: [[100, 100]],
  metro: {
    needs: 'train', along: 'y', z: rail.z, from: rail.t1, to: rail.t2, ride: 5.6, stay: 5.4, cars: [1, 1, 2, 2, 2, 2],
    tracks: ([-1, 1] as const).map((side) => ({ axis: rail.x + side * rail.gap, wait: places(side, 335, -5.6), land: places(side, 122, 5.6) })),
    out: [[200, 118], [200, 95], [176, 94], at(42, 141)],
  },
  seats: [0, 1].flatMap((row) => [0, 1, 2, 3, 4].flatMap((i): Pt[] => [1, -1].map((s) => at(s * (76 + i * 11), 114 + row * 11)))), seatCount: [0, 4, 10, 20, 20, 20],
  lanes: [442.5, 463.5], bus: { stop: 392, lane: 430, shuttle: true },
  coach: { stop: 268, line: line(334, 417, -5.4, 0, 12), into: [[340, 405], [352, 394], [352, 378], [360, 350]] }, vip: 60,
  train: { path: [[338, 196], [338, 62], [352, 62], [352, 196], [338, 196]], needs: 'baggage' },
  stuck: { needs: 'carousel', at: [[77, 219, 5]] },
  people: 96, rate: .8,
  staff: [
    { at: [336, 294.6], needs: 'checkin', look: 0 }, { at: [360, 294.6], needs: 'checkin', look: 4, from: 2 }, { at: [250, 311], needs: 'security', look: 3 }, { at: [309, 298], needs: 'coffee', look: 4 },
    { at: at(0, 130), needs: 'customs', look: 3 }, { at: at(26, 130), needs: 'customs', look: 3, from: 2 }, { at: at(-26, 130), needs: 'customs', look: 3, from: 2 }, { at: at(-14, 93.2), needs: 'gate', look: 2 }, { at: at(14, 93.2), needs: 'gate', look: 2, from: 2 },
    { at: [186, 366], needs: 'train', look: 1 }, { at: [292, 240], needs: 'baggage', look: 1 }, { at: [218, 8], needs: 'dutyfree', look: 4 }, { at: [334, 9], needs: 'souvenirs', look: 0 }, { at: [10, 209], needs: 'cafe', look: 4 }, { at: [11, 318], needs: 'restaurant', look: 5 },
    { at: [308, 71], needs: 'gourmet', look: 5 }, { at: [57, 285], needs: 'press', look: 0 }, { at: [417, 184], needs: 'hotel', look: 2 }, { at: [368, 392], needs: 'parking', look: 1 },
  ],
  street: { in: [[448, 409], [432, 405]], out: [[100, 268], [90, 292], [90, 303], [88, 360], [78, 409], [58, 409]] },
  belt: { path: [[61, 204], [89, 204], [89, 218], [61, 218], [61, 204]], needs: 'carousel' },
  center: [190, 212],
};

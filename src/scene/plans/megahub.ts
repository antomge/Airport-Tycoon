import type { AirportPlan, Pt } from '../routes.ts';
import { line } from './line.ts';

/**
 * Mégahub : un anneau de huit côtés autour d'un lac, au bord d'une lagune. Une tour-cascade se dresse sur son île, au milieu de la carte.
 * Au fond, du côté des avions : l'aile droite (le long de x), l'aile gauche (le long de y) et, entre les deux, le salon d'embarquement sous la couronne de verre.
 * Devant, du côté de la ville : enregistrement, robots, sûreté et train à droite ; bagages, kiosques et restaurant du lac à gauche.
 * Deux jetées fermées, à gauche et à droite, accueillent les avions qui ne tiennent pas autour de l'anneau : on y va par les escaliers « satellite ».
 */
const DIAG = 5.5 / Math.SQRT2, SLANT = Math.PI / 4, SIDE = 3 * Math.PI / 4;
/** rangée de face : x augmente quand y diminue */
const across = (x: number, y: number, n: number, way: 1 | -1): Pt[] => line(x, y, DIAG * way, -DIAG * way, n);
/** point donné comme à l'écran : `u` de gauche à droite, `v` vers le bas */
const at = (u: number, v: number): Pt => [v + u / 2, v - u / 2];
export const RING = {
  /** côté du carré, et pan coupé de ses quatre coins */
  size: 360, cut: 105,
  /** cloison entre pistes et ville ; ligne de douane (somme x + y) */
  air: 58, customs: 210,
  lake: { x: 180, y: 180, r: 58 }, tower: { x: 180, y: 127 },
  /** voies du train, de part et d'autre du quai ; bouts des voies */
  rail: { y: 85, gap: 18, x0: 166, x1: 326 },
  /** jetées fermées : [x0, y0, x1, y1] */
  west: [-330, 312, 50, 346], east: [398, 84, 432, 322],
} as const;
const { size, cut, air, customs, rail } = RING;
const inside = (x: number, y: number): boolean => x > 0 && y > 0 && x < size && y < size && x + y > cut && x + y < 2 * size - cut && Math.abs(x - y) < size - cut;
/** places sur le quai : deux rangs de chaque côté, le plus près de la voie d'abord */
const places = (side: 1 | -1, x: number, dx: number): Pt[] => [8.6, 3.6].flatMap((far, row) => line(x + row * dx / 2, rail.y + side * far, dx, 0, 8));
/** escaliers vers les deux jetées */
const toEast: Pt[] = [[258, 9], [250, 28], [249, 40]], toWest: Pt[] = [[9, 258], [28, 250], [40, 249]];
const LOOP = 250;

export const megahub: AirportPlan = {
  map: { w: 1400, h: 1040, ox: 690, oy: 390 },
  runway: -270,
  terminal: { x0: 0, x1: size, y1: size, wall: 30 },
  floor: inside,
  door: [300, 316], gateDoor: [243, 255], gateIn: 249, gateOut: 249,
  stands: [
    { plane: 'superjumbo', x: 28, y: -70, loop: LOOP, yaw: SLANT, taxi: 4, bridge: [[112, 1], [112, 40]], cabs: [{ at: [76.6, -46.8], along: 'x' }, { at: [62.5, -61], along: 'x' }] },
    { plane: 'jet', x: 135, y: -98, loop: LOOP, taxi: 1, bridge: [[151, 1], [151, 40]] },
    { plane: 'widebody', x: 225, y: -114, loop: LOOP, taxi: 1, bridge: [[249, 1], [249, 40]], cabs: [{ at: [244.4, -77], along: 'x' }, { at: [244.4, -91], along: 'x' }] },
    { plane: 'supersonic', x: 339, y: -35, loop: LOOP, yaw: SIDE, taxi: 5, bridge: toEast, cabs: [] },
    { plane: 'turboprop', x: 465, y: 203, loop: LOOP, yaw: SIDE, taxi: 10, hold: .4, bridge: toEast, cabs: [] },
    { plane: 'superjumbo', x: -70, y: 28, loop: LOOP, yaw: SLANT, taxi: 7, hold: .45, bridge: [[1, 112], [40, 112]], cabs: [{ at: [-46.8, 76.6], along: 'y' }, { at: [-61, 62.5], along: 'y' }] },
    { plane: 'widebody', x: -91, y: 171, loop: LOOP, yaw: SLANT, taxi: 10, hold: .4, bridge: [[1, 249], [40, 249]], cabs: [{ at: [-71, 214.3], along: 'y' }, { at: [-85.1, 200.1], along: 'y' }] },
    { plane: 'tourism', x: 455, y: 291, loop: LOOP, yaw: SIDE, taxi: 11, hold: .4, bridge: toEast, cabs: [] },
    { plane: 'supersonic', x: 387, y: 13, loop: LOOP, yaw: SIDE, taxi: 6, bridge: toEast, cabs: [] },
    { plane: 'superjumbo', x: 501, y: 35, loop: LOOP, yaw: SIDE, taxi: 7, hold: .45, bridge: toEast, cabs: [{ at: [477.7, 83.6], along: 'y' }, { at: [492, 69.5], along: 'y' }] },
    { plane: 'widebody', x: -185, y: 241, loop: LOOP, yaw: SLANT, taxi: 11, hold: .4, bridge: toWest, cabs: [{ at: [-141.7, 261], along: 'x' }, { at: [-155.9, 246.9], along: 'x' }] },
    { plane: 'jet', x: -301, y: 259, loop: LOOP, yaw: SLANT, taxi: 11, hold: .4, bridge: toWest, cabs: [{ at: [-270.8, 269.5], along: 'x' }] },
  ],
  queues: {
    parking: line(330, 433, 5.4, 0, 10),
    checkin: [[288, 213], [288, 218.5], [288, 224], [288, 229.5], [293.5, 229.5], [299, 229.5], [299, 224], [299, 218.5]],
    security: [[278, 143], [278, 148.5], [278, 154], [283.5, 154], [289, 154], [294.5, 154], [300, 154], [300, 148.5]],
    train: line(330, 115, -5.5, 0, 9),
    customs: [...across(116.5, 103.5, 4, 1), ...across(116.5 + DIAG * 4, 103.5 - DIAG * 2, 4, -1)],
    gate: [...across(74, 74, 5, 1), ...across(74 + DIAG * 5, 74 - DIAG * 3, 5, -1)],
    carousel: [[106, 242], [106, 247.5], [106, 253], [106, 258.5], [106, 264], [111.5, 264], [111.5, 258.5], [111.5, 253]],
  },
  back: { customs: { line: [...across(93.5, 106.5, 6, -1), ...across(93.5 - DIAG * 6, 106.5 + DIAG * 4, 5, 1)], before: [at(-62, 86)], after: [at(-13, 118), [111, 140], [111, 206]] } },
  pile: line(-80, 409, -3.8, 0, 10),
  shops: { coffee: [131, 18], mall: [200, 33], dutyfree: [254, 46], gourmet: [31, 147], cafe: [27, 193], souvenirs: [25, 226], restaurant: [102, 184], press: [154, 314], vending: [202, 311], panorama: [182, 145], hotel: [94, 398] },
  visits: { departures: ['coffee', 'mall', 'dutyfree', 'gourmet', 'cafe', 'souvenirs'], arrivals: ['press', 'vending', 'restaurant', 'panorama', 'hotel'] },
  when: { restaurant: 'carousel' }, stays: ['hotel'],
  via: {
    coffee: [[131, 40]], mall: [[200, 42]], dutyfree: [[240, 42]], gourmet: [[40, 147]], cafe: [[40, 193]], souvenirs: [[40, 226]], restaurant: [[111, 184]],
    press: [[128, 300], [130, 334], [154, 334]], vending: [[128, 300], [130, 334], [202, 334]], panorama: [[182, 247], [182, 158]], hotel: [[122, 300], [115, 350], [115, 384]],
  },
  spots: { customs: [105, 105], train: [300, 85], robots: [309, 178], hotel: [50, 400] },
  bend: { north: [118, 40], west: [40, 118], air: (x, y) => x < air || y < air || x + y < customs },
  before: { checkin: [[307, 253], [307, 236], [293.5, 235]], security: [[260, 156]], train: [[278, 114]], customs: [at(46, 120)], gate: [at(44, 88)], carousel: [[108, 234]] },
  after: { parking: [[322, 430], [318, 330], [304, 300]], checkin: [[264, 213], [260, 204], [260, 164]], security: [[278, 118]], train: [[344, 112], [337, 92], [328, 85]], customs: [at(13, 98), at(20, 90)], carousel: [[116, 243], [119, 262]] },
  toBridge: [[69, 69]],
  metro: {
    needs: 'train', along: 'x', z: 1, from: rail.x1, to: rail.x0, ride: 4.6, stay: 4.8, cars: [1, 1, 2, 2, 2, 2],
    tracks: ([-1, 1] as const).map((side) => ({ axis: rail.y + side * rail.gap, wait: places(side, 320, -5.4), land: places(side, 172, 5.4) })),
    out: [[168, 85], [154, 88]],
  },
  seats: [...[36, 46, 56, 66, 76, 86].flatMap((u): Pt[] => [at(u, 60), at(-u, 60)]), ...[31, 41, 51, 61, 71].flatMap((u): Pt[] => [at(u, 69), at(-u, 69)])], seatCount: [0, 6, 12, 22, 22, 22],
  train: { path: [[-58, 417], [-58, 354], [-186, 354], [-186, 417], [-58, 417]], needs: 'baggage' },
  lanes: [462.5, 483.5], bus: { stop: 344, lane: 446, shuttle: true },
  coach: { stop: 234, line: line(306, 434, -5.4, 0, 12), into: [[314, 424], [314, 330], [304, 300]] }, vip: 60,
  stuck: { needs: 'carousel', at: [[86, 255, 5]] },
  people: 96, rate: .8,
  staff: [
    { at: [284, 202], needs: 'checkin', look: 0 }, { at: [308, 202], needs: 'checkin', look: 4, from: 2 }, { at: [268, 120], needs: 'security', look: 3 }, { at: [292, 120], needs: 'security', look: 3, from: 4 },
    { at: [336, 124], needs: 'train', look: 3, from: 2 }, { at: [-128, 408], needs: 'baggage', look: 1 }, { at: [132, 8], needs: 'coffee', look: 4 }, { at: [10, 188], needs: 'cafe', look: 4 }, { at: [166, 304], needs: 'press', look: 0 },
    { at: at(0, 102.6), needs: 'customs', look: 3 }, { at: at(26, 102.6), needs: 'customs', look: 3, from: 2 }, { at: at(-26, 102.6), needs: 'customs', look: 3, from: 2 }, { at: at(-14, 62.6), needs: 'gate', look: 2 }, { at: at(14, 62.6), needs: 'gate', look: 2, from: 2 },
    { at: [9, 218], needs: 'souvenirs', look: 0 }, { at: [180, 12], needs: 'mall', look: 0 }, { at: [220, 12], needs: 'mall', look: 4, from: 3 }, { at: [322, 428], needs: 'parking', look: 1 },
  ],
  street: { in: [[404, 390], [400, 426], [386, 433]], out: [[128, 284], [210, 286], [288, 298], [302, 314], [314, 328], [268, 408], [224, 412]] },
  belt: { path: [[70, 240], [98, 240], [98, 254], [70, 254], [70, 240]], needs: 'carousel' },
  center: [124, 112],
};

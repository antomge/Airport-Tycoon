import type { AirportPlan, Pt } from '../routes.ts';
import { line } from './line.ts';

/**
 * International : terminal en V, vu de face. Au fond, l'angle s'ouvre sur une grande arche de verre ; une aile part vers la droite (le long de x), l'autre vers la gauche (le long de y).
 * Tout est rangé de part et d'autre de l'axe x = y, vertical à l'écran : départs à droite, arrivées à gauche, douane au milieu.
 * Côté avions : le salon sous l'arche et les deux ailes. Côté ville : le hall, puis le portail en biais.
 */
const DIAG = 5.5 / Math.SQRT2;
/** rangée de face : x augmente quand y diminue */
const across = (x: number, y: number, n: number, way: 1 | -1): Pt[] => line(x, y, DIAG * way, -DIAG * way, n);
export const VEE = { c: 92, hall: 186, cut: 312, desks: 80, wing: 48, east: 290, south: 208, drum: { x: 290, y: 22, r: 28 } } as const;
export const international: AirportPlan = {
  map: { w: 1000, h: 760, ox: 460, oy: 325 },
  runway: -182,
  terminal: { x0: 0, x1: VEE.hall, y1: VEE.hall, wall: 32 },
  floor: (x, y) => x > 0 && y > 0 && ((x < VEE.hall && y < VEE.hall && x + y < VEE.cut) || (y < VEE.wing && x < VEE.east) || (x < VEE.wing && y < VEE.south) || Math.hypot(x - VEE.drum.x, y - VEE.drum.y) < VEE.drum.r),
  door: [146, 166], gateDoor: [264, 276], gateIn: 267, gateOut: 273,
  stands: [
    { plane: 'widebody', x: 28, y: -64, loop: 116, yaw: Math.PI / 4, taxi: 4, bridge: [[106, 1], [106, 34]], cabs: [{ at: [71.6, -43], along: 'x' }, { at: [56.6, -57], along: 'x' }] },
    { plane: 'jet', x: 134, y: -98, loop: 116, bridge: [[150, 1], [150, 34]] },
    { plane: 'turboprop', x: 285, y: -72, loop: 116 },
    { plane: 'widebody', x: -64, y: 28, loop: 116, yaw: Math.PI / 4, taxi: 6, hold: .43, bridge: [[1, 106], [34, 106]], cabs: [{ at: [-43, 71.6], along: 'y' }, { at: [-57, 56.6], along: 'y' }] },
    { plane: 'jet', x: 212, y: -98, loop: 116, bridge: [[228, 1], [228, 34]] },
    { plane: 'tourism', x: 340, y: -58, loop: 116 },
  ], tarmac: -26,
  queues: {
    parking: line(150, 221, 5.4, 0, 10),
    checkin: [[144, 109], [144, 114.5], [144, 120], [144, 125.5], [149.5, 125.5], [155, 125.5], [155, 120], [155, 114.5]],
    security: [[134, 72], [139.5, 72], [145, 72], [150.5, 72], [156, 72], [161.5, 72], [161.5, 77.5]],
    customs: [...across(91.5, 78.5, 4, 1), ...across(91.5 + DIAG * 4, 78.5 - DIAG * 2, 4, -1)],
    gate: [...across(52, 52, 5, 1), ...across(52 + DIAG * 5, 52 - DIAG * 3, 5, -1)],
    carousel: [[97, 118], [97, 123.5], [97, 129], [97, 134.5], [97, 140], [102.5, 140], [102.5, 134.5]],
  },
  back: { customs: { line: [...across(68.5, 81.5, 6, -1), ...across(68.5 - DIAG * 6, 81.5 + DIAG * 4, 5, 1)], before: [[36, 88]], after: [[79, 92], [86, 106]] } },
  pile: line(-40, 178, -3.8, 0, 10),
  shops: { vending: [15, 134], cafe: [27, 161.5], press: [18, 188.4], coffee: [128, 18], dutyfree: [188, 27], souvenirs: [249, 25], restaurant: [290, 30] },
  visits: { departures: ['vending', 'coffee', 'cafe', 'souvenirs', 'dutyfree', 'restaurant'], arrivals: ['press'] }, aisle: 34,
  via: { vending: [[34, 134]], cafe: [[34, 161.5]], press: [[34, 188.4]] },
  bend: { north: [90, 36], west: [36, 90], air: (x, y) => x < 50 || y < 50 || x + y < 160 },
  foot: [[270, 1], [270, 34]],
  before: { checkin: [[163, 149], [163, 132], [149.5, 131]], security: [[164, 80]], gate: [[80, 42]], carousel: [[99, 110]] },
  after: { parking: [[142, 220], [142, 200], [163, 152]], checkin: [[181, 109], [181, 84]], security: [[116, 72]], customs: [[82, 69], [80, 42]], carousel: [[104, 116], [112, 134], [128, 160]] },
  toBridge: [[48, 48]],
  seats: [0, 1].flatMap((k) => [0, 1, 2, 0, 3, 1, 2, 4, 3, 4].map((i, n): Pt => { const a = 62.6 + i * 5.4, b = 15.5 + k * 10; return [3, 5, 6, 8, 9].includes(n) ? [b, a] : [a, b]; })), seatCount: [0, 3, 10, 20, 20, 20],
  train: { path: [[-124, 186], [-124, 74], [-168, 74], [-168, 186], [-124, 186]], needs: 'baggage' },
  lanes: [246.5, 267.5], bus: { stop: 164, lane: 234, shuttle: true },
  coach: { stop: 52, line: line(126, 222, -5.4, 0, 10), into: [[138, 204], [163, 150]] }, vip: 4,
  stuck: { needs: 'carousel', at: [[77, 131, 5]] },
  people: 80, rate: .8,
  staff: [
    { at: [140, 98], needs: 'checkin', look: 0 }, { at: [164, 98], needs: 'checkin', look: 4, from: 2 }, { at: [120, 55], needs: 'security', look: 3 },
    { at: [-70, 170], needs: 'baggage', look: 1 }, { at: [129, 8], needs: 'coffee', look: 4 }, { at: [10, 156.5], needs: 'cafe', look: 4 }, { at: [8, 200.4], needs: 'press', look: 0 },
    { at: [78.6, 78.6], needs: 'customs', look: 3 }, { at: [91.6, 65.6], needs: 'customs', look: 3, from: 2 }, { at: [65.6, 91.6], needs: 'customs', look: 3, from: 2 }, { at: [34, 48], needs: 'gate', look: 2 }, { at: [48, 34], needs: 'gate', look: 2, from: 2 }, { at: [290, 15.4], needs: 'restaurant', look: 5 },
    { at: [244, 9], needs: 'souvenirs', look: 0 }, { at: [180, 8], needs: 'dutyfree', look: 4 }, { at: [136, 214], needs: 'parking', look: 1 },
  ],
  street: { in: [[206, 160], [203, 206], [202, 220]], out: [[149, 163], [130, 200], [122, 214], [56, 214]] },
  belt: { path: [[61, 116], [89, 116], [89, 130], [61, 130], [61, 116]], needs: 'carousel' },
  center: [62, 62],
};

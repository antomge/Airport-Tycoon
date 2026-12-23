import type { EventDef, EventKind } from '../sim/types.ts';

/** Les petites actions : des bonus, jamais des pannes. */
export const EVENTS: Record<EventKind, EventDef> = {
  vip: { kind: 'vip', weight: 1, stays: 25, worth: 120, rush: 0 },
  rush: { kind: 'rush', weight: 2, stays: 20, worth: 0, rush: 30 },
  bag: { kind: 'bag', weight: 3, stays: 15, worth: 20, rush: 0 },
};
/** secondes entre la fin d'une action et la suivante */
export const EVENT_GAP: [min: number, max: number] = [60, 120];
/** secondes de jeu avant la toute première */
export const FIRST_EVENT = 90;
export const RUSH_BOOST = 2;
/** part de la récompense que le responsable récupère quand le joueur ne fait rien */
export const HELP_SHARE = 0.5;

import { EVENT_GAP, EVENTS, HELP_SHARE } from '../content/events.ts';
import { TEAM } from '../content/team.ts';
import { computeFlow } from './economy.ts';
import { tick } from './progress.ts';
import type { EventKind, GameState, TeamId } from './types.ts';

const MODULO = 2_147_483_647;
/** La graine vit dans la partie : même partie, mêmes actions. */
export function roll(s: GameState): [value: number, next: GameState] {
  const seed = (Math.abs(s.seed) * 48_271) % MODULO || 1;
  return [seed / MODULO, { ...s, seed }];
}

/** Fait venir une action précise, tout de suite. */
export const summon = (s: GameState, kind: EventKind): GameState => ({ ...s, event: { kind, left: EVENTS[kind].stays } });

function appear(s: GameState): GameState {
  const kinds = Object.values(EVENTS), total = kinds.reduce((sum, e) => sum + e.weight, 0);
  const [a, s1] = roll(s), [b, s2] = roll(s1);
  let at = a * total;
  const def = kinds.find((e) => (at -= e.weight) < 0) ?? kinds[0]!;
  return { ...s2, event: { kind: def.kind, left: def.stays }, nextEvent: EVENT_GAP[0] + b * (EVENT_GAP[1] - EVENT_GAP[0]) };
}

/** Argent que rapporte l'action si on la fait maintenant, sans rush ni boost. Le rush, lui, donne du temps : voir `EVENTS.rush.rush`. */
export const eventCash = (s: GameState, kind: EventKind): number => computeFlow(s).income * EVENTS[kind].worth;

function reward(s: GameState, kind: EventKind, share: number): GameState {
  const cash = eventCash(s, kind) * share;
  return { ...s, event: null, cash: s.cash + cash, earnedHere: s.earnedHere + cash, earnedTotal: s.earnedTotal + cash, earnedRun: s.earnedRun + cash, rush: s.rush + EVENTS[kind].rush * share };
}

/** Le responsable recruté qui rattrape cette action quand personne ne la fait. */
const helperOf = (s: GameState, kind: EventKind): TeamId | null => Object.values(TEAM).find((t) => t.helps === kind && s.team[t.id] > 0)?.id ?? null;

/**
 * Ce qu'un responsable a rattrapé entre deux instants d'une même partie. Le temps de l'action doit être passé sans que personne la fasse :
 * un déménagement l'emporte aussi, mais ne rapporte rien.
 */
export function helped(before: GameState, after: GameState): { kind: EventKind; cash: number } | null {
  const { event } = before;
  // aux arrondis près : l'horloge d'une vieille partie est un grand nombre
  if (!event || after.playedSec - before.playedSec < event.left - 1e-6) return null;
  const { kind } = event;
  return helperOf(before, kind) && after.stats[kind] === before.stats[kind] ? { kind, cash: eventCash(before, kind) * HELP_SHARE } : null;
}

/** Le joueur fait l'action en cours. Null s'il n'y en a pas. */
export function collect(s: GameState): { state: GameState; kind: EventKind; cash: number } | null {
  if (!s.event) return null;
  const { kind } = s.event, state = reward(s, kind, 1);
  return { state: { ...state, stats: { ...s.stats, [kind]: s.stats[kind] + 1 } }, kind, cash: eventCash(s, kind) };
}

/** Fait avancer la partie jeu ouvert : le revenu, et les petites actions qui viennent et repartent. */
export function play(s: GameState, dtSec: number): GameState {
  if (!(dtSec > 0 && dtSec < Infinity)) return s;
  for (let rest = dtSec; ;) {
    // borné : un compteur illisible ferait tourner cette boucle sans fin, un compteur immense tuerait les actions
    const left = Math.max(0, Math.min(s.event ? s.event.left : s.nextEvent, EVENT_GAP[1])) || 0;
    if (rest < left) {
      const after = tick(s, rest);
      return s.event ? { ...after, event: { ...s.event, left: left - rest } } : { ...after, nextEvent: left - rest };
    }
    s = tick(s, left);
    rest -= left;
    // Manquer une action ne coûte rien ; le responsable concerné en récupère une partie.
    if (!s.event) s = appear(s);
    else {
      const { kind } = s.event;
      s = helperOf(s, kind) ? reward(s, kind, HELP_SHARE) : { ...s, event: null };
    }
  }
}

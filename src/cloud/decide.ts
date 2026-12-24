/** Quelle partie garder quand le compte a changé sans nous. Voir le tableau de la conception, 4.4. */
import { createState } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';

/** 'send' : celle de l'appareil part au compte ; 'take' : celle du compte arrive ici ; 'choose' : au joueur de dire */
export type Verdict = 'send' | 'take' | 'choose';

const START = JSON.stringify(createState(0).levels);
/** Une partie neuve, sans aucun achat : la perdre n'enlève rien à personne. */
export const untouched = (s: GameState): boolean => s.stats.bought === 0 && s.stats.takeoffs === 0 && JSON.stringify(s.levels) === START;

/**
 * `known` : numéro de la partie du compte que cet appareil a envoyée ou reçue en dernier ; null s'il n'en connaît aucune.
 * `dirty` : le joueur a joué ici depuis. Du temps qui passe ou un achat du pilote ne comptent pas, sinon tout second appareil ouvert poserait la question.
 */
export function decide(local: { state: GameState; dirty: boolean; known: number | null }, remote: { rev: number } | null): Verdict {
  if (!remote || remote.rev === local.known) return 'send';
  if (untouched(local.state) || (local.known !== null && !local.dirty)) return 'take';
  return 'choose';
}

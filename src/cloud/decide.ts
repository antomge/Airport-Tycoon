/** Quelle partie garder quand le compte a changé sans nous. Voir le tableau de la conception, 4.4. */
import { createState } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';

/** 'send' : celle de l'appareil part au compte ; 'take' : celle du compte arrive ici ; 'choose' : au joueur de dire */
export type Verdict = 'send' | 'take' | 'choose';

/** La partie du compte que cet appareil a envoyée ou reçue en dernier. */
export interface Known {
  /** son numéro ; null : cet appareil n'a encore rien échangé avec ce compte */
  rev: number | null;
  /** sa date de création, combien de gestes le joueur y avait faits, et l'heure du dernier */
  game: number;
  acts: number;
  lastAct: number;
  /** le joueur a dit lui-même de la remplacer par celle de l'appareil */
  swap: boolean;
}

const START = JSON.stringify(createState(0).levels);
/** Une partie neuve, sans aucun achat : la perdre n'enlève rien à personne. */
export const untouched = (s: GameState): boolean => s.stats.bought === 0 && s.stats.takeoffs === 0 && JSON.stringify(s.levels) === START;

/** Aucun geste ne sépare ces deux-là : ni le temps qui passe, ni un achat du pilote ne comptent. */
export const matches = (known: Known, s: GameState): boolean => s.born === known.game && s.acts === known.acts && s.lastAct === known.lastAct;
export const versionOf = ({ born: game, acts, lastAct }: GameState) => ({ game, acts, lastAct });

/**
 * Ce qu'est devenue la partie de l'appareil depuis : 'played', le joueur y a joué, ou en a commencé une autre ;
 * 'lost', c'est une version plus ancienne, ou une partie vierge dont il n'a pas voulu : sa sauvegarde s'est abîmée ;
 * 'same', il n'a rien fait.
 */
export function since(known: Known, s: GameState): 'same' | 'played' | 'lost' {
  if (known.swap) return 'played';
  if (matches(known, s)) return 'same';
  return s.acts < (s.born === known.game ? known.acts : 1) ? 'lost' : 'played';
}

/** L'avance d'un autre appareil laissé ouvert, en secondes, en dessous de laquelle elle ne mérite pas de question. */
const LAG = 600;

/** `owner` : le compte d'où vient la partie de l'appareil, si ce n'est pas encore celui-ci ; `foreign` : c'est un autre. */
export function decide(state: GameState, known: Known, origin: { owner: string | null; foreign: boolean }, remote: GameState | null): Verdict {
  if (!remote) return origin.foreign && !untouched(state) ? 'choose' : 'send';
  const mine = since(known, state), swap = known.swap || state.born !== known.game;
  // l'autre appareil est resté ouvert sans que personne n'y touche
  const idle = known.rev !== null && matches(known, remote), ahead = remote.playedSec - state.playedSec;
  // remplacer une partie la met de côté : le geste du joueur suffit
  if (mine === 'played' && idle && (swap || ahead < LAG)) return 'send';
  if (untouched(state)) return 'take';
  if (known.rev === null && origin.owner === null) return 'choose';
  if (mine === 'played') return 'choose';
  return mine === 'same' && idle && ahead <= 0 ? 'send' : 'take';
}

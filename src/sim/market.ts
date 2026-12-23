import { BOOST_MAX_SEC, BOOSTS, DECORS } from '../content/market.ts';
import { computeFlow } from './economy.ts';
import { summon } from './events.ts';
import type { BoostId, DecorId, GameState } from './types.ts';

export function canBoost(s: GameState, id: BoostId): boolean {
  const { miles, sec } = BOOSTS[id];
  if (!(s.miles >= miles)) return false;
  return id === 'double' ? s.boost + sec <= BOOST_MAX_SEC : id === 'vip' ? s.event === null : true;
}

/** `cash` : argent reçu tout de suite. Null si les Miles manquent, ou si le boost n'aurait pas d'effet. */
export function useBoost(s: GameState, id: BoostId): { state: GameState; cash: number } | null {
  if (!canBoost(s, id)) return null;
  const { miles, sec } = BOOSTS[id], paid = { ...s, miles: s.miles - miles };
  if (id === 'double') return { state: { ...paid, boost: s.boost + sec }, cash: 0 };
  if (id === 'vip') return { state: summon(paid, 'vip'), cash: 0 };
  const cash = computeFlow(s).income * sec;
  return { state: { ...paid, cash: s.cash + cash, earnedHere: s.earnedHere + cash, earnedTotal: s.earnedTotal + cash, earnedRun: s.earnedRun + cash }, cash };
}

export const owns = (s: GameState, id: DecorId): boolean => DECORS[id].miles === 0 || s.decor.owned.includes(id);

export function wear(s: GameState, id: DecorId): GameState | null {
  return owns(s, id) ? { ...s, decor: { ...s.decor, [DECORS[id].slot]: id } } : null;
}

/** Achète une décoration et la porte aussitôt. Null si on l'a déjà ou si les Miles manquent. */
export function buyDecor(s: GameState, id: DecorId): GameState | null {
  const { miles } = DECORS[id];
  if (owns(s, id) || !(s.miles >= miles)) return null;
  return wear({ ...s, miles: s.miles - miles, decor: { ...s.decor, owned: [...s.decor.owned, id] } }, id);
}

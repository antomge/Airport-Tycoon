/** Les bonus d'une pub regardée jusqu'au bout. Jamais nécessaires pour finir le jeu. */
import { AD_BOOSTS_A_DAY, BOOST_MAX_SEC, BOOSTS } from '../content/market.ts';
import type { GameState, OfflineReport } from './types.ts';

/** pubs « ×2 » encore possibles aujourd'hui */
export const adsLeft = (s: GameState, today: number): number => Math.max(0, AD_BOOSTS_A_DAY - (s.ads.day === today ? s.ads.count : 0));

/** Les revenus doublés de la Boutique, sans Miles. Null si la limite du jour est atteinte ou si la réserve est pleine. */
export function adBoost(s: GameState, today: number): GameState | null {
  const left = adsLeft(s, today), { sec } = BOOSTS.double;
  if (!left || !Number.isFinite(today) || s.boost + sec > BOOST_MAX_SEC) return null;
  return { ...s, boost: s.boost + sec, ads: { day: today, count: AD_BOOSTS_A_DAY - left + 1 } };
}

/** Ce qu'une pub ajouterait à une absence : jamais plus que ce qui a été gagné dans l'aéroport actuel, sinon l'argent d'un mégahub arriverait dans un aérodrome. */
export const adGift = (s: GameState, report: OfflineReport): number => Math.min(report.double, s.earnedHere);

export function adDouble(s: GameState, report: OfflineReport): { state: GameState; cash: number } | null {
  const cash = adGift(s, report);
  if (!(cash > 0)) return null;
  return { state: { ...s, cash: s.cash + cash, earnedHere: s.earnedHere + cash, earnedTotal: s.earnedTotal + cash, earnedRun: s.earnedRun + cash }, cash };
}

import type { BoostDef, BoostId, DecorDef, DecorId } from '../sim/types.ts';

/** Ce que les Miles achètent : un joueur régulier en gagne une soixantaine par jour, un peu plus au début. */
export const BOOST_FACTOR = 2;
/** on peut en mettre d'avance, jusqu'à 8 heures */
export const BOOST_MAX_SEC = 28_800;
/** `warp` donne moitié moins que `double` et coûte plus cher : tout de suite vaut mieux que plus tard, sans vider le jeu. */
export const BOOSTS: Record<BoostId, BoostDef> = {
  double: { id: 'double', miles: 20, sec: 7_200 },
  warp: { id: 'warp', miles: 30, sec: 3_600 },
  vip: { id: 'vip', miles: 5, sec: 0 },
};

/** pubs qui donnent le `double` sans Miles, par jour : de quoi gagner environ un cinquième du temps, pas plus */
export const AD_BOOSTS_A_DAY = 4;
/** absence payée à partir de laquelle une pub peut la doubler, en secondes */
export const AD_AWAY_SEC = 3_600;

/** 0 Mile : porté dès le début. De quoi s'en offrir une tous les deux ou trois jours pendant un mois. */
export const DECORS: Record<DecorId, DecorDef> = {
  house: { slot: 'livery', id: 'house', miles: 0 },
  sunset: { slot: 'livery', id: 'sunset', miles: 40 },
  lagoon: { slot: 'livery', id: 'lagoon', miles: 80 },
  candy: { slot: 'livery', id: 'candy', miles: 140 },
  night: { slot: 'livery', id: 'night', miles: 220 },
  gold: { slot: 'livery', id: 'gold', miles: 450 },
  original: { slot: 'style', id: 'original', miles: 0 },
  coral: { slot: 'style', id: 'coral', miles: 80 },
  forest: { slot: 'style', id: 'forest', miles: 120 },
  plum: { slot: 'style', id: 'plum', miles: 180 },
  midnight: { slot: 'style', id: 'midnight', miles: 260 },
  royal: { slot: 'style', id: 'royal', miles: 500 },
};

import type { BoostDef, BoostId, DecorDef, DecorId } from '../sim/types.ts';

/** Ce que les Miles achètent. */
export const BOOST_FACTOR = 2;
/** on peut en mettre d'avance, jusqu'à 8 heures */
export const BOOST_MAX_SEC = 28_800;
export const BOOSTS: Record<BoostId, BoostDef> = {
  double: { id: 'double', miles: 20, sec: 7_200 },
  warp: { id: 'warp', miles: 30, sec: 7_200 },
  vip: { id: 'vip', miles: 5, sec: 0 },
};

/** 0 Mile : porté dès le début. */
export const DECORS: Record<DecorId, DecorDef> = {
  house: { slot: 'livery', id: 'house', miles: 0 },
  sunset: { slot: 'livery', id: 'sunset', miles: 40 },
  lagoon: { slot: 'livery', id: 'lagoon', miles: 40 },
  candy: { slot: 'livery', id: 'candy', miles: 70 },
  night: { slot: 'livery', id: 'night', miles: 100 },
  gold: { slot: 'livery', id: 'gold', miles: 250 },
  original: { slot: 'style', id: 'original', miles: 0 },
  coral: { slot: 'style', id: 'coral', miles: 60 },
  forest: { slot: 'style', id: 'forest', miles: 60 },
  plum: { slot: 'style', id: 'plum', miles: 90 },
  midnight: { slot: 'style', id: 'midnight', miles: 120 },
  royal: { slot: 'style', id: 'royal', miles: 300 },
};

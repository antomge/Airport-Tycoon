/** Ce que les menus savent du pilote automatique. Rien ici ne touche à l'écran. */
import { PERKS } from '../content/envol.ts';
import { AUTOS, autoOn, autoOpen } from '../sim/index.ts';
import type { AutoId, GameState } from '../sim/types.ts';
import type { TabId } from './tabs.ts';

/** les fiches dont le pilote s'occupe se redessinent deux fois par seconde : il achète bien plus vite que l'œil ne lit */
export const CALM_MS = 500;
/** en dessous, une attente ne se dit pas : le bandeau changerait à chaque achat */
export const TELL_SEC = 10;
/** au-delà, deux noms ne tiennent plus sur une ligne à côté des quantités */
export const PAIR_LETTERS = 20;
const CARES: Record<Exclude<TabId, 'flight'>, AutoId> = { services: 'build', planes: 'build', shops: 'grow', team: 'grow' };

/** Le pilote fait-il les achats de cet onglet ? */
export const tends = (s: GameState, tab: TabId): boolean => tab !== 'flight' && autoOn(s, CARES[tab]);
/** Tâches débloquées, et parmi elles celles qui tournent. */
export const autoCount = (s: GameState): { open: number; on: number } =>
  ({ open: AUTOS.filter((id) => autoOpen(s, id)).length, on: AUTOS.filter((id) => autoOn(s, id)).length });
/** Ailes qui débloquent cette tâche. */
export const autoWings = (id: AutoId): number =>
  Math.min(...PERKS.filter((p) => p.kind === 'auto' && p.value > AUTOS.indexOf(id)).map((p) => p.wings));

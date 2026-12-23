import { AIRPORTS } from '../content/airports.ts';
import type { ElementDef, GameState } from '../sim/types.ts';

export type TabId = 'services' | 'shops' | 'planes' | 'team' | 'flight';
export type ListTab = 'services' | 'shops' | 'planes';

export const TABS: readonly TabId[] = ['services', 'shops', 'planes', 'team', 'flight'];
export const TAB_OF: Record<ElementDef['family'], ListTab> = { service: 'services', shop: 'shops', plane: 'planes' };
export const isListTab = (tab: TabId): tab is ListTab => tab !== 'team' && tab !== 'flight';
/** L'équipe et l'Envol s'ouvrent avec les grands aéroports. Dès la première Aile, l'onglet Envol reste ouvert : il montre ce qu'elles donnent. */
export const isLocked = (tab: TabId, { airport, wings }: Pick<GameState, 'airport' | 'wings'>): boolean =>
  (tab === 'team' && !AIRPORTS[airport].team) || (tab === 'flight' && !AIRPORTS[airport].takeOff && wings === 0);

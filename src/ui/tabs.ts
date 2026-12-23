import { AIRPORTS } from '../content/airports.ts';
import type { AirportId, ElementDef } from '../sim/types.ts';

export type TabId = 'services' | 'shops' | 'planes' | 'team' | 'flight';
export type ListTab = 'services' | 'shops' | 'planes';

export const TABS: readonly TabId[] = ['services', 'shops', 'planes', 'team', 'flight'];
export const TAB_OF: Record<ElementDef['family'], ListTab> = { service: 'services', shop: 'shops', plane: 'planes' };
export const isListTab = (tab: TabId): tab is ListTab => tab !== 'team' && tab !== 'flight';
/** L'équipe s'ouvre avec les grands aéroports ; l'Envol viendra plus tard. */
export const isLocked = (tab: TabId, airport: AirportId): boolean => tab === 'flight' || (tab === 'team' && !AIRPORTS[airport].team);

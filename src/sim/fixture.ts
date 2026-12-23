/** Outils des tests : des valeurs rondes, vérifiables à la main, pour les règles ; des parties de robot pour l'équilibrage. */
import { afterEach, beforeEach } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { EVENTS } from '../content/events.ts';
import { TEAM } from '../content/team.ts';
import { computeFlow, createState, isTeam, playBot } from './index.ts';
import type { AirportDef, AirportId, BotOptions, BuyId, GameState } from './index.ts';

/** Au départ : 6 passagers par minute au départ, 8 à l'arrivée, 106 $ par minute. */
const TEST_AIRPORT: AirportDef = {
  id: 'aerodrome', next: 'regional', startCash: 100, saleShare: 0.1, ticket: 10, arrivalTax: 2,
  departures: ['checkin', 'baggage', 'gate'], arrivals: ['baggage'], goal: 1000, goalServiceLevel: 2, team: false, takeOff: false,
  elements: [
    { family: 'service', id: 'checkin', startLevel: 1, baseCost: 8, growth: 1.1, capacity: 6 },
    { family: 'service', id: 'baggage', startLevel: 1, baseCost: 12, growth: 1.15, capacity: 8 },
    { family: 'service', id: 'gate', startLevel: 1, baseCost: 16, growth: 1.07, capacity: 12 },
    { family: 'shop', id: 'vending', startLevel: 0, baseCost: 60, growth: 1.12, buyRate: 0.5, basket: 4 },
    { family: 'plane', id: 'tourism', startLevel: 1, baseCost: 30, growth: 1.1, seats: 5, turnaroundSec: 30, landingFee: 15, stands: 1 },
    { family: 'plane', id: 'turboprop', startLevel: 0, baseCost: 40, growth: 1.1, seats: 20, turnaroundSec: 60, landingFee: 40, stands: 2 },
  ],
};

/** Remplace l'aérodrome et le régional (le même, avec une équipe), les responsables et les petites actions, le temps de chaque test. */
export function useRoundNumbers(): void {
  const real = [{ ...AIRPORTS }, { ...TEAM }, { ...EVENTS }] as const;
  beforeEach(() => {
    AIRPORTS.aerodrome = TEST_AIRPORT;
    AIRPORTS.regional = { ...TEST_AIRPORT, id: 'regional', next: 'national', team: true };
    for (const id of ['services', 'shops', 'runway'] as const) TEAM[id] = { ...TEAM[id], baseCost: 100, growth: 2, perLevel: 0.5 };
    Object.assign(EVENTS, {
      vip: { kind: 'vip', weight: 1, stays: 20, worth: 120, rush: 0 },
      rush: { kind: 'rush', weight: 1, stays: 20, worth: 0, rush: 30 },
      bag: { kind: 'bag', weight: 1, stays: 20, worth: 30, rush: 0 },
    });
  });
  afterEach(() => { Object.assign(AIRPORTS, real[0]); Object.assign(TEAM, real[1]); Object.assign(EVENTS, real[2]); });
}

/** Une partie dans l'aéroport d'essai : 106 $ par minute tant qu'on n'y ajoute rien. */
export const testState = (levels: GameState['levels'] = {}, cash = 100, patch: Partial<GameState> = {}): GameState => {
  const s = createState(0);
  return { ...s, cash, levels: { ...s.levels, ...levels }, ...patch };
};

export interface Step { /** minutes de calendrier depuis le début du jeu */ at: number; /** minutes de jeu */ played: number; id: BuyId | null; count: number; state: GameState; income: number }

/** Une partie de robot, avec tous ses achats et déménagements. */
export function record(o: BotOptions) {
  const steps: Step[] = [];
  const result = playBot({
    ...o, onStep: (state, id, count) => steps.push({ at: state.lastSeen / 60_000, played: state.playedSec / 60, id, count, state, income: computeFlow(state).income }),
  });
  /** Les achats faits dans un aéroport, sans le déménagement qui y mène. */
  const inside = (airport: AirportId) => steps.filter((s) => s.id && s.state.airport === airport);
  /** minute d'arrivée ; Infinity si le robot n'y va jamais */
  const arrival = (airport: AirportId) => (airport === 'aerodrome' ? 0 : steps.find((s) => !s.id && s.state.airport === airport)?.at ?? Infinity);
  return { result, steps, inside, arrival };
}
/** Boutiques et avions ouverts par ces achats, dans l'ordre. */
export const openings = (steps: Step[]): Step[] => steps.filter(({ id, state, count }) => id && !isTeam(id) && state.levels[id] === count);

/** Joueur occupé : il ouvre le jeu 5 fois par jour, 8 minutes à chaque fois. La nuit dépasse le plafond de 8 h. */
export const VISITS = { hours: [8, 11.5, 15, 18.5, 22], lastSec: 480 };

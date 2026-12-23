/** Outils des tests : des valeurs rondes, vérifiables à la main, pour les règles ; des parties de robot pour l'équilibrage. */
import { afterEach, beforeEach } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { EVENTS } from '../content/events.ts';
import { AWARDS } from '../content/goals.ts';
import { DECORS } from '../content/market.ts';
import { TEAM } from '../content/team.ts';
import { buyDecor, claimDaily, claimMission, claimStar, computeFlow, createState, isTeam, owns, playBot, refill, useBoost } from './index.ts';
import type { AirportDef, AirportId, AwardId, BotOptions, BotResult, BuyId, DecorId, GameState } from './index.ts';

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

/** Remplace l'aérodrome et le régional (le même, avec une équipe et l'Envol), les responsables et les petites actions, le temps de chaque test. */
export function useRoundNumbers(): void {
  const real = [{ ...AIRPORTS }, { ...TEAM }, { ...EVENTS }] as const;
  beforeEach(() => {
    AIRPORTS.aerodrome = TEST_AIRPORT;
    AIRPORTS.regional = { ...TEST_AIRPORT, id: 'regional', next: 'national', team: true, takeOff: true };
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

/** Une partie de robot, avec tous ses achats, déménagements et Envols. `lap` : nombre d'Envols déjà faits. `stop` : pour ne pas jouer la suite. */
export function record(o: BotOptions, stop?: (s: GameState) => boolean) {
  const steps: Step[] = [], over = new Error('assez joué');
  let result: BotResult = { firstBuySec: Infinity, reachedSec: Infinity, purchases: 0, longestWaitSec: Infinity };
  try {
    result = playBot({
      ...o, onStep: (state, id, count) => {
        steps.push({ at: state.lastSeen / 60_000, played: state.playedSec / 60, id, count, state, income: computeFlow(state).income });
        if (stop?.(state)) throw over;
      },
    });
  } catch (e) { if (e !== over) throw e; }
  const during = (airport: AirportId, lap: number) => (s: Step) => s.state.airport === airport && s.state.stats.takeoffs === lap;
  /** Les achats faits dans un aéroport, sans le déménagement qui y mène. */
  const inside = (airport: AirportId, lap = 0) => steps.filter((s) => s.id && during(airport, lap)(s));
  /** minute d'arrivée ; Infinity si le robot n'y va jamais */
  const arrival = (airport: AirportId, lap = 0) => (airport === 'aerodrome' && !lap ? 0 : steps.find((s) => !s.id && during(airport, lap)(s))?.at ?? Infinity);
  /** minute de départ, par un déménagement ou par l'Envol */
  const leaving = (airport: AirportId, lap = 0) => { const next = AIRPORTS[airport].next; return Math.min(next ? arrival(next, lap) : Infinity, arrival('aerodrome', lap + 1)); };
  return { result, steps, inside, arrival, leaving };
}
/** Boutiques et avions ouverts par ces achats, dans l'ordre. */
export const openings = (steps: Step[]): Step[] => steps.filter(({ id, state, count }) => id && !isTeam(id) && state.levels[id] === count);

export interface Gain { /** heures de calendrier */ at: number; miles: number; from: 'mission' | 'star' | 'daily'; award?: AwardId; star?: number }
/** Un joueur régulier, pour `habits` : il prend chaque récompense et dépense ses Miles en décorations, la moins chère d'abord, ou en boosts. */
export function regular(spend: 'decor' | 'double' | 'warp') {
  const gains: Gain[] = [], bought: { at: number; id: DecorId }[] = [], awards = Object.keys(AWARDS) as AwardId[];
  const wishes = Object.values(DECORS).sort((a, b) => a.miles - b.miles).map((d) => d.id);
  const habits = (s: GameState): GameState => {
    const at = s.lastSeen / 3_600_000, take = (done: { state: GameState; miles: number } | null, gain: Omit<Gain, 'at' | 'miles'>) => {
      if (done) { gains.push({ at, miles: done.miles, ...gain }); s = done.state; }
    };
    s = refill(s);
    for (const i of s.missions.keys()) take(claimMission(s, i), { from: 'mission' });
    for (const award of awards) take(claimStar(s, award), { from: 'star', award, star: s.stars[award] + 1 });
    take(claimDaily(s, Math.floor(at / 24) + 1), { from: 'daily' });
    if (spend !== 'decor') return (s.boost > 0 ? null : useBoost(s, spend)?.state) ?? s;
    const id = wishes.find((d) => !owns(s, d)), dressed = id && buyDecor(s, id);
    if (dressed) bought.push({ at, id });
    return dressed || s;
  };
  return { habits, gains, bought };
}

/** Joueur occupé : il ouvre le jeu 5 fois par jour, 8 minutes à chaque fois. La nuit dépasse le plafond de 8 h. */
export const VISITS = { hours: [8, 11.5, 15, 18.5, 22], lastSec: 480 };

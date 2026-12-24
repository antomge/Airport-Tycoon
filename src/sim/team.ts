import { TEAM } from '../content/team.ts';
import { airportOf, computeFlow } from './economy.ts';
import type { GameState, TeamId } from './types.ts';

/** L'équipe se recrute à partir de l'aéroport régional. */
export const teamOpen = (s: GameState): boolean => airportOf(s).team;

export const teamCost = (s: GameState, id: TeamId): number => TEAM[id].baseCost * TEAM[id].growth ** s.team[id];

/** Recrute le responsable (niveau 0) ou le fait progresser. Null si l'argent manque ou si l'équipe n'est pas ouverte. */
export function hire(s: GameState, id: TeamId): GameState | null {
  const cost = teamCost(s, id);
  if (!teamOpen(s) || !(cost <= s.cash)) return null;
  const team = { ...s.team, [id]: s.team[id] + 1 }, total = team.services + team.shops + team.runway;
  return { ...s, cash: s.cash - cost, team, stats: { ...s.stats, bought: s.stats.bought + 1, team: Math.max(s.stats.team, total) } };
}

/** Dollars par seconde gagnés en plus après l'achat. */
export function teamGain(s: GameState, id: TeamId): number {
  return computeFlow({ ...s, team: { ...s.team, [id]: s.team[id] + 1 } }).income - computeFlow(s).income;
}

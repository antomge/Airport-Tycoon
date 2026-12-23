import { AIRPORTS } from '../content/airports.ts';
import { AWARDS, DAILY, GOALS_FROM, MISSIONS, MISSIONS_AT_ONCE } from '../content/goals.ts';
import { DECORS } from '../content/market.ts';
import { computeFlow } from './economy.ts';
import { roll } from './events.ts';
import type { AwardId, CountId, GameState, Mission } from './types.ts';

const pay = (s: GameState, miles: number): GameState => ({ ...s, miles: s.miles + miles });

export function countOf(s: GameState, id: CountId): number {
  switch (id) {
    case 'pax': case 'flights': case 'earnedRun': case 'earnedTotal': return s[id];
    case 'events': return s.stats.vip + s.stats.rush + s.stats.bag;
    default: return s.stats[id];
  }
}

export const goalsOpen = (s: GameState): boolean => s.earnedTotal >= GOALS_FROM;

/** Un nombre facile à lire : tel quel jusqu'à 10, de 5 en 5 sous 50, puis 1, 1,5, 2, 3, 5 ou 7,5 suivi de zéros. Jamais nul ni illisible. */
function round(n: number): number {
  if (!(n > 1 && n < 1e300)) return 1;
  if (n < 50) return n <= 10 ? Math.ceil(n) : Math.ceil(n / 5) * 5;
  const ten = 10 ** Math.floor(Math.log10(n));
  return ([1, 1.5, 2, 3, 5, 7.5].find((k) => k * ten >= n) ?? 10) * ten;
}

/**
 * Tire une nouvelle mission, d'une sorte qui n'est pas déjà en cours. `gone` est celle qu'elle remplace.
 * Sur les trois, une au moins avance toute seule (argent, passagers, vols) : qui ne fait pas les petites actions,
 * ou n'a plus grand-chose à acheter, a toujours une récompense à venir.
 */
function draw(s: GameState, gone?: Mission): GameState {
  const others = s.missions.filter((m) => m !== gone), idle = others.length < MISSIONS_AT_ONCE - 1 || others.some((m) => MISSIONS[m.kind].per);
  const free = Object.values(MISSIONS).filter((d) => (idle || d.per) && !s.missions.some((m) => m.kind === d.kind));
  const [a, s1] = roll(s), [b, s2] = roll(s1), def = free[Math.floor(a * free.length)]!, flow = computeFlow(s);
  const speed = def.per === 'income' ? flow.income * 60 : def.per === 'pax' ? flow.departures + flow.arrivals : def.per === 'flights' ? flow.flights : 1;
  const size = def.size[0] + b * (def.size[1] - def.size[0]);
  return { ...s2, missions: [...s.missions, { kind: def.kind, from: countOf(s, def.count), target: round(size * speed), miles: def.miles }] };
}

/** Complète les missions en cours. À appeler après chaque pas : ne fait rien quand il y en a assez. */
export function refill(s: GameState): GameState {
  if (!goalsOpen(s)) return s;
  while (s.missions.length < MISSIONS_AT_ONCE) s = draw(s);
  return s;
}

export function missionOf(s: GameState, m: Mission): { done: number; part: number; ready: boolean } {
  const done = Math.max(0, Math.min(m.target, countOf(s, MISSIONS[m.kind].count) - m.from));
  return { done, part: m.target > 0 ? done / m.target : 1, ready: done >= m.target };
}

/** Prend la récompense ; une autre mission la remplace, au même endroit. Null si elle n'est pas finie. */
export function claimMission(s: GameState, index: number): { state: GameState; miles: number } | null {
  const m = s.missions[index];
  if (!m || !missionOf(s, m).ready) return null;
  // la nouvelle est tirée tant que l'ancienne est encore là : jamais deux fois la même sorte de suite
  const next = draw(s, m), fresh = next.missions.at(-1)!;
  return { state: pay({ ...next, missions: s.missions.map((old, i) => (i === index ? fresh : old)) }, m.miles), miles: m.miles };
}

/**
 * Où en est un succès. `stars` : récupérées ; `reached` : méritées ; `next` : palier suivant à mériter, null si tout est fait.
 * Une étoile prise le reste, même si une version plus récente du jeu demande davantage : elle compte comme méritée.
 */
export function awardOf(s: GameState, id: AwardId): { value: number; stars: number; reached: number; next: number | null; part: number } {
  const { count, steps } = AWARDS[id], value = countOf(s, count), stars = Math.min(s.stars[id], steps.length);
  const reached = Math.max(stars, steps.filter((n) => value >= n).length), next = steps[reached] ?? null;
  return { value, stars, reached, next, part: next === null ? 1 : value / next };
}

/** Prend une étoile à la fois, dans l'ordre. */
export function claimStar(s: GameState, id: AwardId): { state: GameState; miles: number } | null {
  const { stars, reached } = awardOf(s, id), miles = AWARDS[id].miles[stars];
  if (stars >= reached || miles === undefined) return null;
  return { state: pay({ ...s, stars: { ...s.stars, [id]: stars + 1 } }, miles), miles };
}

/** `today` : numéro du jour local. Un jour différent suffit : ni un voyage ni une horloge déréglée ne bloquent la suite. */
export const dailyReady = (s: GameState, today: number): boolean => goalsOpen(s) && Number.isFinite(today) && today !== s.daily.day;
export const dailyMiles = (s: GameState): number => DAILY[Math.floor(s.daily.count) % DAILY.length] ?? DAILY[0]!;
export function claimDaily(s: GameState, today: number): { state: GameState; miles: number } | null {
  if (!dailyReady(s, today)) return null;
  const miles = dailyMiles(s);
  return { state: pay({ ...s, daily: { day: today, count: s.daily.count + 1 } }, miles), miles };
}

/** Le jeu terminé à combien ? Étoiles récupérées, décorations achetées et aéroports ouverts. */
export function completion(s: GameState): { done: number; all: number; part: number } {
  const airports = Object.keys(AIRPORTS).length, awards = Object.values(AWARDS), sold = Object.values(DECORS).filter((d) => d.miles > 0);
  const all = awards.reduce((sum, a) => sum + a.steps.length, 0) + sold.length + airports - 1;
  const done = awards.reduce((sum, a) => sum + awardOf(s, a.id).stars, 0) + sold.filter((d) => s.decor.owned.includes(d.id)).length + Math.min(airports, s.stats.airports) - 1;
  return { done, all, part: done / all };
}

/** Une récompense attend-elle d'être prise ? */
export const rewardWaits = (s: GameState, today: number): boolean =>
  dailyReady(s, today) || s.missions.some((m) => missionOf(s, m).ready) || (Object.keys(AWARDS) as AwardId[]).some((id) => { const a = awardOf(s, id); return a.reached > a.stars; });

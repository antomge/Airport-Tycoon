/** Format de la sauvegarde et écriture prudente : une principale, une copie de secours. */
import { AIRPORTS } from '../content/airports.ts';
import { EVENTS } from '../content/events.ts';
import { AWARDS, MISSIONS } from '../content/goals.ts';
import { DECORS } from '../content/market.ts';
import { TEAM } from '../content/team.ts';
import { AUTOS, createState, rankOf } from '../sim/index.ts';
import type { AirportId, GameState } from '../sim/types.ts';
import type { KeyValue } from '../platform/types.ts';
import type { Settings } from './types.ts';

export const VERSION = 4;
/** volumes d'un nouveau joueur, et de ceux qui jouaient avant l'arrivée du son */
export const VOLUMES = { music: 0.5, sound: 0.7 } as const;
export interface SaveFile { v: typeof VERSION; savedAt: number; state: GameState; settings: Settings }

export const MAIN_KEY = 'airport-tycoon:save';
export const BACKUP_KEY = 'airport-tycoon:backup';
/** dernier texte illisible, gardé au cas où : le jeu ne s'en sert pas */
export const DAMAGED_KEY = 'airport-tycoon:damaged';

/** FNV-1a : détecte une écriture coupée ou un fichier retouché par accident. */
function checksum(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function encode(f: SaveFile): string {
  return JSON.stringify({ sum: checksum(JSON.stringify(f)), data: f });
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isAmount = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Une sauvegarde d'une ancienne version reçoit ce qui n'existait pas encore. Le reste est intact. */
function upgrade(f: Record<string, unknown>): Record<string, unknown> {
  const v3 = toThree(f);
  if (v3.v !== 3 || !isObject(v3.state)) return v3;
  // v4 : pilote automatique, éteint, et son
  return { ...v3, v: VERSION, state: { ...v3.state, auto: createState(0).auto }, settings: isObject(v3.settings) ? { ...v3.settings, ...VOLUMES } : v3.settings };
}
function toThree(f: Record<string, unknown>): Record<string, unknown> {
  if ((f.v !== 1 && f.v !== 2) || !isObject(f.state)) return f;
  let { state } = f as { state: Record<string, unknown> };
  const fresh = createState(isAmount(f.savedAt) ? f.savedAt as number : 0);
  if (f.v === 1) {
    // v2 : équipe et petites actions
    const { team, event, nextEvent, rush, seed } = fresh;
    state = { ...state, team, event, nextEvent, rush, seed };
  }
  // v3 : Envol, missions, succès, Miles. Les records déjà atteints comptent.
  const { wings, miles, boost, missions, stars, daily, decor, stats } = fresh, levels = isObject(state.levels) ? state.levels : {};
  const { elements = [] } = AIRPORTS[state.airport as AirportId] ?? {}, amounts = (o: unknown) => (isObject(o) ? Object.values(o).filter(isAmount) as number[] : []);
  // on ne quitte un aéroport qu'avec tous ses services au niveau demandé
  const left = Object.values(AIRPORTS).slice(0, Math.max(0, rankOf(state.airport as AirportId) - 1)).map((a) => a.goalServiceLevel);
  const of = (family: string) => amounts(Object.fromEntries(elements.filter((e) => e.family === family).map((e) => [e.id, levels[e.id]])));
  return {
    ...f, v: 3, state: {
      ...state, wings, miles, boost, missions, stars, daily, decor, earnedRun: state.earnedTotal,
      stats: {
        ...stats, airports: Math.max(1, rankOf(state.airport as AirportId)), service: Math.max(0, ...left, ...of('service')),
        shops: of('shop').filter((level) => level > 0).length, team: amounts(state.team).reduce((a, b) => a + b, 0),
      },
    },
  };
}

const isTeam = (t: unknown): boolean => isObject(t) && Object.keys(TEAM).every((id) => isAmount(t[id]));
const isEvent = (e: unknown): boolean => e === null || (isObject(e) && typeof e.kind === 'string' && Object.hasOwn(EVENTS, e.kind) && isAmount(e.left));

const all = (o: unknown, keys: object): boolean => isObject(o) && Object.keys(keys).every((k) => isAmount(o[k]));
const isMission = (m: unknown): boolean =>
  isObject(m) && typeof m.kind === 'string' && Object.hasOwn(MISSIONS, m.kind) && isAmount(m.from) && isAmount(m.target) && m.target !== 0 && isAmount(m.miles);
const isDecor = (id: unknown, slot?: string): boolean =>
  typeof id === 'string' && Object.hasOwn(DECORS, id) && (!slot || DECORS[id as keyof typeof DECORS].slot === slot);

function isState(s: unknown): boolean {
  return isObject(s)
    && typeof s.airport === 'string' && Object.hasOwn(AIRPORTS, s.airport)
    && ['born', 'acts', 'lastAct', 'cash', 'earnedHere', 'earnedTotal', 'pax', 'flights', 'playedSec', 'tutorialStep', 'nextEvent', 'rush', 'seed', 'wings', 'miles', 'boost', 'earnedRun'].every((k) => isAmount(s[k]))
    && isAmount(s.lastSeen) && isTeam(s.team) && isEvent(s.event)
    && isObject(s.levels) && Object.values(s.levels).every(isAmount)
    && isObject(s.auto) && AUTOS.every((id) => typeof (s.auto as Record<string, unknown>)[id] === 'boolean')
    && all(s.stats, createState(0).stats) && all(s.stars, AWARDS) && Array.isArray(s.missions) && s.missions.every(isMission)
    && isObject(s.daily) && Number.isFinite(s.daily.day) && isAmount(s.daily.count)
    && isObject(s.ads) && Number.isFinite(s.ads.day) && isAmount(s.ads.count)
    && isObject(s.decor) && isDecor(s.decor.livery, 'livery') && isDecor(s.decor.style, 'style') && Array.isArray(s.decor.owned) && s.decor.owned.every((id) => isDecor(id));
}

const isVolume = (x: unknown): boolean => isAmount(x) && (x as number) <= 1;
function isSettings(s: unknown): boolean {
  return isObject(s) && (s.lang === 'fr' || s.lang === 'en') && typeof s.reducedMotion === 'boolean' && typeof s.eco === 'boolean' && isVolume(s.music) && isVolume(s.sound);
}

/** null si la sauvegarde est absente, abîmée ou invalide. */
export function decode(raw: string | null): SaveFile | null {
  if (!raw) return null;
  try {
    const box: unknown = JSON.parse(raw);
    if (!isObject(box) || box.sum !== checksum(JSON.stringify(box.data))) return null;
    const f = isObject(box.data) ? upgrade(box.data) : null;
    if (f && isObject(f.state)) f.state = { born: 0, acts: 0, lastAct: 0, ads: { day: 0, count: 0 }, ...f.state };
    if (!f || f.v !== VERSION || !Number.isFinite(f.savedAt) || !isState(f.state) || !isSettings(f.settings)) return null;
    return f as unknown as SaveFile;
  } catch {
    return null;
  }
}

/** Vrai si le texte est exactement celui qu'un jeu a écrit, même si ce jeu-ci ne sait pas le lire. */
export function isIntact(raw: string): boolean {
  try {
    const { sum, data } = JSON.parse(raw) as { sum: unknown; data: unknown };
    return sum === checksum(JSON.stringify(data));
  } catch {
    return false;
  }
}

/** Vrai si la sauvegarde vient d'une version plus récente du jeu : y toucher la détruirait. */
export function isNewer(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const { sum, data } = JSON.parse(raw) as { sum: unknown; data: unknown };
    if (!isObject(data) || typeof data.v !== 'number') return false;
    if (data.v > VERSION) return true;
    return sum === checksum(JSON.stringify(data)) && isObject(data.state) && typeof data.state.airport === 'string' && !Object.hasOwn(AIRPORTS, data.state.airport);
  } catch {
    return false;
  }
}

/** Échoue si le stockage ne se lit pas : « illisible » ne doit jamais passer pour « rien ». */
export async function load(kv: KeyValue): Promise<{ file: SaveFile | null; from: 'main' | 'backup' | 'none' | 'newer' }> {
  const raw = await kv.get(MAIN_KEY), main = decode(raw);
  if (main) return { file: main, from: 'main' };
  const spare = await kv.get(BACKUP_KEY), backup = decode(spare);
  if (isNewer(raw) || (!backup && isNewer(spare))) return { file: null, from: 'newer' };
  const damaged = raw || (backup ? null : spare);
  // sans place pour la copie, on joue quand même
  if (damaged) await kv.set(DAMAGED_KEY, damaged).catch(() => {});
  return backup ? { file: backup, from: 'backup' } : { file: null, from: 'none' };
}

/**
 * Copie l'ancienne principale vers la secours, puis écrit. La secours n'est jamais remplacée par une
 * principale abîmée, ni par une partie moins avancée (revenus cumulés : ne dépend pas de l'horloge).
 */
export async function write(kv: KeyValue, f: SaveFile): Promise<void> {
  const raw = encode(f);
  if (!decode(raw)) throw new Error('sauvegarde invalide, rien écrit');
  const previousRaw = await kv.get(MAIN_KEY);
  const previous = decode(previousRaw);
  if (previousRaw && previous) {
    try {
      const backup = decode(await kv.get(BACKUP_KEY));
      if (!backup || backup.state.earnedTotal <= previous.state.earnedTotal) await kv.set(BACKUP_KEY, previousRaw);
    } catch {
      // Secours impossible (stockage plein) : la principale reste prioritaire.
    }
  }
  await kv.set(MAIN_KEY, raw);
}

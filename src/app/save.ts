/** Format de la sauvegarde et écriture prudente : une principale, une copie de secours. */
import { AIRPORTS } from '../content/airports.ts';
import type { GameState } from '../sim/types.ts';
import type { KeyValue } from '../platform/types.ts';
import type { Settings } from './types.ts';

export interface SaveFile { v: 1; savedAt: number; state: GameState; settings: Settings }

export const MAIN_KEY = 'airport-tycoon:save';
export const BACKUP_KEY = 'airport-tycoon:backup';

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

function isState(s: unknown): boolean {
  return isObject(s)
    && typeof s.airport === 'string' && Object.hasOwn(AIRPORTS, s.airport)
    && ['cash', 'earnedHere', 'earnedTotal', 'pax', 'flights', 'playedSec', 'tutorialStep'].every((k) => isAmount(s[k]))
    && Number.isFinite(s.lastSeen)
    && isObject(s.levels) && Object.values(s.levels).every(isAmount);
}

function isSettings(s: unknown): boolean {
  return isObject(s) && (s.lang === 'fr' || s.lang === 'en') && typeof s.reducedMotion === 'boolean' && typeof s.eco === 'boolean';
}

/** null si la sauvegarde est absente, abîmée ou invalide. */
export function decode(raw: string | null): SaveFile | null {
  if (!raw) return null;
  try {
    const box: unknown = JSON.parse(raw);
    if (!isObject(box) || box.sum !== checksum(JSON.stringify(box.data))) return null;
    const f = box.data;
    if (!isObject(f) || f.v !== 1 || !Number.isFinite(f.savedAt) || !isState(f.state) || !isSettings(f.settings)) return null;
    return f as unknown as SaveFile;
  } catch {
    return null;
  }
}

/** Échoue si le stockage ne se lit pas : « illisible » ne doit jamais passer pour « rien ». */
export async function load(kv: KeyValue): Promise<{ file: SaveFile | null; from: 'main' | 'backup' | 'none' }> {
  const main = decode(await kv.get(MAIN_KEY));
  if (main) return { file: main, from: 'main' };
  const backup = decode(await kv.get(BACKUP_KEY));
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

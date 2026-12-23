/** Finir le jeu à 100 % sans payer, avec le pilote automatique : cinq visites par jour, puis le jeu laissé ouvert. */
import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { AWARDS } from '../content/goals.ts';
import { completion } from './index.ts';
import type { AutoId, GameState } from './index.ts';
import { record, regular, VISITS } from './fixture.ts';

const DAY = 86_400_000, WEEK = 7;
/** Le jour où cette partie finit le jeu, et celui où elle atteint chaque aéroport et chaque étage du pilote. */
function finish(visits?: typeof VISITS) {
  const { habits } = regular('decor'), marks: Record<string, number> = {};
  let end: GameState | undefined;
  const watch = (s: GameState): GameState => {
    const day = s.lastSeen / DAY, note = (id: string) => (marks[id] ??= day);
    note(s.airport);
    for (const [id, on] of Object.entries(s.auto)) if (on) note(id);
    if (s.stats.takeoffs > 0) note(`envol ${s.stats.takeoffs}`);
    if (completion(s).part === 1) { note('fini'); end ??= s; }
    return habits(s);
  };
  record({ until: 8 * WEEK, decisionSec: 5, envol: true, auto: true, events: !!visits, visits, habits: watch }, () => !!end);
  return { marks, end: end! };
}

test.each([['cinq courtes visites par jour', VISITS], ['jeu laissé ouvert', undefined]] as const)('%s : 100 % en quatre à huit semaines, sans payer', (_, visits) => {
  const { marks, end } = finish(visits);
  expect(marks.fini).toBeGreaterThan(4 * WEEK);
  expect(marks.fini).toBeLessThan(8 * WEEK);
  // toutes les étoiles, tous les aéroports, toutes les décorations
  expect(Object.values(end.stars)).toEqual(Object.values(AWARDS).map(() => 3));
  expect(end.stats.airports).toBe(Object.keys(AIRPORTS).length);
  // chaque étage du pilote s'ouvre avec un Envol, le premier dès le premier
  const steps = (['build', 'grow', 'chores', 'move', 'fly'] as AutoId[]).map((id) => marks[id]!);
  expect(steps[0]).toBe(marks['envol 1']);
  steps.slice(1).forEach((day, i) => expect(day).toBeGreaterThanOrEqual(steps[i]!));
  expect(new Set(steps).size).toBeGreaterThanOrEqual(4);
  expect(steps[4]).toBeLessThan(2 * WEEK);
});

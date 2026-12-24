import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { PERKS, WING_UNIT } from '../content/envol.ts';
import { alertOf, computeFlow, createState, move, takeOff } from './index.ts';
import type { GameState } from './index.ts';

// retour du joueur : une alerte doit rester rare. Arriver quelque part avec des niveaux offerts n'en déclenche jamais.
test('après un Envol, aucun aéroport ne s’ouvre sur une alerte, quels que soient les avantages', () => {
  for (const { wings } of PERKS) {
    let s: GameState = takeOff({ ...createState(0), airport: 'international', earnedTotal: wings ** 2 * WING_UNIT })!;
    expect(s.wings / wings).toBeCloseTo(1, 9);
    for (;;) {
      expect(alertOf(s, computeFlow(s), null), `${s.airport}, ${wings} Ailes`).toBeNull();
      const air = AIRPORTS[s.airport], next = move({ ...s, earnedHere: air.goal, levels: Object.fromEntries(air.elements.map((e) => [e.id, air.goalServiceLevel])) });
      if (!next) break;
      s = next;
    }
    expect(s.airport).toBe('megahub');
  }
});

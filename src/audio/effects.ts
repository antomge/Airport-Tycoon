/** Les effets : quelques notes courtes chacun, dans la même gamme que la musique. Ici, rien que des données. */
import type { SoundId } from './types.ts';

export interface Tone {
  /** secondes après le geste */
  at: number;
  /** hertz ; pour un souffle, fréquence du filtre */
  hz: number;
  /** la hauteur glisse jusqu'ici */
  to?: number;
  sec: number;
  /** force, de 0 à 1 */
  force: number;
  /** `pluck` : lame de marimba ; `soft` : note ronde ; `air` : souffle */
  kind: 'pluck' | 'soft' | 'air';
}
const F4 = 349.2, G4 = 392, A4 = 440, C5 = 523.3, D5 = 587.3, F5 = 698.5, G5 = 784, A5 = 880, C6 = 1046.5, D6 = 1174.7, F6 = 1396.9;
const run = (notes: number[], step: number, sec: number, force: number, from = 0): Tone[] => notes.map((hz, i) => ({ at: from + i * step, hz, sec, force, kind: 'pluck' }));
const chord = (notes: number[], at: number, sec: number, force: number): Tone[] => notes.map((hz) => ({ at, hz, sec, force: force / Math.sqrt(notes.length), kind: 'soft' }));

export const EFFECTS: Record<SoundId, Tone[]> = {
  tap: [{ at: 0, hz: 620, to: 430, sec: .05, force: .3, kind: 'soft' }],
  switch: [{ at: 0, hz: A4, sec: .07, force: .3, kind: 'pluck' }, { at: .06, hz: D5, sec: .12, force: .35, kind: 'pluck' }],
  no: [{ at: 0, hz: 210, to: 185, sec: .1, force: .32, kind: 'soft' }, { at: .1, hz: 175, to: 160, sec: .13, force: .3, kind: 'soft' }],
  buy: [{ at: 0, hz: F5, sec: .16, force: .6, kind: 'pluck' }, { at: .045, hz: C6, sec: .22, force: .45, kind: 'pluck' }],
  open: [...run([F4, A4, C5, F5], .07, .35, .5), { at: 0, hz: 900, to: 2600, sec: .3, force: .1, kind: 'air' }],
  milestone: [...run([F5, A5, C6, F6], .06, .5, .46), ...chord([F4, C5, A5], .24, .9, .32), { at: .1, hz: 2500, to: 7000, sec: .6, force: .09, kind: 'air' }],
  hire: [...run([C5, F5], .1, .3, .5), ...chord([F4, A4, C5], .2, .5, .3)],
  vip: [...run([C6, A5, F6], .11, .5, .5), { at: .3, hz: 3000, to: 8000, sec: .5, force: .1, kind: 'air' }],
  rush: [{ at: 0, hz: 400, to: 3000, sec: .45, force: .2, kind: 'air' }, ...run([F5, G5, A5, C6, D6], .055, .25, .45, .1)],
  bag: [{ at: 0, hz: 150, to: 70, sec: .12, force: .5, kind: 'soft' }, ...run([D5, A5], .07, .25, .45, .06)],
  reward: run([A5, C6, F6], .075, .4, .5),
  star: [...run([F5, A5, C6, D6, F6], .08, .6, .46), ...chord([F4, A4, C5, G5], .4, 1.2, .38), { at: .3, hz: 3000, to: 9000, sec: .9, force: .1, kind: 'air' }],
  boost: [{ at: 0, hz: 220, to: 880, sec: .4, force: .3, kind: 'soft' }, ...run([C6, F6], .08, .4, .45, .32)],
  decor: run([G5, D6, C6], .09, .5, .42),
  move: [{ at: 0, hz: 250, to: 900, sec: .8, force: .22, kind: 'air' }, ...chord([F4, A4, C5], .1, .8, .4), ...chord([G4, C5, D5], .6, .8, .4), ...chord([A4, C5, F5], 1.1, 1.6, .5), ...run([F5, A5, C6, F6], .1, .7, .4, 1.2)],
  fly: [{ at: 0, hz: 180, to: 2400, sec: 2, force: .34, kind: 'air' }, { at: 0, hz: 70, to: 210, sec: 1.9, force: .3, kind: 'soft' }, ...chord([F4, C5, A5], 1.3, 2, .5), ...run([F5, A5, C6, D6, F6], .12, .9, .42, 1.4)],
  welcome: run([C5, F5, A5], .24, .9, .42),
};
/** Écart minimal entre deux fois le même son, en secondes. Une main tenue sur un bouton n'en fait pas un vacarme. */
export const GAP: Partial<Record<SoundId, number>> = { buy: .07, no: .3, milestone: .5, open: .2 };
export const GAP_MIN = .04;
/** Des achats qui s'enchaînent montent d'un ton à chaque fois, puis restent en haut. */
export const CLIMB = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2] as const;
export const CLIMB_WITHIN = .45;

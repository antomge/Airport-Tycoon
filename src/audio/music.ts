/** La musique du jeu : une composition originale, écrite en notes. Ici, rien que des données et des calculs ; `index.ts` la joue. */
export type Voice = 'pad' | 'keys' | 'bell' | 'bass' | 'arp' | 'kick' | 'hat' | 'rim';
export interface Note {
  /** temps dans la mesure, de 0 à 4 */
  at: number;
  /** hauteur MIDI (69 = la 440) ; sans effet pour les percussions */
  pitch: number;
  /** durée en temps */
  beats: number;
  /** force, de 0 à 1 */
  force: number;
  voice: Voice;
}

/** Chaque aéroport ajoute des instruments, et change un peu de ton et d'allure. Le premier : trois instruments, au calme. */
const PLACES: { shift: number; tempo: number; voices: Voice[] }[] = [
  { shift: 0, tempo: 76, voices: ['pad', 'keys', 'bell'] },
  { shift: 2, tempo: 80, voices: ['pad', 'keys', 'bell', 'bass'] },
  { shift: -3, tempo: 84, voices: ['pad', 'keys', 'bell', 'bass', 'hat', 'kick'] },
  { shift: 3, tempo: 86, voices: ['pad', 'keys', 'bell', 'bass', 'hat', 'kick', 'arp'] },
  { shift: -1, tempo: 88, voices: ['pad', 'keys', 'bell', 'bass', 'hat', 'kick', 'arp', 'rim'] },
  { shift: 1, tempo: 90, voices: ['pad', 'keys', 'bell', 'bass', 'hat', 'kick', 'arp', 'rim'] },
];
const placeOf = (rank: number) => PLACES[Math.max(0, Math.min(PLACES.length, rank) - 1)]!;
export const tempoOf = (rank: number): number => placeOf(rank).tempo;

/** Une basse et un accord par mesure, en fa. A avance doucement ; B s'ouvre, puis ramène à A. */
const A: [bass: number, chord: number[]][] = [
  [41, [57, 60, 64, 67]], [40, [55, 59, 62, 67]], [38, [53, 57, 60, 64]], [43, [53, 57, 60, 62]],
  [41, [57, 60, 64, 67]], [40, [55, 59, 62, 67]], [45, [55, 60, 64, 69]], [36, [58, 62, 64, 67]],
];
const B: typeof A = [
  [46, [57, 62, 65, 69]], [45, [55, 60, 64, 67]], [38, [57, 60, 65, 69]], [36, [57, 60, 65, 69]],
  [46, [57, 62, 65, 69]], [36, [58, 62, 64, 69]], [41, [57, 60, 64, 67]], [36, [58, 62, 65, 67]],
];
type Line = [at: number, pitch: number, beats: number][][];
/** deux mélodies : la première pose le thème, la seconde lui répond plus haut */
const THEME: Line = [
  [[0, 72, 1.5], [1.5, 74, .5], [2, 76, 1.5]], [[0.5, 76, .5], [1, 74, 1], [2.5, 71, 1.5]], [[0, 72, 1], [1, 69, .5], [1.5, 72, .5], [2, 74, 2]], [[1, 74, .5], [1.5, 72, .5], [2, 69, 2]],
  [[0, 72, 1.5], [1.5, 74, .5], [2, 79, 1.5]], [[0.5, 79, .5], [1, 76, 1], [2.5, 74, 1.5]], [[0, 76, 1], [1, 72, .5], [1.5, 74, .5], [2, 72, 2]], [[1, 70, .5], [1.5, 72, .5], [2, 74, 2]],
];
const ANSWER: Line = [
  [[0, 77, 2], [2.5, 74, .5], [3, 77, 1]], [[0, 76, 1.5], [2, 72, 2]], [[0.5, 74, .5], [1, 77, 1], [2, 81, 2]], [[1, 79, .5], [1.5, 77, .5], [2, 77, 2]],
  [[0, 77, 2], [2.5, 79, .5], [3, 81, 1]], [[0, 79, 1.5], [2, 74, 2]], [[0.5, 72, .5], [1, 76, 1], [2, 79, 2]], [[2, 74, 2]],
];
/** L'enchaînement, par blocs de huit mesures. La mélodie se tait plus de la moitié du temps : on l'écoute pendant des heures. */
const FORM: { chords: typeof A; tune: Line | null; quiet?: true }[] = [
  { chords: A, tune: null, quiet: true }, { chords: A, tune: THEME }, { chords: A, tune: null }, { chords: B, tune: ANSWER },
  { chords: B, tune: null }, { chords: A, tune: THEME }, { chords: B, tune: null, quiet: true },
];
export const CYCLE = FORM.length * 8;

/** Les notes d'une mesure. `rush` : le car de touristes est là, tout s'anime un peu. */
export function barOf(bar: number, rank: number, rush = false): Note[] {
  const { shift, voices } = placeOf(rank), at = ((bar % CYCLE) + CYCLE) % CYCLE, { chords, tune, quiet } = FORM[Math.floor(at / 8)]!, n = at % 8, [bass, chord] = chords[n]!;
  const out: Note[] = [], put = (voice: Voice, when: number, pitch: number, beats: number, force: number) => {
    if (voices.includes(voice) || (rush && (voice === 'hat' || voice === 'arp'))) out.push({ voice, at: when, pitch: pitch + shift, beats, force });
  };
  for (const pitch of chord) put('pad', 0, pitch, 4.2, .5);
  // l'accord s'égrène, jamais deux mesures de suite de la même façon
  const strum = n % 2 ? [.5, 1.5, 2.5, 3.5] : [0, 1.5, 2, 3];
  if (!quiet) strum.forEach((when, i) => put('keys', when, chord[(i * (n % 3 + 1) + n) % 4]!, 1.5, i ? .42 : .55));
  else put('keys', 0, chord[n % 4]!, 3, .4);
  for (const [when, pitch, beats] of tune?.[n] ?? []) put('bell', when, pitch, beats, .55);
  put('bass', 0, bass, quiet ? 3.5 : 1.75, .7);
  if (!quiet) { put('bass', 2, bass, 1, .5); put('bass', 3.5, bass + (n % 2 ? 7 : 12), .5, .4); }
  if (!quiet || rush) {
    for (let i = 0; i < 8; i++) put('arp', i / 2, chord[(i * 3 + n) % 4]! + 12, .5, i % 4 === 0 ? .34 : .22);
    for (let i = 0; i < (rush ? 16 : 8); i++) { const when = i / (rush ? 4 : 2); put('hat', when, 0, .1, when % 1 === .5 ? .5 : .26); }
    put('kick', 0, 0, .5, .8); put('kick', 2.5, 0, .5, .5);
    put('rim', 1, 0, .2, .4); put('rim', 3, 0, .2, .5);
  }
  return out;
}
export const hertz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

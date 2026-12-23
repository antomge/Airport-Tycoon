import { hash, ramp, type Sprite } from './engine.ts';

/** Personnages et chiffres : pixels posés à la main. */
const SKIN = ['#ffd6b0', '#f2b98a', '#c98a5b', '#8d5a3b'], HAIR = ['#4a3428', '#2b2a3a', '#c9803f', '#f0cf77', '#8c4a35', '#b9b4c4'];
const TOPS = ['#ff6d57', '#1fb3a7', '#4b93e6', '#ffc93a', '#8c5bb5', '#f8f6f1', '#ff9fa8', '#5cb85f'], PANTS = ['#3d4f78', '#5b4a63', '#6f7d94', '#394257', '#a77f58'];
const BODY = ['..HHH..', '.HHHHH.', '.HSSSh.', '.SESEs.', '..SSs..', '.TTTTt.', 'STTTTts', 'STTTTts', '.TTTTt.', '.PPPPp.'];
const LEGS = [['.PP.Pp.', '.PP.Pp.', '.KK.Kk.'], ['.PP.Pp.', '.PP.Kk.', '.KK....'], ['.PP.Pp.', '.KK.Pp.', '....Kk.']];
const SIT = ['..HHH..', '.HHHHH.', '.HSSSh.', '.SESEs.', '..SSs..', '.TTTTt.', 'STTTTts', '.PPPPp.', '.PP.Pp.', '.KK.Kk.'];

export interface Look { cap?: string; top?: string; bag?: boolean; vest?: boolean }
export interface PersonSprites {
  /** [dos][retourné][image de marche 0 à 2] */
  walk: Sprite[][][];
  sit: Sprite;
}

export function person(seed: number, o: Look = {}): PersonSprites {
  const h = (k: number) => hash(seed * 13 + 5, k * 71), pick = (a: string[], k: number) => a[Math.floor(h(k) * a.length)]!;
  const col: Record<string, number> = {
    H: ramp(o.cap ?? pick(HAIR, 1)), S: ramp(pick(SKIN, 2)), T: ramp(o.top ?? pick(TOPS, 3)), P: ramp(pick(PANTS, 4)), K: ramp('#39425a'), E: ramp('#2b2f45'),
  };
  const long = !o.cap && h(5) > .55, bag = o.bag ?? h(6) > .35, bagRamp = ramp(pick(TOPS, 7)), metal = ramp('#4c5873'), vest = ramp('#fff3b0', { glow: '#fff3b0' });

  const make = (rows: string[], back: boolean, flip: boolean, bob: number, sit = false): Sprite => {
    const px: number[] = [], H = rows.length;
    const put = (x: number, y: number, rp: number, tone: number) => px.push(flip ? -x : x, y, -y + .5, rp * 5 + tone);
    rows.forEach((row, j) => {
      for (let i = 0; i < 7; i++) {
        let c = row[i]!;
        if (c === '.') continue;
        if (back && 'SEs'.includes(c) && j > 1 && j < 5) c = j === 4 ? 'S' : 'H';
        if (long && j === 3 && (i === 1 || i === 5)) c = 'H';
        const up = c.toUpperCase(), shaded = c !== up || up === 'E' || (back && up === 'H' && j > 2);
        put(i - 3, j - H + (j < H - 3 ? bob : 0), col[up]!, shaded ? 2 : j === 0 ? 4 : 3);
      }
    });
    if (long) { put(-3, -H + 4 + bob, col.H!, 2); put(3, -H + 4 + bob, col.H!, 1); }
    if (o.vest) for (const i of [-1, 1]) for (const j of [5, 6, 7]) put(i, j - H + bob, vest, 3);
    if (bag && !sit) {
      for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) put(-7 + x, -5 + y, bagRamp, x === 3 || y === 4 ? 1 : y === 0 ? 4 : 3);
      put(-5, -6, metal, 2);
      put(-4, -7, metal, 2);
    }
    return { px, shadow: [] };
  };
  const walk = [false, true].map((back) => [false, true].map((flip) => LEGS.map((legs, i) => make([...BODY, ...legs], back, flip, i ? 1 : 0))));
  return { walk, sit: make(SIT, false, false, 0, true) };
}

const GLYPHS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['###', '..#', '###', '#..', '###'], '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '###', '..#', '###'], '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'], '9': ['###', '#.#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'], $: ['###', '##.', '###', '.##', '###'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], M: ['#.#', '###', '###', '#.#', '#.#'], '.': ['...', '...', '...', '...', '.#.'], ',': ['...', '...', '...', '.#.', '#..'],
  B: ['##.', '#.#', '##.', '#.#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], '-': ['...', '...', '###', '...', '...'],
};
// suffixes des très grands montants : aa, ab…
const LETTERS = 'a:..../.##/#.#/#.#/.## b:#../##./#.#/#.#/##. c:.../.##/#../#../.## d:..#/.##/#.#/#.#/.## e:.../.#./###/#../.## f:.##/#../###/#../#.. g:.##/#.#/.##/..#/##. h:#../#../##./#.#/#.# i:.#./.../.#./.#./.#. j:..#/.../..#/#.#/.#. k:#../#.#/##./#.#/#.# l:##./.#./.#./.#./### m:.../#.#/###/#.#/#.# n:.../##./#.#/#.#/#.# o:.../.#./#.#/#.#/.#. p:.../##./#.#/##./#.. q:.../.##/#.#/.##/..# r:.../#.#/##./#../#.. s:.../.##/#../..#/##. t:.#./###/.#./.#./.## u:.../#.#/#.#/#.#/.## v:.../#.#/#.#/#.#/.#. w:.../#.#/#.#/###/#.# x:.../#.#/.#./.#./#.# y:.../#.#/.##/..#/##. z:.../###/..#/#../###';
for (const part of LETTERS.split(' ')) GLYPHS[part[0]!] = part.slice(2).split('/').map((row) => row.slice(0, 3));
export const GLYPH_NAMES = Object.keys(GLYPHS);

/** Un caractère avec son contour foncé ; les contours voisins se recouvrent. */
export function glyph(c: string): Sprite {
  const px: number[] = [], fg = ramp('#ffe27a', { glow: '#ffe27a' }) * 5 + 3, bg = ramp('#2b3553', { glow: '#2b3553' }) * 5 + 3, on = new Set<string>();
  GLYPHS[c]!.forEach((row, y) => [...row].forEach((q, x) => { if (q === '#') on.add(`${x},${y}`); }));
  for (let y = -1; y < 6; y++) for (let x = -1; x < 4; x++) {
    if (on.has(`${x},${y}`)) { px.push(x, y, 1, fg); continue; }
    let near = false;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) near ||= on.has(`${x + a},${y + b}`);
    if (near) px.push(x, y, 0, bg);
  }
  return { px, shadow: [] };
}

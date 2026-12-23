/** Joue la musique et les effets avec le synthétiseur du navigateur : aucun fichier à télécharger. */
import { rankOf } from '../sim/index.ts';
import { CLIMB, CLIMB_WITHIN, EFFECTS, GAP, GAP_MIN, type Tone } from './effects.ts';
import { barOf, hertz, tempoOf, type Note } from './music.ts';
import type { AudioHandle, SoundId } from './types.ts';

/** voix d'effets en même temps, au plus */
const VOICES = 28;
/** la mesure suivante s'écrit quand il reste moins que cela, en secondes */
const AHEAD = .7;
const CHECK_MS = 200;
const FADE = .12;
/** l'oreille entend en puissances : au milieu du réglage, le son paraît moitié moins fort */
const loudness = (v: number, top: number): number => top * Math.max(0, Math.min(1, v)) ** 2;
export const MUSIC_TOP = 1.8, SOUND_TOP = 1.5;

/** Arrondit les crêtes au lieu de les couper : jamais plus fort que 0,96, donc jamais de grésillement. */
const ROUND = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(2 * (i / 512 - 1)));

/** Le studio : deux tranches (musique, effets), un limiteur et un arrondi, pour ne jamais saturer. Sert aussi aux essais hors ligne. */
export function studio(ctx: BaseAudioContext) {
  const out = ctx.createDynamicsCompressor(), music = ctx.createGain(), sound = ctx.createGain(), room = ctx.createGain();
  out.threshold.value = -10; out.ratio.value = 12; out.attack.value = .003; out.release.value = .2;
  const half = ctx.createGain(), round = ctx.createWaveShaper();
  half.gain.value = .5; round.curve = ROUND;
  out.connect(half); half.connect(round); round.connect(ctx.destination);
  music.connect(out); sound.connect(out);
  // un écho doux donne de l'espace, pour bien moins cher qu'une vraie réverbération
  const echo = ctx.createDelay(1), back = ctx.createGain(), dull = ctx.createBiquadFilter();
  echo.delayTime.value = .31; back.gain.value = .34; dull.type = 'lowpass'; dull.frequency.value = 1900; room.gain.value = .3;
  room.connect(echo); echo.connect(dull); dull.connect(back); back.connect(echo); dull.connect(music);
  // un seul filtre pour toutes les nappes : elles se chevauchent, et chacun coûterait
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass'; soft.frequency.value = 1100; soft.connect(music);
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = hiss.getChannelData(0);
  for (let i = 0, seed = 7; i < data.length; i++) { seed = (seed * 48_271) % 2_147_483_647; data[i] = seed / 1_073_741_823 - 1; }

  /** enveloppe : monte vite, redescend ; la note s'efface d'elle-même */
  function shape(at: number, sec: number, force: number, attack: number, hold: number, into: AudioNode): GainNode {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(force, at + attack);
    if (hold > attack) g.gain.setValueAtTime(force, at + hold);
    g.gain.exponentialRampToValueAtTime(Math.max(1e-4, force * .002), at + sec);
    g.connect(into);
    return g;
  }
  function osc(type: OscillatorType, hz: number, at: number, sec: number, into: AudioNode, to?: number, detune = 0): AudioScheduledSourceNode {
    const o = ctx.createOscillator();
    o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(hz, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + sec);
    o.connect(into); o.start(at); o.stop(at + sec + .02);
    return o;
  }
  function air(type: BiquadFilterType, hz: number, at: number, sec: number, into: AudioNode, to?: number): AudioScheduledSourceNode {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    n.buffer = hiss; n.loop = true;
    f.type = type; f.Q.value = type === 'bandpass' ? .8 : .5;
    f.frequency.setValueAtTime(hz, at);
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + sec);
    n.connect(f); f.connect(into); n.start(at); n.stop(at + sec + .02);
    return n;
  }

  const PLAY: Record<Note['voice'], (hz: number, at: number, sec: number, force: number) => void> = {
    pad(hz, at, sec, force) {
      const g = shape(at, sec + 1.2, force * .085, .9, sec * .7, soft);
      osc('triangle', hz, at, sec + 1.2, g, undefined, -6); osc('triangle', hz, at, sec + 1.2, g, undefined, 6);
    },
    keys(hz, at, sec, force) {
      const g = shape(at, sec + .9, force * .16, .008, 0, music); g.connect(room);
      osc('sine', hz, at, sec + .9, g); osc('sine', hz * 2, at, .5, shape(at, .5, force * .035, .005, 0, music));
    },
    bell(hz, at, sec, force) {
      const g = shape(at, sec + 1, force * .2, .006, 0, music); g.connect(room);
      osc('sine', hz, at, sec + 1, g); osc('sine', hz * 4, at, .14, shape(at, .14, force * .07, .002, 0, music));
    },
    bass(hz, at, sec, force) { osc('triangle', hz, at, sec + .15, shape(at, sec + .15, force * .22, .02, sec * .5, music)); },
    arp(hz, at, sec, force) { const g = shape(at, sec, force * .11, .005, 0, music); g.connect(room); osc('triangle', hz, at, sec, g); },
    kick(_, at, __, force) { osc('sine', 105, at, .2, shape(at, .2, force * .34, .003, 0, music), 46); },
    hat(_, at, __, force) { air('highpass', 7600, at, .045, shape(at, .045, force * .11, .002, 0, music)); },
    rim(_, at, __, force) { air('bandpass', 1900, at, .09, shape(at, .09, force * .2, .002, 0, music)); },
  };

  return {
    music: music.gain, sound: sound.gain,
    note({ voice, pitch, beats, force }: Note, at: number, beat: number) { PLAY[voice](hertz(pitch), at, beats * beat, force); },
    tone({ hz, to, sec, force, kind }: Tone, at: number, climb = 1): AudioScheduledSourceNode {
      if (kind === 'air') return air('bandpass', hz, at, sec, shape(at, sec, force, sec * .35, 0, sound), to);
      const main = osc('sine', hz * climb, at, sec, shape(at, sec, force * .5, kind === 'pluck' ? .003 : Math.min(.04, sec * .3), 0, sound), to && to * climb);
      if (kind === 'pluck') osc('sine', hz * climb * 4, at, Math.min(.07, sec), shape(at, Math.min(.07, sec), force * .1, .002, 0, sound));
      return main;
    },
  };
}

/** Quels effets jouer, et à quelle hauteur : évite les rafales et la cohue. Sépare la règle du navigateur, pour la vérifier. */
export function doorman() {
  const last = new Map<SoundId, number>();
  let steps = 0;
  /** null : trop tôt pour rejouer ce son */
  return (id: SoundId, now: number): number | null => {
    const before = last.get(id) ?? -Infinity;
    if (now - before < (GAP[id] ?? GAP_MIN)) return null;
    last.set(id, now);
    if (id !== 'buy') return 1;
    steps = now - before < CLIMB_WITHIN ? Math.min(steps + 1, CLIMB.length - 1) : 0;
    return CLIMB[steps]!;
  };
}

export function createAudio(): AudioHandle {
  let ctx: AudioContext | null = null, desk: ReturnType<typeof studio> | null = null, timer: ReturnType<typeof setInterval> | undefined;
  let rank = 1, rush = false, musicAt = 0, soundAt = 0, hidden = false, dead = false, busy = 0;
  /** mesure suivante, et quand elle commence */
  let bar = 0, next = 0;
  const allow = doorman();

  const glide = (p: AudioParam, to: number) => { const now = ctx!.currentTime; p.cancelScheduledValues(now); p.setTargetAtTime(to, now, FADE / 3); };
  const mix = () => { if (desk) { glide(desk.music, loudness(musicAt, MUSIC_TOP)); glide(desk.sound, loudness(soundAt, SOUND_TOP)); } };

  function write(): void {
    if (!ctx || !desk || musicAt <= 0 || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (next < now) next = now + .1;
    if (next > now + AHEAD) return;
    const beat = 60 / tempoOf(rank);
    for (const n of barOf(bar, rank, rush)) desk.note(n, next + n.at * beat, beat);
    bar++;
    next += 4 * beat;
  }
  /** Rien à entendre : le synthétiseur s'arrête, et la batterie avec lui se repose. */
  function settle(): void {
    if (!ctx) return;
    const quiet = hidden || dead || (musicAt <= 0 && soundAt <= 0);
    clearInterval(timer);
    timer = undefined;
    // un navigateur peut refuser, ou la page se fermer : sans son, le jeu continue
    if (quiet) void ctx.suspend().catch(() => {});
    else {
      void ctx.resume().then(write, () => {});
      timer = setInterval(write, CHECK_MS);
    }
  }

  return {
    play(id) {
      if (!ctx || !desk || hidden || soundAt <= 0) return;
      const now = ctx.currentTime, climb = allow(id, performance.now() / 1000), tones = EFFECTS[id];
      if (climb === null || busy + tones.length > VOICES) return;
      for (const tone of tones) {
        busy++;
        desk.tone(tone, now + tone.at + .005, climb).onended = () => { busy--; };
      }
    },
    scene(s) {
      const to = rankOf(s.airport);
      // un nouvel aéroport ouvre son propre morceau, dès la mesure suivante
      if (to !== rank) { rank = to; bar = 0; }
      rush = s.rush;
    },
    volumes(music, sound) {
      if (music === musicAt && sound === soundAt) return;
      const was = musicAt <= 0 && soundAt <= 0;
      musicAt = music; soundAt = sound;
      mix();
      if (was !== (music <= 0 && sound <= 0)) settle();
    },
    wake() {
      if (dead || (ctx && ctx.state === 'running') || (musicAt <= 0 && soundAt <= 0)) return;
      if (!ctx) {
        try {
          // sur iPhone : se mêle à la musique du joueur au lieu de la couper, et respecte le bouton silencieux
          const session = (navigator as { audioSession?: { type: string } }).audioSession;
          if (session) session.type = 'ambient';
          ctx = new AudioContext({ latencyHint: 'interactive' });
          desk = studio(ctx);
          desk.music.value = 0; desk.sound.value = 0;
        } catch { ctx = null; dead = true; return; } // pas de synthétiseur ici : le jeu reste muet
        mix();
      }
      settle();
    },
    hush(on) {
      if (on === hidden) return;
      hidden = on;
      settle();
    },
    destroy() {
      dead = true;
      clearInterval(timer);
      void ctx?.close().catch(() => {});
      ctx = desk = null;
    },
  };
}

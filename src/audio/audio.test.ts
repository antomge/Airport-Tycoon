import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLIMB, EFFECTS } from './effects.ts';
import { createAudio, doorman } from './index.ts';
import { barOf, CYCLE, hertz, tempoOf } from './music.ts';

describe('la musique', () => {
  const ranks = [1, 2, 3, 4, 5, 6];
  it('chaque aéroport ajoute des instruments, sans jamais en perdre', () => {
    const voices = ranks.map((r) => new Set(Array.from({ length: CYCLE }, (_, b) => barOf(b, r)).flat().map((n) => n.voice)));
    voices.slice(1).forEach((v, i) => { for (const name of voices[i]!) expect(v).toContain(name); });
    expect(voices[0]!.size).toBe(3);
    expect(voices[5]!.size).toBe(8);
  });
  it('les notes tiennent dans leur mesure, restent audibles sur un petit haut-parleur et ne s’entassent pas', () => {
    for (const r of ranks) for (let b = 0; b < CYCLE; b++) for (const rush of [false, true]) {
      const notes = barOf(b, r, rush);
      expect(notes.length).toBeGreaterThan(3);
      expect(notes.length).toBeLessThan(50);
      for (const n of notes) {
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(4);
        expect(n.force).toBeGreaterThan(0);
        expect(n.force).toBeLessThanOrEqual(1);
        if (!['kick', 'hat', 'rim'].includes(n.voice)) expect(hertz(n.pitch)).toBeGreaterThan(50);
        expect(hertz(n.pitch)).toBeLessThan(2500);
      }
    }
  });
  it('la mélodie se tait plus de la moitié du temps, et le morceau dure plus de deux minutes', () => {
    const sung = Array.from({ length: CYCLE }, (_, b) => barOf(b, 6)).filter((bar) => bar.some((n) => n.voice === 'bell')).length;
    expect(sung).toBeGreaterThan(CYCLE / 5);
    expect(sung).toBeLessThan(CYCLE / 2);
    expect((CYCLE * 4 * 60) / tempoOf(6)).toBeGreaterThan(120);
  });
  it('après le dernier bloc, le morceau reprend au début ; un aéroport inconnu garde le plus riche', () => {
    expect(barOf(CYCLE + 3, 2)).toEqual(barOf(3, 2));
    expect(barOf(0, 9)).toEqual(barOf(0, 6));
  });
});

describe('les effets', () => {
  it('sont courts, jamais trop forts d’un coup, et commencent dès le geste', () => {
    for (const [id, tones] of Object.entries(EFFECTS)) {
      expect(Math.min(...tones.map((t) => t.at)), id).toBe(0);
      expect(Math.max(...tones.map((t) => t.at + t.sec)), id).toBeLessThan(['move', 'fly'].includes(id) ? 3.5 : 1.8);
      // chaque note s'efface : on additionne ce qui sonne encore quand la suivante arrive
      for (const at of tones.map((t) => t.at)) expect(tones.filter((t) => t.at <= at && t.at + t.sec > at).reduce((sum, t) => sum + t.force * .002 ** ((at - t.at) / t.sec), 0), id).toBeLessThan(1.5);
    }
  });
  it('des achats en rafale : jamais plus de quinze sons par seconde, et la note monte puis reste en haut', () => {
    const allow = doorman(), heard: number[] = [];
    for (let t = 0; t < 1; t += .01) { const climb = allow('buy', 100 + t); if (climb !== null) heard.push(climb); }
    expect(heard.length).toBeLessThanOrEqual(15);
    expect(heard.slice(0, CLIMB.length)).toEqual([...CLIMB]);
    expect(heard.at(-1)).toBe(CLIMB.at(-1));
    expect(allow('buy', 105)).toBe(1);
  });
});

/** Un faux synthétiseur : compte ce qui joue, et ce qui a été débranché. */
function fakeContext() {
  const made: FakeContext[] = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(v: number) { this.value = v; }, cancelScheduledValues() {} });
  class FakeContext {
    state = 'suspended'; currentTime = 0; sampleRate = 100; destination = {}; started = 0; gains: { gain: ReturnType<typeof param> }[] = []; ended: (() => void)[] = [];
    constructor() { made.push(this); }
    private node(more: object = {}) { return { connect() {}, frequency: param(), detune: param(), Q: param(), gain: param(), ...more }; }
    createGain() { const g = this.node() as { gain: ReturnType<typeof param> }; this.gains.push(g); return g; }
    createBiquadFilter() { return this.node(); }
    createWaveShaper() { return { ...this.node(), curve: null }; }
    createDelay() { return this.node({ delayTime: param() }); }
    createDynamicsCompressor() { return this.node({ threshold: param(), ratio: param(), attack: param(), release: param() }); }
    createBuffer(_: number, length: number) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    private source() { const n = { ...this.node(), onended: null as null | (() => void), start: () => { this.started++; this.ended.push(() => n.onended?.()); }, stop() {} }; return n; }
    createOscillator() { return this.source(); }
    createBufferSource() { return this.source(); }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    async close() { this.state = 'closed'; }
  }
  vi.stubGlobal('AudioContext', FakeContext);
  return made;
}
const settle = () => vi.advanceTimersByTimeAsync(300);

describe('le lecteur', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const ready = async (music = .5, sound = .7) => {
    vi.useFakeTimers();
    const made = fakeContext(), audio = createAudio();
    audio.scene({ airport: 'aerodrome', rush: false });
    audio.volumes(music, sound);
    audio.wake();
    await settle();
    return { made, audio, ctx: made[0]! };
  };

  it('aucun son, et même aucun synthétiseur, avant le premier geste', async () => {
    vi.useFakeTimers();
    const made = fakeContext(), audio = createAudio();
    audio.volumes(.5, .7);
    audio.play('buy');
    await settle();
    expect(made).toHaveLength(0);
  });
  it('au premier geste, la musique commence et l’effet s’entend', async () => {
    const { ctx, audio } = await ready();
    expect(ctx.state).toBe('running');
    const notes = ctx.started;
    expect(notes).toBeGreaterThan(5);
    audio.play('buy');
    expect(ctx.started).toBeGreaterThan(notes);
  });
  it('page cachée : silence complet ; au retour, tout reprend', async () => {
    const { ctx, audio } = await ready();
    audio.hush(true);
    await settle();
    const before = ctx.started;
    audio.play('buy');
    await vi.advanceTimersByTimeAsync(5000);
    expect([ctx.state, ctx.started]).toEqual(['suspended', before]);
    // plus rien ne tourne pour rien
    expect(vi.getTimerCount()).toBe(0);
    audio.hush(false);
    await settle();
    expect(ctx.state).toBe('running');
  });
  it('un geste pendant que la page est cachée ne la réveille pas', async () => {
    const { ctx, audio } = await ready();
    audio.hush(true);
    await settle();
    audio.wake();
    await settle();
    expect(ctx.state).toBe('suspended');
  });
  it('musique coupée : les effets restent ; tout coupé : le synthétiseur se repose', async () => {
    const { ctx, audio } = await ready(0, .7), quiet = ctx.started;
    await vi.advanceTimersByTimeAsync(3000);
    expect(ctx.started).toBe(quiet);
    audio.play('star');
    expect(ctx.started).toBeGreaterThan(quiet);
    audio.volumes(0, 0);
    await settle();
    expect(ctx.state).toBe('suspended');
    audio.volumes(.3, 0);
    await settle();
    expect(ctx.state).toBe('running');
  });
  it('tout coupé dès le départ : rien ne démarre, puis le réglage suffit à lancer le son', async () => {
    vi.useFakeTimers();
    const made = fakeContext(), audio = createAudio();
    audio.volumes(0, 0);
    audio.wake();
    expect(made).toHaveLength(0);
    audio.volumes(.4, 0);
    audio.wake();
    await settle();
    expect(made[0]!.state).toBe('running');
  });
  it('une cohue d’effets est limitée, puis tout redevient possible', async () => {
    const { ctx, audio } = await ready(0, 1), ids = Object.keys(EFFECTS) as (keyof typeof EFFECTS)[], before = ctx.started;
    for (const id of ids) audio.play(id);
    const crowd = ctx.started - before;
    expect(crowd).toBeLessThan(60);
    for (const end of ctx.ended.splice(0)) end();
    await vi.advanceTimersByTimeAsync(1000);
    audio.play('fly');
    expect(ctx.started - before).toBeGreaterThan(crowd);
  });
  it('sans synthétiseur, ou s’il est refusé, le jeu reste muet sans erreur', () => {
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('refusé'); } });
    const audio = createAudio();
    audio.volumes(1, 1);
    expect(() => { audio.wake(); audio.play('buy'); audio.wake(); audio.hush(true); audio.hush(false); audio.destroy(); }).not.toThrow();
  });
});

it('aucune note tenue de la mélodie ne frotte à un demi-ton contre l’accord', () => {
  for (let b = 0; b < CYCLE; b++) {
    const bar = barOf(b, 6), under = bar.filter((n) => n.voice === 'pad' || n.voice === 'bass');
    for (const n of bar.filter((x) => x.voice === 'bell')) for (const u of under) expect(Math.abs(n.pitch - u.pitch) % 12, `mesure ${b}`).not.toBe(1);
  }
});

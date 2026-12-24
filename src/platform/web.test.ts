import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { webPlatform } from './web.ts';

/** Faux Web Locks : un verrou, `ifAvailable` et `steal`. */
function fakeLocks() {
  let holder: { abort: (e: Error) => void } | null = null;
  return {
    held: () => holder !== null,
    request(_name: string, opts: { ifAvailable?: boolean; steal?: boolean }, cb: (lock: object | null) => unknown) {
      return new Promise((resolve, reject) => {
        if (holder && opts.ifAvailable) return resolve(cb(null));
        if (holder && !opts.steal) return reject(new Error('attente non simulée'));
        holder?.abort(new Error('AbortError'));
        const me = { abort: reject };
        holder = me;
        void Promise.resolve(cb({})).then((v) => { if (holder === me) holder = null; resolve(v); });
      });
    },
  };
}

function fakeChannels() {
  const all = new Set<{ onmessage: ((e: { data: unknown }) => void) | null }>();
  return class {
    onmessage: ((e: { data: unknown }) => void) | null = null;
    constructor() { all.add(this); }
    postMessage(data: unknown) { for (const c of all) if (c !== this) queueMicrotask(() => c.onmessage?.({ data })); }
    close() { all.delete(this); }
  };
}

const target = () => new EventTarget() as EventTarget & { visibilityState: string };

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('le jour du joueur', () => {
  it('change à minuit chez lui, pas à minuit en temps universel', () => {
    const { platform } = { platform: webPlatform() }, day = (d: number) => Date.UTC(2026, 5, d) / 86_400_000, offset = vi.spyOn(Date.prototype, 'getTimezoneOffset');
    for (const [name, minutes, utc, local] of [
      ['Paris, 23 h 30', -120, Date.UTC(2026, 5, 10, 21, 30), 10], ['Paris, 0 h 30', -120, Date.UTC(2026, 5, 10, 22, 30), 11],
      ['Los Angeles, 23 h 30', 420, Date.UTC(2026, 5, 11, 6, 30), 10], ['Los Angeles, 0 h 30', 420, Date.UTC(2026, 5, 11, 7, 30), 11],
    ] as const) {
      offset.mockReturnValue(minutes);
      vi.setSystemTime(utc);
      expect(platform.today(), name).toBe(day(local));
    }
    offset.mockRestore();
  });
});

describe('stockage et préférences', () => {
  it('écrit dans localStorage de façon synchrone', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) });
    void webPlatform().storage.set('a', '1');
    expect(data.get('a')).toBe('1');
  });
  it('transforme un stockage interdit en promesse rejetée', async () => {
    const no = () => { throw new Error('SecurityError'); };
    vi.stubGlobal('localStorage', { getItem: no, setItem: no, removeItem: no });
    const { storage } = webPlatform();
    await expect(storage.get('a')).rejects.toThrow();
    await expect(storage.set('a', '1')).rejects.toThrow();
  });
  it('lit la langue et la préférence d’animations', () => {
    vi.stubGlobal('navigator', { language: 'fr-CA' });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(webPlatform().language()).toBe('fr');
    expect(webPlatform().prefersReducedMotion()).toBe(true);
    vi.stubGlobal('navigator', { language: 'de' });
    vi.stubGlobal('matchMedia', undefined);
    expect(webPlatform().language()).toBe('en');
    expect(webPlatform().prefersReducedMotion()).toBe(false);
  });
  it('signale pause et retour, puis se désabonne', () => {
    const doc = target(), win = target();
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', win);
    const log: string[] = [];
    const p = webPlatform();
    const offPause = p.onPause(() => log.push('pause'));
    const offResume = p.onResume(() => log.push('retour'));
    const emit = (state: string) => { doc.visibilityState = state; doc.dispatchEvent(new Event('visibilitychange')); };
    emit('hidden');
    win.dispatchEvent(new Event('pagehide'));
    emit('visible');
    win.dispatchEvent(new Event('pageshow'));
    offPause();
    offResume();
    emit('hidden');
    emit('visible');
    expect(log).toEqual(['pause', 'pause', 'retour', 'retour']);
  });
  it('onPause prévient tout de suite si la page est déjà cachée', () => {
    const fn = vi.fn(), doc = target();
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', target());
    doc.visibilityState = 'hidden';
    webPlatform().onPause(fn)();
    expect(fn).toHaveBeenCalledOnce();
  });
  it('every répète puis s’arrête', () => {
    const fn = vi.fn();
    const stop = webPlatform().every(100, fn);
    vi.advanceTimersByTime(250);
    stop();
    vi.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('deux parties séparées', () => {
  it('une partie d’essai ne touche jamais à la vraie sauvegarde', async () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) });
    const real = webPlatform(), trial = webPlatform('essai');
    await real.storage.set('airport-tycoon:save', 'vraie');
    await trial.storage.set('airport-tycoon:save', 'essai');
    expect(await real.storage.get('airport-tycoon:save')).toBe('vraie');
    await trial.storage.remove('airport-tycoon:save');
    expect(await real.storage.get('airport-tycoon:save')).toBe('vraie');
  });
});

describe('un seul onglet', () => {
  it('sans Web Locks, on possède la partie', async () => {
    vi.stubGlobal('navigator', {});
    const c = await webPlatform().claim(() => {});
    expect(c.owned).toBe(true);
    await c.take();
    c.release();
  });
  it('le second est refusé, puis reprend après que le premier a été prévenu', async () => {
    const locks = fakeLocks();
    vi.stubGlobal('navigator', { locks });
    vi.stubGlobal('BroadcastChannel', fakeChannels());
    const log: string[] = [];
    const a = await webPlatform().claim(() => log.push('a perdu'));
    const b = await webPlatform().claim(() => log.push('b perdu'));
    expect([a.owned, b.owned]).toEqual([true, false]);
    const taking = b.take().then(() => log.push('b joue'));
    await vi.advanceTimersByTimeAsync(200);
    await taking;
    expect(log).toEqual(['a perdu', 'b joue']);
    const back = a.take().then(() => log.push('a joue'));
    await vi.advanceTimersByTimeAsync(200);
    await back;
    expect(log).toEqual(['a perdu', 'b joue', 'b perdu', 'a joue']);
  });
  it('ouvert sous les yeux du joueur, le jeu reprend la partie tout seul ; ouvert en arrière-plan, non', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() });
    vi.stubGlobal('BroadcastChannel', fakeChannels());
    const lost = vi.fn();
    await webPlatform().claim(lost);
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    expect((await webPlatform().claim(() => {})).owned).toBe(false);
    expect(lost).not.toHaveBeenCalled();
    vi.stubGlobal('document', { visibilityState: 'visible' });
    const claiming = webPlatform().claim(() => {});
    await vi.advanceTimersByTimeAsync(200);
    expect((await claiming).owned).toBe(true);
    expect(lost).toHaveBeenCalledOnce();
  });
  it('premier onglet gelé : le verrou est volé après une seconde, et il l’apprend', async () => {
    const locks = fakeLocks();
    vi.stubGlobal('navigator', { locks });
    vi.stubGlobal('BroadcastChannel', undefined);
    const lost = vi.fn();
    await webPlatform().claim(lost);
    const b = await webPlatform().claim(() => {});
    const taking = b.take();
    await vi.advanceTimersByTimeAsync(1_100);
    await taking;
    expect(lost).toHaveBeenCalledTimes(1);
  });
  it('release libère le verrou sans appeler onLost', async () => {
    const locks = fakeLocks();
    vi.stubGlobal('navigator', { locks });
    vi.stubGlobal('BroadcastChannel', fakeChannels());
    const lost = vi.fn();
    const a = await webPlatform().claim(lost);
    a.release();
    await vi.advanceTimersByTimeAsync(10);
    expect(locks.held()).toBe(false);
    expect(lost).not.toHaveBeenCalled();
  });
});

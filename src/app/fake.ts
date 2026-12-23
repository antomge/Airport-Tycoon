/** Fausse plateforme pour les tests : mémoire, horloge et minuteries à la main, verrou partagé. */
import type { KeyValue, Platform } from '../platform/types.ts';

/** Écrite par la version 1 du jeu. Ne jamais la modifier : elle représente les parties déjà en cours. */
export const V1 = '{"sum":298032676,"data":{"v":1,"savedAt":1797999000000,"state":{"airport":"aerodrome","cash":6616.25,"levels":{"checkin":32,"baggage":27,"gate":51,"vending":2,"tourism":40},"earnedHere":47500,"earnedTotal":47500,"pax":21000,"flights":900,"playedSec":3100,"lastSeen":1797999000000,"tutorialStep":5},"settings":{"lang":"fr","reducedMotion":false,"eco":false}}}';

export function memory() {
  const data = new Map<string, string>();
  const fail = { get: false, set: false };
  const writes: string[] = [];
  const kv: KeyValue = {
    async get(k) { if (fail.get) throw new Error('lecture refusée'); return data.get(k) ?? null; },
    async set(k, v) { if (fail.set) throw new Error('quota'); writes.push(k); data.set(k, v); },
    async remove(k) { data.delete(k); },
  };
  return { kv, data, fail, writes };
}

/** Verrou commun à plusieurs onglets. `polite` : l'ancien est prévenu avant que le nouveau lise. */
export function lockRoom(polite = true) {
  let holder: { onLost: () => void } | null = null;
  return {
    holder: () => holder,
    async claim(onLost: () => void) {
      const me = { onLost };
      const owned = holder === null;
      if (owned) holder = me;
      return {
        owned,
        async take() {
          const old = holder;
          holder = me;
          if (old && old !== me && polite) { old.onLost(); await flush(); }
        },
        release() { if (holder === me) holder = null; },
      };
    },
  };
}

export async function flush() { for (let i = 0; i < 100; i++) await null; }

export function fakePlatform(mem = memory(), room = lockRoom(), start = 1_000_000_000) {
  const clock = { t: start };
  const timers = new Set<{ ms: number; acc: number; fn: () => void }>();
  const pause = new Set<() => void>(), resume = new Set<() => void>();
  const listen = (set: Set<() => void>, fn: () => void) => { set.add(fn); return () => void set.delete(fn); };
  async function run(ms: number) {
    for (let done = 0; done < ms; done += 100) {
      clock.t += 100;
      for (const timer of [...timers]) {
        timer.acc += 100;
        if (timer.acc >= timer.ms) { timer.acc = 0; timer.fn(); }
      }
      await flush();
    }
  }
  const platform: Platform = {
    storage: mem.kv,
    now: () => clock.t,
    language: () => 'fr',
    prefersReducedMotion: () => true,
    onPause: (fn) => listen(pause, fn),
    onResume: (fn) => listen(resume, fn),
    every(ms, fn) { const timer = { ms, acc: 0, fn }; timers.add(timer); return () => void timers.delete(timer); },
    claim: (onLost) => room.claim(onLost),
  };
  return {
    platform, mem, room, clock, timers,
    /** le temps passe, jeu éveillé : les minuteries tournent par pas de 100 ms */
    run,
    /** la machine dort : l'horloge saute, puis la boucle reprend une fois */
    async sleep(ms: number) { clock.t += ms; await run(100); },
    pause() { for (const fn of [...pause]) fn(); },
    resume() { for (const fn of [...resume]) fn(); },
  };
}

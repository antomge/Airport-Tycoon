/** Fausse plateforme pour les tests : mémoire, horloge et minuteries à la main, verrou partagé. */
import type { KeyValue, Platform } from '../platform/types.ts';

/** Écrite par la version 1 du jeu. Ne jamais la modifier : elle représente les parties déjà en cours. */
export const V1 = '{"sum":298032676,"data":{"v":1,"savedAt":1797999000000,"state":{"airport":"aerodrome","cash":6616.25,"levels":{"checkin":32,"baggage":27,"gate":51,"vending":2,"tourism":40},"earnedHere":47500,"earnedTotal":47500,"pax":21000,"flights":900,"playedSec":3100,"lastSeen":1797999000000,"tutorialStep":5},"settings":{"lang":"fr","reducedMotion":false,"eco":false}}}';

/** Écrite par la version 2, au national, avec une équipe, un bagage coincé et un rush. Ne jamais la modifier. */
export const V2 = '{"sum":2060255268,"data":{"v":2,"savedAt":1798000000000,"state":{"airport":"national","cash":221101728103.3357,"levels":{"parking":17,"checkin":16,"baggage":12,"security":15,"gate":12,"carousel":15,"vending":10,"coffee":0,"press":0,"cafe":0,"souvenirs":0,"tourism":13,"turboprop":10,"jet":0},"earnedHere":872090983333.3287,"earnedTotal":917324715452.5427,"pax":4171887.5333333365,"flights":326.12499999999784,"playedSec":4907,"lastSeen":1798000000000,"tutorialStep":5,"team":{"services":8,"shops":7,"runway":7},"event":{"kind":"bag","left":14.931748630912864},"nextEvent":62.5562552747113,"rush":12.5,"seed":91491940},"settings":{"lang":"fr","reducedMotion":false,"eco":false}}}';

/** Écrite par la version 3, au national après un Envol, avec missions, étoiles, décorations et un boost en cours. Ne jamais la modifier. */
export const V3 = '{"sum":4268313129,"data":{"v":3,"savedAt":1798050000000,"state":{"airport":"national","cash":1042279756986858800,"levels":{"parking":107,"checkin":100,"baggage":100,"security":100,"gate":100,"carousel":111,"vending":69,"coffee":50,"press":25,"cafe":2,"souvenirs":0,"tourism":50,"turboprop":53,"jet":50},"earnedHere":1143075402685045900,"earnedTotal":4.561424548677853e+26,"pax":143243036190.93335,"flights":34991.59999999988,"playedSec":8644,"lastSeen":1798050000000,"tutorialStep":7,"team":{"services":19,"shops":19,"runway":14},"event":null,"nextEvent":68.0062939450174,"rush":30,"seed":286556422,"wings":26,"miles":359,"boost":1830.5,"earnedRun":1143076348486463700,"missions":[{"kind":"buy","from":4987,"target":75,"miles":3},{"kind":"events","from":89,"target":6,"miles":4},{"kind":"earn","from":1142564513889384700,"target":3000000000000000000,"miles":3}],"daily":{"day":4,"count":4},"decor":{"owned":["sunset","forest"],"livery":"sunset","style":"forest"},"stats":{"bought":5065,"milestones":200,"vip":17,"rush":32,"bag":46,"takeoffs":1,"airports":4,"service":171,"shops":7,"team":109},"stars":{"pax":2,"flights":2,"earned":2,"airports":2,"vip":1,"bag":1,"rush":1,"service":2,"shops":3,"team":0,"takeoffs":1}},"settings":{"lang":"fr","reducedMotion":false,"eco":false}}}';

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
    today: () => Math.floor(clock.t / 86_400_000),
    language: () => 'fr',
    device: () => 'PC',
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

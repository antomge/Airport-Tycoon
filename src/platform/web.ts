/** Le navigateur : localStorage, visibilité de la page et un verrou pour ne jouer que dans un onglet. */
import type { KeyValue, Platform } from './types.ts';

/** délai laissé à l'autre onglet pour répondre avant de lui prendre le verrou */
const ANSWER_MS = 1000;
/** délai entre la dernière écriture de l'ancien onglet et la lecture du nouveau */
const HANDOVER_MS = 50;

async function claim(name: string, onLost: () => void): ReturnType<Platform['claim']> {
  const locks = globalThis.navigator?.locks;
  if (!locks) return { owned: true, take: async () => {}, release: () => {} };

  let free: (() => void) | null = null;
  let channel: BroadcastChannel | null = null;
  let answered: (() => void) | null = null;

  /** true si le verrou est obtenu ; il est alors gardé jusqu'à `free()`. */
  const hold = (options: LockOptions) => new Promise<boolean>((resolve) => {
    let held = false;
    locks.request(name, options, (lock) => {
      if (!lock) return resolve(false);
      held = true;
      listen();
      resolve(true);
      return new Promise<void>((done) => { free = () => { free = null; done(); }; });
    }).catch(() => {
      // Refus avant de l'avoir : API inutilisable, on joue. Après : un autre onglet l'a volé.
      if (!held) return resolve(true);
      free = null;
      onLost();
    });
  });

  function listen() {
    if (channel || typeof BroadcastChannel !== 'function') return;
    channel = new BroadcastChannel(name);
    channel.onmessage = (e: MessageEvent<unknown>) => {
      if (e.data === 'released') answered?.();
      if (e.data !== 'take' || !free) return;
      onLost();
      setTimeout(() => {
        free?.();
        channel?.postMessage('released');
      }, HANDOVER_MS);
    };
  }

  /** Demande poliment à l'onglet qui joue d'enregistrer et de rendre la main. */
  const ask = () => new Promise<boolean>((resolve) => {
    listen();
    if (!channel) { setTimeout(() => resolve(false), ANSWER_MS); return; }
    const timer = setTimeout(() => resolve(false), ANSWER_MS);
    answered = () => { answered = null; clearTimeout(timer); resolve(true); };
    channel.postMessage('take');
  });

  async function take(): Promise<boolean> {
    if (free || await hold({ ifAvailable: true })) return true;
    if (await ask() && await hold({ ifAvailable: true })) return true;
    return hold({ steal: true });
  }

  return {
    // L'endroit où le joueur vient d'ouvrir le jeu gagne. Un onglet rouvert en arrière-plan, lui, ne prend rien.
    owned: await hold({ ifAvailable: true }) || (globalThis.document?.visibilityState === 'visible' && await take()),
    async take() { await take(); },
    release() {
      free?.();
    },
  };
}

const browser: KeyValue = {
  // Le corps d'une fonction async s'exécute tout de suite : l'écriture est faite avant le retour.
  async get(k) { return localStorage.getItem(k); },
  async set(k, v) { localStorage.setItem(k, v); },
  async remove(k) { localStorage.removeItem(k); },
};

/** `game` : nom de la partie. Deux noms différents ne partagent ni sauvegarde ni verrou. `store` : où elle est rangée. */
export function webPlatform(game = 'airport-tycoon', store = browser): Platform {
  const key = (k: string) => (game === 'airport-tycoon' ? k : `${game}/${k}`);
  return {
    storage: { get: (k) => store.get(key(k)), set: (k, v) => store.set(key(k), v), remove: (k) => store.remove(key(k)) },
    now: () => Date.now(),
    today: () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000),
    language: () => (globalThis.navigator?.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en'),
    device() {
      const { userAgent = '', maxTouchPoints = 0 } = globalThis.navigator ?? {};
      // un iPad se présente comme un Mac, mais son écran se touche
      if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iPad';
      return /iPhone/.test(userAgent) ? 'iPhone' : /Android/.test(userAgent) ? 'Android' : /Macintosh/.test(userAgent) ? 'Mac' : 'PC';
    },
    prefersReducedMotion: () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    onPause(fn) {
      const hidden = () => { if (document.visibilityState === 'hidden') fn(); };
      document.addEventListener('visibilitychange', hidden);
      window.addEventListener('pagehide', fn);
      hidden();
      return () => {
        document.removeEventListener('visibilitychange', hidden);
        window.removeEventListener('pagehide', fn);
      };
    },
    onResume(fn) {
      const visible = () => { if (document.visibilityState === 'visible') fn(); };
      document.addEventListener('visibilitychange', visible);
      window.addEventListener('pageshow', fn);
      return () => {
        document.removeEventListener('visibilitychange', visible);
        window.removeEventListener('pageshow', fn);
      };
    },
    every(ms, fn) {
      const timer = setInterval(fn, ms);
      return () => clearInterval(timer);
    },
    claim: (onLost) => claim(game, onLost),
  };
}

/** Les pubs du jeu en ligne : le système de Google pour les jeux web. Chargé au premier toucher d'un bouton « pub », jamais avant. */
import type { End, Screen } from '../app/ads.ts';

/** la valeur de la balise `pubs` sur les adresses d'essai : de fausses pubs, sans compte */
export const TRIAL = 'essai';
/** identifiant d'exemple de la documentation de Google */
const SAMPLE = 'ca-pub-123456789';
const SOURCE = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

/** https://developers.google.com/ad-placement/apis/adbreak */
interface Break {
  type: 'reward';
  name: string;
  beforeReward(show: () => void): void;
  adViewed(): void;
  adDismissed(): void;
  /** toujours appelé, en dernier, même sans pub */
  adBreakDone(info: { breakStatus: string }): void;
}
interface Config { preloadAdBreaks: 'on'; sound: 'on'; onReady(): void }
interface Google {
  adsbygoogle?: { push(o: Break | Config): void };
  /** la fenêtre d'accord européenne : https://developers.google.com/funding-choices/fc-api-docs */
  googlefc?: { callbackQueue?: { push(fn: () => void): void }; showRevocationMessage?: () => void };
}

export function webAds(client: string, patience = 12_000): Screen {
  const google = globalThis as unknown as Google;
  let ready: Promise<void> | null = null;
  const late = (ms: number, why: string) => new Promise<never>((_, no) => { setTimeout(() => no(new Error(why)), ms); });

  function load(): Promise<void> {
    ready ??= new Promise<void>((ok, no) => {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      if (client === TRIAL) script.dataset.adbreakTest = 'on';
      script.src = `${SOURCE}?client=${client === TRIAL ? SAMPLE : client}`;
      // hors ligne, ou bloqué par le navigateur : le prochain toucher réessaiera
      script.onerror = () => { script.remove(); ready = null; no(new Error('programme de Google injoignable')); };
      google.adsbygoogle ??= [] as unknown as { push(o: Break | Config): void };
      document.head.append(script);
      google.adsbygoogle.push({ preloadAdBreaks: 'on', sound: 'on', onReady: ok });
    });
    return Promise.race([ready, late(patience, 'Google ne répond pas')]);
  }

  /** la pub prête : la montrer, puis savoir comment elle s'est terminée */
  let prepared: { show(): void; done: Promise<End> } | null = null;
  return {
    async ready() {
      if (prepared) return null;
      await load();
      return new Promise((ok) => {
        let end: End = 'none', finish: (end: End) => void = () => {};
        const done = new Promise<End>((yes) => { finish = yes; }), timer = setTimeout(() => ok('aucune pub à temps'), patience);
        google.adsbygoogle!.push({
          type: 'reward', name: 'bonus',
          // même en retard, elle servira au prochain toucher
          beforeReward(show) { clearTimeout(timer); prepared = { show, done }; ok(null); },
          adViewed() { end = 'seen'; },
          adDismissed() { end = 'left'; },
          adBreakDone({ breakStatus }) { clearTimeout(timer); prepared = null; finish(end); ok(breakStatus); },
        });
      });
    },
    async show() {
      const ad = prepared;
      prepared = null;
      if (!ad) return 'none';
      ad.show();
      return ad.done;
    },
    async choices() {
      await load();
      const { googlefc } = google, again = googlefc?.showRevocationMessage;
      if (!again || !googlefc.callbackQueue) return false;
      googlefc.callbackQueue.push(again);
      return true;
    },
  };
}

/** La seule porte vers les pubs : le joueur en demande une, elle se joue, et le bonus arrive ici, que la fenêtre soit encore ouverte ou non. */
import type { Store } from './types.ts';

/** 'seen' : regardée jusqu'au bout ; 'left' : quittée avant la fin ; 'none' : aucune pub à montrer */
export type End = 'seen' | 'left' | 'none';
/** celui qui sait montrer une pub : le téléphone (src/platform/phone.ts) ou la page (src/platform/web-ads.ts) */
export interface Screen {
  /** va chercher une pub, après l'accord du joueur là où la loi le demande ; null quand elle est prête, sinon la raison */
  ready(): Promise<string | null>;
  /** montre celle qui est prête */
  show(): Promise<End>;
  /** rouvre le choix fait sur les pubs ; faux s'il n'y a rien à choisir */
  choices(): Promise<boolean>;
}
export type Reward = 'boost' | 'double';
export interface Ads {
  /** `wanted` : le joueur attend-il toujours ? Une pub prête trop tard ne s'impose pas. `cash` : argent reçu tout de suite */
  earn(reward: Reward, wanted?: () => boolean): Promise<{ end: End; cash: number }>;
  choices(): Promise<boolean>;
}

/** `hush` : coupe le son du jeu tant que la pub parle */
export function createAds(screen: Screen, store: Store, hush: (on: boolean) => void): Ads {
  let busy = false;
  return {
    async earn(reward, wanted = () => true) {
      if (busy) return { end: 'none', cash: 0 };
      busy = true;
      try {
        const why = await screen.ready();
        if (why !== null) console.warn('Pas de pub :', why);
        if (why !== null || !wanted()) return { end: 'none', cash: 0 };
        store.hold(true);
        hush(true);
        const end = await screen.show();
        if (end !== 'seen') return { end, cash: 0 };
        return { end, cash: reward === 'double' ? store.adDouble() ?? 0 : (store.adBoost(), 0) };
      } catch (e) {
        console.warn('Pas de pub :', e);
        return { end: 'none', cash: 0 };
      } finally {
        busy = false;
        store.hold(false);
        hush(false);
      }
    },
    choices: () => screen.choices().catch(() => false),
  };
}

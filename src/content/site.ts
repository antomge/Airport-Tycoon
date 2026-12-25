/** Le jeu en ligne, et ses pages à lire (site-pages.ts). Le lien est complet : l'application et la version PC n'ont pas ces pages sous la main. */
export const SITE = 'https://airport-tycoon.petit-tarmac.workers.dev';
export const PRIVACY = { fr: 'confidentialite', en: 'privacy' } as const;
export const REMOVAL = { fr: 'supprimer-mon-compte', en: 'delete-account' } as const;
/** les conditions : Google Play les demandera le jour où le jeu gagnera de l'argent */
export const TERMS = { fr: 'conditions', en: 'terms' } as const;
/** où mène public/trop-vieux.js */
export const UPDATE = { fr: 'mise-a-jour', en: 'update' } as const;
/** Adresse e-mail publique du jeu, faite pour lui par le joueur : tout le monde la voit. */
export const CONTACT = 'pocket.tarmac@gmail.com';
/** la fiche du jeu, que le téléphone ouvre dans Google Play */
const app = (id: string) => `https://play.google.com/store/apps/details?id=${id}`;
export const GOOGLE_PLAY = app('com.pockettarmac.game');
/** ce qui affiche les pages dans une application : Chrome jusqu'à Android 9, un outil à part depuis */
export const ENGINES = { chrome: app('com.android.chrome'), webview: app('com.google.android.webview') } as const;

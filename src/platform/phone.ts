/** L'application pour téléphone : ce qu'elle offre en plus d'un navigateur. Chargé seulement quand le jeu tourne dedans. */
import { App } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { KeyValue } from './types.ts';

/** voir android/app/src/main/java/com/pockettarmac/game/GooglePlugin.java */
interface Google { signIn(o: { client: string; nonce: string }): Promise<{ token: string | null; why?: string }> }
const Google = registerPlugin<Google>('Google');
/** voir OpeningPlugin.java, à côté */
const Opening = registerPlugin<{ done(): Promise<void> }>('Opening');

/** Rangé par Android avec l'application : la mémoire d'une page, elle, peut disparaître quand le téléphone manque de place. */
export const storage: KeyValue = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
  remove: (key) => Preferences.remove({ key }),
};

/** La feuille de Google, par-dessus le jeu. null : le joueur renonce. */
export async function google(client: string, nonce: string): Promise<string | null> {
  const { token, why } = await Google.signIn({ client, nonce });
  // une clé d'application mal réglée chez Google se présente aussi comme un renoncement
  if (!token) console.warn('Connexion interrompue :', why);
  return token;
}

/** Le jeu est prêt : l'icône d'ouverture peut s'effacer, une fois l'image vraiment à l'écran. */
export const opened = (): void => { requestAnimationFrame(() => requestAnimationFrame(() => void Opening.done().catch(() => {}))); };

/** Le bouton retour : ferme la fenêtre ouverte, si elle se ferme. Sans fenêtre, le jeu passe derrière et reste ouvert. */
export function onBack(): void {
  void App.addListener('backButton', () => {
    const open = document.querySelector('[role=dialog]');
    if (open) open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    else void App.minimizeApp();
  });
}

/** L'application pour téléphone : ce qu'elle offre en plus d'un navigateur. Chargé seulement quand le jeu tourne dedans. */
import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import type { End, Screen } from '../app/ads.ts';
import type { Hands } from '../app/pocket.ts';
import { GOOGLE_PLAY } from '../content/site.ts';
import type { KeyValue } from './types.ts';

/** voir android/app/src/main/java/com/pockettarmac/game/GooglePlugin.java */
interface Google { signIn(o: { client: string; nonce: string }): Promise<{ token: string | null; why?: string }> }
const Google = registerPlugin<Google>('Google');
/** voir OpeningPlugin.java, à côté */
const Opening = registerPlugin<{ done(): Promise<void> }>('Opening');

/** voir HapticPlugin.java, à côté */
const Haptic = registerPlugin<{ play(o: { force: string }): Promise<void> }>('Haptic');

/** voir android/app/src/avec : cette pièce n'est que dans l'application fabriquée avec des pubs */
const Ads = registerPlugin<{ ready(): Promise<{ why: string | null }>; show(): Promise<{ end: End }>; choices(): Promise<{ shown: boolean }> }>('Ads');
export const ads: Screen | null = Capacitor.isPluginAvailable('Ads') ? { ready: async () => (await Ads.ready()).why, show: async () => (await Ads.show()).end, choices: async () => (await Ads.choices()).shown } : null;

/** un seul message, toujours le même numéro : le suivant remplace le précédent */
const MESSAGE = { id: 1 }, CHANNEL = 'caisse';
export const hands: Hands = {
  buzz(force) { void Haptic.play({ force }).catch(() => {}); },
  async ring(at, title, text, topic) {
    // Android range les messages par sujet, et le joueur peut couper chacun dans ses réglages
    await LocalNotifications.createChannel({ id: CHANNEL, name: topic, importance: 3 });
    await LocalNotifications.schedule({ notifications: [{ ...MESSAGE, title, body: text, channelId: CHANNEL, isExactNotification: false, schedule: { at: new Date(at), allowWhileIdle: true } }] });
  },
  async hush() {
    await LocalNotifications.cancel({ notifications: [MESSAGE] });
    await LocalNotifications.removeAllDeliveredNotifications();
  },
  allowed: async () => (await LocalNotifications.checkPermissions()).display === 'granted',
  ask: async () => (await LocalNotifications.requestPermissions()).display === 'granted',
  // une adresse d'ailleurs ne remplace pas le jeu : Android l'ouvre avec l'application qui convient
  update() { window.open(GOOGLE_PLAY, '_blank'); },
};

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

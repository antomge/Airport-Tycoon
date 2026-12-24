/** Le vrai serveur des comptes. Chargé seulement quand on se connecte ou qu'on l'est déjà : voir main.ts. */
import { AuthClient, isAuthRetryableFetchError } from '@supabase/auth-js';
import type { Desktop, Words } from '../platform/desktop.ts';
import type { KeyValue } from '../platform/types.ts';
import { SESSION_KEY } from './project.ts';
import type { Remote, Server, Shelved, Written } from './types.ts';

const PATIENCE_MS = 15_000;
/** le temps que la page de Google remplace le jeu */
const LEAVE_MS = 5_000;

export interface Options {
  url: string;
  key: string;
  storage: KeyValue;
  /** adresse où Google ramène le joueur */
  home: string;
  /** code reçu au retour de Google, à échanger une seule fois */
  code?: string | null;
  /** quitte le jeu pour cette adresse */
  go?(url: string): void;
  /** application Android : demande à Google un jeton marqué de cette empreinte ; null si le joueur renonce */
  google?: ((nonce: string) => Promise<string | null>) | null;
  /** version PC : la page de Google s'ouvre dans le navigateur du joueur, et `home` ne sert pas */
  desktop?: Desktop | null;
  /** ce que ce navigateur affiche à la fin */
  words?: () => Words;
  fetch?: typeof fetch;
  /** au-delà, une connexion à rafraîchir attendra le prochain essai */
  refreshMs?: number;
}

const hex = (bytes: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');

export function supabaseServer({ url, key, storage, home, code, google, desktop, words, go = (to) => location.assign(to), fetch: send = (...a) => fetch(...a), refreshMs = 8_000 }: Options): Server {
  // un réseau qui ne répond pas vaut une panne : sinon l'échange attendrait sans fin
  const request: typeof fetch = (to, init) => send(to, { signal: AbortSignal.timeout(PATIENCE_MS), ...init });
  const auth = new AuthClient({
    url: `${url}/auth/v1`, headers: { apikey: key }, fetch: request, storageKey: SESSION_KEY, flowType: 'pkce',
    storage: { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.remove(k) },
    // le jeu lit lui-même l'adresse de retour, et rafraîchit la connexion au moment d'un échange
    detectSessionInUrl: false, autoRefreshToken: false, persistSession: true,
  });

  /** La connexion en cours. Une panne de réseau rejette ; null veut dire déconnecté pour de bon. */
  async function session() {
    if (code) {
      // il ne sert qu'une fois, même si le réseau coupe : le joueur touchera de nouveau le bouton
      const once = code;
      code = null;
      const { error } = await auth.exchangeCodeForSession(once);
      if (isAuthRetryableFetchError(error)) throw error;
    }
    // sans réseau, la bibliothèque insiste près de trente secondes ; elle peut finir sans nous
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('réseau trop lent')), refreshMs); });
    const { data, error } = await Promise.race([auth.getSession(), late]).finally(() => clearTimeout(timer));
    if (isAuthRetryableFetchError(error)) throw error;
    return data.session;
  }

  async function call<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
    const now = await session();
    if (!now) throw new Error('pas connecté');
    const answer = await request(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST', body: JSON.stringify(body),
      // le dernier envoi part quand le joueur ferme le jeu : il doit survivre à la page
      keepalive: true,
      headers: { apikey: key, Authorization: `Bearer ${now.access_token}`, 'Content-Type': 'application/json' },
    });
    const text = await answer.text();
    if (!answer.ok) throw new Error(`${name} : ${answer.status} ${text.slice(0, 300)}`);
    return (text ? JSON.parse(text) : null) as T;
  }
  const put = (name: string) => (save: string, base: number, device: string, stamp: string) =>
    call<Written>(name, { p_save: save, p_base: base, p_device: device, p_stamp: stamp });

  return {
    async player() {
      const now = await session();
      return now && { id: now.user.id, email: now.user.email ?? '' };
    },
    ...(desktop && { outside: { cancel: () => desktop.cancel() } }),
    async signIn() {
      if (google) {
        // Google ne voit que l'empreinte ; Supabase reçoit l'original : un jeton volé ailleurs ne sert à rien
        const nonce = hex(crypto.getRandomValues(new Uint8Array(32))), token = await google(hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))));
        if (!token) return;
        const { error } = await auth.signInWithIdToken({ provider: 'google', token, nonce });
        if (error) throw error;
        return;
      }
      const redirectTo = desktop ? await desktop.listen(words!()) : home;
      const { data, error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
      if (error) throw error;
      if (desktop) {
        const back = await desktop.open(data.url);
        if (back === 'refused') throw new Error('connexion refusée');
        if (back !== 'cancelled') code = back.code;
        return;
      }
      go(data.url);
      await new Promise((ok) => setTimeout(ok, LEAVE_MS));
    },
    // cet appareil seulement, et même sans réseau
    async signOut() { await auth.signOut({ scope: 'local' }); },
    read: () => call<Remote | null>('read_save'),
    write: put('write_save'),
    replace: put('replace_save'),
    shelve: (save, device) => call<boolean>('shelve_save', { p_save: save, p_device: device }),
    shelved: () => call<Shelved[]>('shelved_saves'),
    async remove() { await call('delete_account'); },
  };
}

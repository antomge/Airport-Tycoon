/** Un faux Supabase pour les tests : la page de Google, les connexions et les fonctions de la base, derrière de simples requêtes. */
import type { fakeAccounts } from './fake.ts';
import type { Player, Server } from './types.ts';

export interface Answer { status: number; body?: unknown; to?: string }
const text = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

export function fakeSupabase(accounts: ReturnType<typeof fakeAccounts>, o: { key: string; now?: () => number; hours?: number }) {
  const now = o.now ?? Date.now, seconds = (o.hours ?? 1) * 3600;
  let n = 0;
  const codes = new Map<string, { who: Player; challenge: string }>(), tokens = new Map<string, { who: Player; until: number }>(), refresh = new Map<string, Player>();
  const log: string[] = [];
  /** qui se connecte sur la page de Google ; null : le joueur refuse */
  const google: { who: Player | null } = { who: null };

  function session(who: Player) {
    const id = ++n, access_token = `acces.${id}.x`, refresh_token = `suite-${id}`, at = Math.floor(now() / 1000) + seconds;
    tokens.set(access_token, { who, until: at });
    refresh.set(refresh_token, who);
    return { access_token, refresh_token, token_type: 'bearer', expires_in: seconds, expires_at: at, user: { id: who.id, aud: 'authenticated', email: who.email, app_metadata: {}, user_metadata: { full_name: 'Nom Privé' }, created_at: '' } };
  }

  /** le jeton que l'application Android reçoit de Google, marqué de l'empreinte demandée */
  const idToken = (who: Player, nonce: string) => `google.${btoa(JSON.stringify({ id: who.id, nonce }))}`;

  async function handle(method: string, address: string, headers: Record<string, string>, raw: string | null): Promise<Answer> {
    const url = new URL(address), path = url.pathname, q = url.searchParams, body = (raw ? JSON.parse(raw) : {}) as Record<string, never>;
    log.push(`${method} ${path}`);
    if (path === '/auth/v1/authorize') {
      const home = new URL(q.get('redirect_to')!);
      if (!google.who || q.get('provider') !== 'google') { home.searchParams.set('error', 'access_denied'); return { status: 302, to: home.href }; }
      const code = `code-${++n}`;
      codes.set(code, { who: google.who, challenge: q.get('code_challenge')! });
      home.searchParams.set('code', code);
      return { status: 302, to: home.href };
    }
    if (headers.apikey !== o.key) return { status: 401, body: { message: 'clé absente' } };
    if (path === '/auth/v1/token' && q.get('grant_type') === 'pkce') {
      const known = codes.get(body['auth_code']!);
      codes.delete(body['auth_code']!);
      if (!known || text(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body['code_verifier']))) !== known.challenge) return { status: 400, body: { code: 'bad_code_verifier', message: 'code refusé' } };
      return { status: 200, body: session(known.who) };
    }
    if (path === '/auth/v1/token' && q.get('grant_type') === 'id_token') {
      const token = JSON.parse(atob(String(body['id_token']).replace('google.', ''))) as { id: string; nonce: string }, who = google.who?.id === token.id ? google.who : null;
      const print = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body['nonce'])))].map((b) => b.toString(16).padStart(2, '0')).join('');
      return who && body['provider'] === 'google' && print === token.nonce ? { status: 200, body: session(who) } : { status: 400, body: { code: 'bad_jwt', message: 'Nonces mismatch' } };
    }
    if (path === '/auth/v1/token') {
      const who = refresh.get(body['refresh_token']!);
      refresh.delete(body['refresh_token']!);
      return who && accounts.all.has(who.id) ? { status: 200, body: session(who) } : { status: 400, body: { code: 'refresh_token_not_found', message: 'Invalid Refresh Token' } };
    }
    if (path === '/auth/v1/logout') return { status: 204 };
    const token = tokens.get((headers.authorization ?? '').replace('Bearer ', ''));
    if (!token || token.until * 1000 < now()) return { status: 401, body: { message: 'JWT expired' } };
    const server: Server = accounts.device(token.who), a = body as unknown as { p_save: string; p_base: number; p_device: string; p_stamp: string };
    try {
      switch (path) {
        case '/rest/v1/rpc/read_save': return { status: 200, body: await server.read() };
        case '/rest/v1/rpc/write_save': return { status: 200, body: await server.write(a.p_save, a.p_base, a.p_device, a.p_stamp) };
        case '/rest/v1/rpc/replace_save': return { status: 200, body: await server.replace(a.p_save, a.p_base, a.p_device, a.p_stamp) };
        case '/rest/v1/rpc/shelve_save': return { status: 200, body: await server.shelve(a.p_save, a.p_device) };
        case '/rest/v1/rpc/shelved_saves': return { status: 200, body: await server.shelved() };
        case '/rest/v1/rpc/delete_account': await server.remove(); return { status: 204 };
      }
    } catch { return { status: 409, body: { message: 'refus de la base' } }; }
    return { status: 404, body: { message: 'inconnu' } };
  }
  return { handle, log, google, idToken };
}

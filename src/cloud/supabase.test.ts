import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { memory, V3 } from '../app/fake.ts';
import { decode, encode } from '../app/save.ts';
import type { Back, Desktop } from '../platform/desktop.ts';
import { fakeAccounts } from './fake.ts';
import { fakeSupabase } from './fake-supabase.ts';
import { PROJECT, SESSION_KEY } from './project.ts';
import { supabaseServer, type Options } from './supabase.ts';

const URL_ = 'https://projet.example', KEY = 'cle-publique', HOME = 'https://jeu.example/?compte';
const file = (cash: number) => { const f = decode(V3)!; return encode({ ...f, savedAt: Date.now(), state: { ...f.state, cash, lastSeen: Date.now() } }); };

/** Un navigateur : son stockage, et les pages qu'il ouvre. */
function browser() {
  const accounts = fakeAccounts(), me = accounts.join('ana@example.com'), base = fakeSupabase(accounts, { key: KEY }), mem = memory();
  const net = { down: false, opened: null as string | null };
  base.google.who = me;
  const send = (async (to: string | URL | Request, init: RequestInit = {}) => {
    if (net.down) throw new TypeError('Failed to fetch');
    const a = await base.handle(init.method ?? 'GET', String(to), Object.fromEntries(new Headers(init.headers)), (init.body as string | undefined) ?? null);
    return new Response(a.body === undefined ? null : JSON.stringify(a.body), { status: a.status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  const open = (code: string | null = null, more: Partial<Options> = {}) => supabaseServer({ url: URL_, key: KEY, storage: mem.kv, home: HOME, code, go: (to) => { net.opened = to; }, fetch: send, refreshMs: 300, ...more });
  /** passe par la page de Google et rend l'adresse de retour */
  async function google() {
    void open().signIn();
    await expect.poll(() => net.opened).not.toBeNull();
    const { to } = await base.handle('GET', net.opened!, {}, null);
    net.opened = null;
    return new URL(to!);
  }
  return { accounts, me, base, mem, net, open, google };
}

test('l’aller-retour par Google connecte, et la connexion survit à une fermeture', async () => {
  const b = browser(), home = await b.google();
  expect(home.href).toMatch(/^https:\/\/jeu\.example\/\?compte=&code=/);
  const server = b.open(home.searchParams.get('code'));
  expect(await server.player()).toEqual(b.me);
  expect(await b.open().player()).toEqual(b.me);
  // un code ne sert qu'une fois, sans déconnecter pour autant
  expect(await b.open(home.searchParams.get('code')).player()).toEqual(b.me);
});

describe('version PC : la page de Google s’ouvre dans le navigateur', () => {
  const LOCAL = 'http://127.0.0.1:50123/secret', words = () => ({ lang: 'fr' as const, done: ['', ''] as [string, string], refused: ['', ''] as [string, string] });
  /** le programme : il ouvre l'adresse, et rend ce que Google a répondu */
  function pc(b: ReturnType<typeof browser>, back?: Back) {
    const window: Desktop = {
      listen: async () => LOCAL, cancel() {},
      async open(url) {
        b.net.opened = url;
        if (back) return back;
        const home = new URL((await b.base.handle('GET', url, {}, null)).to!), code = home.searchParams.get('code');
        expect(home.origin + home.pathname).toBe(LOCAL);
        return code ? { code } : 'refused';
      },
    };
    return b.open(null, { desktop: window, words });
  }
  test('connecté sans que le jeu se recharge, et pour de bon', async () => {
    const b = browser(), server = pc(b);
    expect(server.outside).toBeDefined();
    await server.signIn();
    expect(await server.player()).toEqual(b.me);
    expect(await b.open().player()).toEqual(b.me);
  });
  test('refus : une erreur ; renoncement : rien, et on peut recommencer', async () => {
    const b = browser();
    b.base.google.who = null;
    await expect(pc(b).signIn()).rejects.toThrow('refusée');
    const server = pc(b, 'cancelled');
    await server.signIn();
    expect(await server.player()).toBeNull();
    b.base.google.who = b.me;
    const again = pc(b);
    await again.signIn();
    expect(await again.player()).toEqual(b.me);
  });
  test('un code soufflé par une autre page ne connecte personne', async () => {
    const b = browser(), other = browser(), theirs = (await other.google()).searchParams.get('code')!, server = pc(b, { code: theirs });
    await server.signIn();
    expect(await server.player()).toBeNull();
  });
});

describe('application Android : Google répond sans quitter le jeu', () => {
  test('connecté pour de bon, et Google n’a vu que l’empreinte', async () => {
    const b = browser(), seen: string[] = [], server = b.open(null, { google: async (nonce) => { seen.push(nonce); return b.base.idToken(b.me, nonce); } });
    await server.signIn();
    await server.signIn();
    expect(await server.player()).toEqual(b.me);
    expect(await b.open().player()).toEqual(b.me);
    expect(b.net.opened).toBeNull();
    expect(seen[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(seen[1]).not.toBe(seen[0]);
  });
  test('renoncer ne dit rien ; un jeton fait pour une autre demande est refusé', async () => {
    const b = browser(), quiet = b.open(null, { google: async () => null });
    await quiet.signIn();
    expect(await quiet.player()).toBeNull();
    const stolen = b.open(null, { google: async () => b.base.idToken(b.me, 'f'.repeat(64)) });
    await expect(stolen.signIn()).rejects.toThrow();
    expect(await stolen.player()).toBeNull();
  });
});

test('on demande de choisir son compte Google, et la clé du jeu n’est pas dans l’adresse', async () => {
  const b = browser();
  void b.open().signIn();
  await expect.poll(() => b.net.opened).not.toBeNull();
  const url = new URL(b.net.opened!);
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ provider: 'google', prompt: 'select_account', redirect_to: HOME, code_challenge_method: 's256' });
  expect(url.href).not.toContain(KEY);
});

test('refus, code inventé ou périmé : pas connecté, sans erreur', async () => {
  const b = browser();
  b.base.google.who = null;
  const home = await b.google();
  expect(home.searchParams.get('code')).toBeNull();
  expect(await b.open(null).player()).toBeNull();
  expect(await b.open('invente').player()).toBeNull();
});

test('réseau coupé au retour de Google : on le dit, et repasser par Google suffit', async () => {
  const b = browser(), server = b.open((await b.google()).searchParams.get('code'));
  b.net.down = true;
  await expect(server.player()).rejects.toThrow();
  b.net.down = false;
  expect(await server.player()).toBeNull();
  expect(await b.open((await b.google()).searchParams.get('code')).player()).toEqual(b.me);
});

test('chaque appel arrive à la bonne fonction, avec les bonnes valeurs', async () => {
  const b = browser(), s = b.open((await b.google()).searchParams.get('code'));
  expect(await s.read()).toBeNull();
  expect(await s.write(file(1), 0, 'iPhone', randomUUID())).toEqual({ ok: true, rev: 1 });
  expect(await s.write(file(2), 0, 'PC', randomUUID())).toEqual({ ok: false, why: 'behind', rev: 1 });
  expect(await s.replace(file(3), 1, 'PC', randomUUID())).toEqual({ ok: true, rev: 2 });
  expect(await s.shelve(file(4), 'iPad')).toBe(true);
  expect(decode((await s.read())!.save)!.state.cash).toBe(3);
  expect((await s.shelved()).map((k) => [decode(k.save)!.state.cash, k.device])).toEqual([[4, 'iPad'], [1, 'iPhone']]);
  await s.remove();
  expect(b.accounts.all.size).toBe(0);
});

test('connexion expirée : rafraîchie toute seule ; sans réseau, on ne se croit pas déconnecté', async () => {
  const b = browser(), s = b.open((await b.google()).searchParams.get('code'));
  await s.player();
  const old = JSON.parse(b.mem.data.get(SESSION_KEY)!) as { expires_at: number; refresh_token: string };
  const expire = () => b.mem.data.set(SESSION_KEY, JSON.stringify({ ...JSON.parse(b.mem.data.get(SESSION_KEY)!) as object, expires_at: 1000 }));
  expire();
  b.net.down = true;
  await expect(b.open().player()).rejects.toThrow();
  b.net.down = false;
  expect(await b.open().player()).toEqual(b.me);
  expect((JSON.parse(b.mem.data.get(SESSION_KEY)!) as typeof old).refresh_token).not.toBe(old.refresh_token);
  // compte supprimé ailleurs : la connexion ne se rafraîchit plus, l'appareil l'apprend
  b.accounts.all.clear();
  expire();
  expect(await b.open().player()).toBeNull();
});

test('se déconnecter sans réseau efface quand même la connexion de l’appareil', async () => {
  const b = browser(), s = b.open((await b.google()).searchParams.get('code'));
  await s.player();
  b.net.down = true;
  await s.signOut().catch(() => {});
  expect(b.mem.data.has(SESSION_KEY)).toBe(false);
  await expect(s.read()).rejects.toThrow('pas connecté');
});

test('la base refuse ou tombe en panne : l’appel rejette au lieu d’inventer une réponse', async () => {
  const b = browser(), s = b.open((await b.google()).searchParams.get('code'));
  await s.player();
  b.accounts.all.clear();
  await expect(s.shelve(file(1), 'PC')).rejects.toThrow('409');
});

test('en ligne, le navigateur laisse le jeu joindre son projet, et aucun autre serveur', () => {
  const rules = readFileSync('public/_headers', 'utf8');
  expect(rules.match(/connect-src ([^;]+)/)![1]).toBe(`'self' ${PROJECT.url}`);
});

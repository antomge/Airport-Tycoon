import { request } from 'node:http';
import { createRequire } from 'node:module';
import { networkInterfaces } from 'node:os';
import { describe, expect, test } from 'vitest';
import type { Back, Words } from '../src/platform/desktop.ts';

type Waiting = { home: string; result: Promise<Back>; cancel(): void };
const { listen } = createRequire(import.meta.url)('./loopback.cjs') as { listen(words: Words & { icon?: string }, o?: { patience?: number; linger?: number }): Promise<Waiting> };
const WORDS: Words = { lang: 'fr', done: ['C’est fait !', 'Retourne dans <le jeu>.'], refused: ['Annulée', 'Réessaie.'] };
/** une visite, sans suivre les redirections */
const visit = (address: string, o: { method?: string; host?: string } = {}) => new Promise<{ status: number; to?: string; body: string; headers: Record<string, unknown> }>((ok, no) => {
  const q = request(address, { method: o.method ?? 'GET', headers: o.host ? { Host: o.host } : {} }, (a) => { let body = ''; a.setEncoding('utf8').on('data', (d: string) => { body += d; }).on('end', () => ok({ status: a.statusCode!, to: a.headers.location, body, headers: a.headers })); });
  q.on('error', no).end();
});
const open = (o = {}) => listen(WORDS, { linger: 150, ...o });
const pending = async (w: Waiting) => await Promise.race([w.result, new Promise((ok) => setTimeout(() => ok('en attente'), 30))]);

describe('l’adresse de retour sur le PC', () => {
  test('le code arrive au jeu, et ne reste ni à l’écran ni dans l’adresse', async () => {
    const w = await open(), first = await visit(`${w.home}?code=abc-123`);
    expect(await w.result).toEqual({ code: 'abc-123' });
    expect(first).toMatchObject({ status: 303, body: '' });
    expect(first.to).not.toContain('abc-123');
    const last = await visit(new URL(first.to!, w.home).href);
    expect(last.status).toBe(200);
    expect(last.body).toContain('C’est fait !');
    expect(last.body).toContain('Retourne dans &#60;le jeu&#62;.');
    expect(last.body).not.toContain('abc-123');
    expect(last.headers).toMatchObject({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  });

  test('refusée chez Google : le jeu l’apprend, et la page le dit', async () => {
    const w = await open(), { to } = await visit(`${w.home}?error=access_denied`);
    expect(await w.result).toBe('refused');
    expect((await visit(new URL(to!, w.home).href)).body).toContain('Annulée');
  });

  test('seule la première réponse compte', async () => {
    const w = await open();
    await visit(`${w.home}?code=premier`);
    await visit(`${w.home}?code=second`);
    expect(await w.result).toEqual({ code: 'premier' });
  });

  test('une autre adresse, une autre méthode ou un autre nom de site n’obtiennent rien', async () => {
    const w = await open(), { origin, port } = new URL(w.home);
    for (const [to, o] of [[`${origin}/?code=x`, {}], [`${origin}/devine?code=x`, {}], [`${w.home}/fin`, {}], [`${w.home}?code=x`, { method: 'POST' }], [`${w.home}?code=x`, { host: `piege.example:${port}` }]] as const) expect((await visit(to, o)).status, to).toBe(404);
    expect(await pending(w)).toBe('en attente');
    w.cancel();
  });

  test('l’adresse change à chaque fois et ne se devine pas', async () => {
    const [a, b] = [await open(), await open()];
    expect(new URL(a.home).pathname).toMatch(/^\/[0-9a-f]{48}$/);
    expect(new URL(a.home).pathname).not.toBe(new URL(b.home).pathname);
    a.cancel(); b.cancel();
  });

  test('rien n’écoute sur le réseau de la maison', async () => {
    const w = await open(), { port, pathname } = new URL(w.home), outside = Object.values(networkInterfaces()).flat().filter((i) => i && !i.internal && i.family === 'IPv4').map((i) => i!.address);
    for (const ip of outside) await expect(visit(`http://${ip}:${port}${pathname}?code=x`)).rejects.toThrow();
    expect(await pending(w)).toBe('en attente');
    w.cancel();
  });

  test('renoncer ou trop attendre ferme tout', async () => {
    const w = await open(), late = await open({ patience: 40 });
    w.cancel();
    expect(await w.result).toBe('cancelled');
    expect(await late.result).toBe('refused');
    await new Promise((ok) => setTimeout(ok, 300));
    for (const { home } of [w, late]) await expect(visit(home)).rejects.toThrow();
  });
});

import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { decode, encode } from '../app/save.ts';
import { V3 } from '../app/fake.ts';
import { database, pgServer, type Database } from './pg.ts';
import type { Player, Server } from './types.ts';

const HOUR = 3_600_000;
const file = (cash: number, at = Date.now()) => { const f = decode(V3)!; return encode({ ...f, savedAt: at, state: { ...f.state, cash, lastSeen: at } }); };
const count = async (d: Database, table: string) => (await d.db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0]!.n;

let base: Database, ana: Player, bob: Player, a: Server, b: Server;
beforeAll(async () => { base = await database(); });
beforeEach(async () => {
  await base.db.exec('delete from auth.users');
  [ana, bob] = [await base.join('ana@example.com'), await base.join('bob@example.com')];
  [a, b] = [pgServer(base, ana), pgServer(base, bob)];
});

describe('une partie par compte', () => {
  test('ce qui est écrit se relit au caractère près', async () => {
    expect(await a.read()).toBeNull();
    const save = file(1);
    expect(await a.write(save, 0, 'iPhone', randomUUID())).toEqual({ ok: true, rev: 1 });
    const back = (await a.read())!;
    expect(back).toMatchObject({ rev: 1, save, device: 'iPhone' });
    expect(decode(back.save)!.state.cash).toBe(1);
    expect(Math.abs(back.at - Date.now())).toBeLessThan(60_000);
  });

  test('une écriture qui part d’un numéro dépassé est refusée, et rien ne change', async () => {
    await a.write(file(1), 0, 'iPhone', randomUUID());
    await a.write(file(2), 1, 'PC', randomUUID());
    for (const late of [0, 1, 3]) expect(await a.write(file(9), late, 'iPhone', randomUUID())).toEqual({ ok: false, why: 'behind', rev: 2 });
    expect(await a.replace(file(9), 1, 'iPhone', randomUUID())).toEqual({ ok: false, why: 'behind', rev: 2 });
    expect(decode((await a.read())!.save)!.state.cash).toBe(2);
    expect(await a.shelved()).toEqual([]);
  });

  test('sans partie en ligne, un numéro connu est dépassé aussi', async () => {
    expect(await a.write(file(1), 4, 'PC', randomUUID())).toEqual({ ok: false, why: 'behind', rev: 0 });
  });

  test('la même écriture reçue deux fois ne compte qu’une fois', async () => {
    const [one, two] = [randomUUID(), randomUUID()];
    await a.write(file(1), 0, 'PC', one);
    expect(await a.write(file(1), 0, 'PC', one)).toEqual({ ok: true, rev: 1 });
    await a.replace(file(2), 1, 'PC', two);
    expect(await a.replace(file(2), 1, 'PC', two)).toEqual({ ok: true, rev: 2 });
    expect(await a.shelved()).toHaveLength(1);
  });
});

describe('parties refusées', () => {
  test.each([
    ['trop lourde', JSON.stringify({ ...JSON.parse(file(1)), pad: 'x'.repeat(65_000) })],
    ['illisible', '{"sum":1,"data"'], ['vide', ''], ['un nombre', '3'], ['sans partie', '{"sum":1,"data":{}}'],
    ['dates en texte', '{"data":{"v":4,"savedAt":"1","state":{"airport":"a","lastSeen":"1"}}}'],
    ['caractère interdit', '{"data":{"v":4,"savedAt":1,"state":{"airport":"\\u0000","lastSeen":1}}}'],
  ])('%s', async (_, save) => {
    expect(await a.write(save, 0, 'PC', randomUUID())).toEqual({ ok: false, why: 'invalid' });
    expect(await a.shelve(save, 'PC')).toBe(false);
    expect(await a.read()).toBeNull();
  });

  test('horloge avancée de plus d’un jour : refusée ; de quelques heures : acceptée', async () => {
    expect(await a.write(file(1, Date.now() + 25 * HOUR), 0, 'PC', randomUUID())).toEqual({ ok: false, why: 'future' });
    expect(await a.write(file(1, Date.now() + 23 * HOUR), 0, 'PC', randomUUID())).toEqual({ ok: true, rev: 1 });
    expect(await a.shelve(file(1, Date.now() + 25 * HOUR), 'PC')).toBe(true);
  });

  test('une version future du jeu s’enregistre : le serveur n’a pas à la connaître', async () => {
    const save = JSON.stringify({ sum: 0, data: { v: 99, savedAt: 1, state: { airport: 'lune', lastSeen: 1 } } });
    expect(await a.write(save, 0, 'PC', randomUUID())).toEqual({ ok: true, rev: 1 });
  });
});

describe('parties écartées', () => {
  test('remplacer range l’ancienne ; choisir celle du compte range celle de l’appareil', async () => {
    await a.write(file(1), 0, 'iPhone', randomUUID());
    await a.replace(file(2), 1, 'PC', randomUUID());
    await a.shelve(file(3), 'Android');
    expect((await a.shelved()).map((s) => [decode(s.save)!.state.cash, s.device])).toEqual([[3, 'Android'], [1, 'iPhone']]);
  });

  test('gardées 30 jours, pas plus, et dix au plus par joueur', async () => {
    await a.shelve(file(1), 'PC');
    await base.db.exec(`update private.shelved set shelved_at = now() - interval '29 days'`);
    expect(await a.shelved()).toHaveLength(1);
    await base.db.exec(`update private.shelved set shelved_at = now() - interval '31 days'`);
    expect(await a.shelved()).toEqual([]);
    // celle d'un joueur parti s'efface aussi, dès que quelqu'un d'autre écarte une partie
    for (let i = 0; i < 12; i++) await b.shelve(file(i), 'PC');
    expect((await b.shelved()).map((s) => decode(s.save)!.state.cash)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    expect(await count(base, 'private.shelved')).toBe(10);
  });
});

describe('chacun chez soi', () => {
  test('un joueur ne voit ni ne touche la partie d’un autre', async () => {
    await a.write(file(1), 0, 'PC', randomUUID());
    await a.shelve(file(2), 'PC');
    expect(await b.read()).toBeNull();
    expect(await b.shelved()).toEqual([]);
    await b.write(file(5), 0, 'PC', randomUUID());
    await b.remove();
    expect(decode((await a.read())!.save)!.state.cash).toBe(1);
    expect(await a.shelved()).toHaveLength(1);
  });

  const FUNCTIONS = ['public.read_save()', `public.write_save('{}', 0, '', gen_random_uuid())`, `public.replace_save('{}', 0, '', gen_random_uuid())`, `public.shelve_save('{}', '')`, 'public.shelved_saves()', 'public.delete_account()'];
  test.each(FUNCTIONS)('sans connexion, %s est refusée', async (call) => {
    await expect(base.as(null, `select ${call}`)).rejects.toThrow(/permission denied/);
  });

  test.each([
    'select * from private.saves', 'select * from private.shelved', 'delete from private.pace', 'select private.spend(auth.uid())', 'delete from private.saves', 'select * from auth.users',
    `insert into private.saves values (auth.uid(), 9, gen_random_uuid(), '', '', now())`,
    `select private.shelve(auth.uid(), '', '', now())`, `select private.put('{}', 0, '', gen_random_uuid(), true)`,
  ])('un joueur connecté ne contourne pas les fonctions : %s', async (sql) => {
    await a.write(file(1), 0, 'PC', randomUUID());
    await expect(base.as(ana.id, sql)).rejects.toThrow(/permission denied/);
  });

  test('toutes les fonctions ouvertes sont dans la liste vérifiée ci-dessus', async () => {
    const { rows } = await base.db.query<{ name: string }>(`select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and has_function_privilege('authenticated', p.oid, 'execute')`);
    expect(rows.map((r) => r.name).sort()).toEqual(FUNCTIONS.map((f) => f.match(/\.(\w+)/)![1]).sort());
  });
});

describe('pas plus vite que le jeu', () => {
  test('soixante écritures d’avance, puis une toutes les cinq secondes ; un autre joueur n’en souffre pas', async () => {
    const flood = async () => { let n = 0; for (const save = file(1); n < 200; n++) if (!await a.shelve(save, 'PC').catch(() => false)) break; return n; };
    const back = (sec: number) => base.db.exec(`update private.pace set at = at - interval '${sec} seconds'`);
    await a.write(file(1), 0, 'PC', randomUUID());
    // l'essai lui-même prend un peu de temps, qui rend une ou deux écritures
    const first = await flood();
    expect(first).toBeGreaterThanOrEqual(59);
    expect(first).toBeLessThan(65);
    await expect(a.write(file(2), 1, 'PC', randomUUID())).rejects.toMatchObject({ code: 'PT429' });
    await expect(a.replace(file(2), 1, 'PC', randomUUID())).rejects.toMatchObject({ code: 'PT429' });
    // rien n'est perdu, et lire reste possible
    expect(decode((await a.read())!.save)!.state.cash).toBe(1);
    expect(await b.write(file(5), 0, 'PC', randomUUID())).toEqual({ ok: true, rev: 1 });
    // insister n'a pas prolongé l'attente
    await back(15);
    const next = await flood();
    expect(next).toBeGreaterThanOrEqual(3);
    expect(next).toBeLessThan(6);
    await back(86_400);
    expect(await flood()).toBeLessThan(65);
    expect(await count(base, 'private.pace')).toBe(2);
  });
});

describe('supprimer son compte', () => {
  test('ne laisse rien', async () => {
    await a.write(file(1), 0, 'PC', randomUUID());
    await a.shelve(file(2), 'PC');
    await a.remove();
    for (const table of ['private.saves', 'private.shelved', 'private.pace']) expect(await count(base, table)).toBe(0);
    expect(await count(base, 'auth.users')).toBe(1);
  });

  test('un autre appareil encore connecté l’apprend au lieu de recréer une partie', async () => {
    const phone = pgServer(base, ana);
    await a.write(file(1), 0, 'PC', randomUUID());
    await a.remove();
    expect(await phone.read()).toBeNull();
    expect(await phone.write(file(3), 0, 'iPhone', randomUUID())).toEqual({ ok: false, why: 'gone' });
    expect(await count(base, 'private.saves')).toBe(0);
  });
});

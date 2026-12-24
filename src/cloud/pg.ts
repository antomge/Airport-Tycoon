/** Pour les tests : la vraie base du jeu, dans un Postgres embarqué, avec le strict nécessaire de Supabase autour. */
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import type { Player, Remote, Server, Shelved, Written } from './types.ts';

const folder = new URL('../../supabase/migrations/', import.meta.url);
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.user', true), '')::uuid $$;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;`;

export async function database() {
  const db = new PGlite();
  await db.exec(SUPABASE);
  for (const file of readdirSync(folder).sort()) await db.exec(readFileSync(new URL(file, folder), 'utf8'));
  /** exécute comme le ferait l'API : avec le rôle et le compte de l'appelant */
  const as = <T>(user: string | null, sql: string, params: unknown[] = []) => db.transaction(async (tx) => {
    await tx.query(`select set_config('app.user', $1, true)`, [user ?? '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    const r = (await tx.query<{ r: T }>(sql, params)).rows[0]?.r ?? null;
    // cette base compte en millisecondes, la vraie en microsecondes : deux appels dans la même se rangeraient au hasard
    const now = Date.now();
    while (Date.now() === now) await null;
    return r;
  });
  const join = async (email: string): Promise<Player> => (await db.query<Player>('insert into auth.users (email) values ($1) returning id, email', [email])).rows[0]!;
  return { db, as, join };
}
export type Database = Awaited<ReturnType<typeof database>>;

/** Un appareil connecté à cette base. */
export function pgServer({ as }: Database, me: Player): Server {
  let on = true;
  const call = <T>(sql: string, params: unknown[] = []) => as<T>(on ? me.id : null, `select ${sql} as r`, params);
  return {
    async player() { return on ? me : null; },
    async signIn() { on = true; },
    async signOut() { on = false; },
    read: () => call<Remote>('public.read_save()'),
    write: async (...a) => (await call<Written>('public.write_save($1, $2, $3, $4)', a))!,
    replace: async (...a) => (await call<Written>('public.replace_save($1, $2, $3, $4)', a))!,
    shelve: async (...a) => (await call<boolean>('public.shelve_save($1, $2)', a))!,
    shelved: async () => (await call<Shelved[]>('public.shelved_saves()'))!,
    async remove() { await call('public.delete_account()'); on = false; },
  };
}

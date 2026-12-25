/**
 * L'épreuve : deux joueurs se passent trois appareils et jouent au hasard, avec des coupures avant ou après chaque appel,
 * des fermetures brutales et des choix. Chaque geste laisse une marque unique. À tout moment, une marque enregistrée
 * doit exister quelque part : dans un compte, sur un appareil, ou parmi les parties écartées. Et ce qui a été
 * fait dans la partie d'un compte ne se retrouve jamais dans l'autre.
 */
import { expect, test } from 'vitest';
import { fakePlatform, flush, lockRoom, memory, V3 } from '../app/fake.ts';
import { decode, encode, type SaveFile } from '../app/save.ts';
import type { Store, View } from '../app/types.ts';
import { createState } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';
import { fakeAccounts } from './fake.ts';
import { database, pgServer } from './pg.ts';
import { ASIDE_KEY, createCloud, LINK_KEY, type Cloud } from './sync.ts';
import type { Player, Server } from './types.ts';

// l'heure vraie : la base compare avec la sienne
const T0 = Date.now(), SAVE = 'partie';
const { settings } = decode(V3)!;
const marks = (s: GameState | undefined) => Object.keys(s?.levels ?? {}).filter((k) => k.startsWith('m')).map((k) => k.slice(1));

/** deux parties ne naissent jamais au même instant */
let births = 0;
/** Un jeu réduit à l'essentiel : un geste ajoute une marque, et l'enregistrement est celui de l'appareil. */
function tinyStore(mem: ReturnType<typeof memory>, now: () => number) {
  let state = decode(mem.data.get(SAVE) ?? null)?.state ?? createState(++births);
  const fns = new Set<() => void>(), emit = () => { for (const fn of [...fns]) fn(); };
  const file = (): SaveFile => ({ v: 4, savedAt: now(), state, settings });
  const store = {
    get: () => ({ state, save: 'ok', offline: null }) as unknown as View,
    subscribe(fn: () => void) { fns.add(fn); return () => void fns.delete(fn); },
    async peek() { const f = file(); mem.data.set(SAVE, encode(f)); return f; },
    closeOffline() {},
    async adopt(next: GameState, from?: GameState) { if (from && (from.born !== state.born || from.acts !== state.acts)) return false; state = next; mem.data.set(SAVE, encode(file())); emit(); return true; },
  };
  return {
    store: store as unknown as Store,
    act(mark: number) { state = { ...state, levels: { ...state.levels, [`m${mark}`]: 1 }, stats: { ...state.stats, bought: state.stats.bought + 1 }, acts: state.acts + 1, lastAct: ++births, playedSec: state.playedSec + 5 }; emit(); },
    idle() { state = { ...state, playedSec: state.playedSec + 1 }; emit(); },
    erase() { state = { ...createState(++births), acts: 1, lastAct: births }; mem.data.set(SAVE, encode(file())); emit(); },
    state: () => state,
  };
}

interface Net { fault: () => 'before' | 'after' | null }
/** `who` : 0 ou 1 */
interface World { ids: string[]; connect(who: number, net: Net): Server; online(who: number): Promise<{ now: string | null; shelf: string[] }> }

async function trial(seed: number, steps: number, world: World) {
  let x = seed * 7919 + 1;
  const roll = (n: number) => { x = (Math.imul(x, 1_103_515_245) + 12_345) & 0x7fffffff; return (x >> 9) % n; };
  let next = 1, uuids = 0, faults = 0;
  const net: Net = { fault: () => { if (!faults || roll(3)) return null; return roll(2) ? 'before' : 'after'; } };
  const saved = new Set<string>(), tally = { choose: 0, taken: 0, crash: 0, restore: 0, erase: 0, swap: 0, foreign: 0 };
  /** à quel compte était la partie au moment du geste : tant qu'une question attend, c'est encore celle de l'autre joueur */
  const author = new Map<string, string>();

  const devices = await Promise.all([0, 1, 2].map(async () => {
    const mem = memory(), server = { ...world.connect(0, net) };
    const open = async () => {
      const f = fakePlatform(mem, lockRoom(), T0), game = tinyStore(mem, () => f.clock.t);
      const cloud: Cloud = createCloud(f.platform, game.store, async () => server, () => `00000000-0000-4000-8000-${String(seed * 1e6 + ++uuids).padStart(12, '0')}`);
      await cloud.start();
      return { game, cloud };
    };
    return { mem, server, who: 0, now: await open(), open };
  }));
  for (const d of devices) await d.now.cloud.signIn();

  for (let step = 0; step < steps; step++) {
    faults = roll(3) ? 0 : 1;
    const d = devices[roll(3)]!, { game, cloud } = d.now, what = roll(100);
    // un geste peut tomber en plein échange
    const busy = roll(4) === 0 ? cloud.sync() : null;
    if (what < 45) { if (!['off', 'out'].includes(cloud.get().status)) { const link = JSON.parse(d.mem.data.get(LINK_KEY)!) as { user: string; owner: string | null }; author.set(String(next), link.owner ?? link.user); } game.act(next++); }
    else if (what < 53) game.idle();
    else if (what < 60) {
      // l'autre joueur prend l'appareil ; parfois le même revient
      await cloud.signOut();
      if (roll(3)) d.who = 1 - d.who;
      Object.assign(d.server, world.connect(d.who, net));
      if (roll(3)) game.act(next++);
      if (roll(4) === 0) game.erase();
      await cloud.signIn();
      tally.swap++;
    }
    else if (what < 85) await cloud.sync();
    else if (what < 90) {
      // fermeture brutale, parfois au milieu d'un échange : ce qui n'était pas enregistré est perdu, c'est normal
      cloud.stop();
      tally.crash++;
      await busy;
      d.now = await d.open();
    } else if (what < 94) {
      const list = await cloud.shelved();
      if (list?.length && await cloud.restore(list[roll(list.length)]!)) tally.restore++;
    } else if (what < 95) { game.erase(); tally.erase++; }
    await busy;
    await flush();
    if (d.now.cloud.get().news === 'taken') { tally.taken++; d.now.cloud.clearNews(); }
    const { status, foreign } = d.now.cloud.get();
    if (status === 'choose' && roll(2)) {
      if (foreign) tally.foreign++;
      // prendre pour soi la partie d'un autre est un choix du joueur : ici, il ne le fait jamais
      if (await d.now.cloud.choose(!foreign && roll(2) ? 'here' : 'there')) tally.choose++;
    }

    const accounts = [await world.online(0), await world.online(1)], aside = devices.flatMap((e) => (JSON.parse(e.mem.data.get(ASIDE_KEY) ?? '[]') as { save: string }[]).map((x) => x.save));
    accounts.forEach(({ now, shelf }, who) => {
      const strangers = [now, ...shelf].flatMap((raw) => marks(decode(raw)?.state)).filter((m) => author.has(m) && author.get(m) !== world.ids[who]);
      expect(strangers, `graine ${seed}, étape ${step}, action ${what} : chez ${who}`).toEqual([]);
    });
    const alive = new Set([...accounts.flatMap(({ now, shelf }) => [now, ...shelf]), ...aside, ...devices.map((e) => e.mem.data.get(SAVE) ?? null)].flatMap((raw) => marks(decode(raw)?.state)));
    // une partie effacée exprès avant d'avoir été envoyée est perdue, comme sans compte : on ne la réclame pas
    if (what === 94 || (what >= 53 && what < 60)) { for (const m of [...saved]) if (!alive.has(m)) saved.delete(m); }
    expect([...saved].filter((m) => !alive.has(m)), `graine ${seed}, étape ${step}, action ${what}`).toEqual([]);
    for (const raw of [...accounts.map(({ now }) => now), d.mem.data.get(SAVE) ?? null]) for (const m of marks(decode(raw)?.state)) saved.add(m);
  }

  // le compte a bien servi : une épreuve où rien ne part ne prouverait rien
  const both = await Promise.all([0, 1].map((who) => world.online(who)));
  expect(both.flatMap(({ now, shelf }) => [now, ...shelf]).flatMap((raw) => marks(decode(raw)?.state)).length).toBeGreaterThan(0);

  // le réseau revient : tout le monde finit sur la même partie, sans question restée ouverte
  faults = 0;
  for (const d of devices) {
    if (!d.who) continue;
    await d.now.cloud.signOut();
    d.who = 0;
    Object.assign(d.server, world.connect(0, net));
    await d.now.cloud.signIn();
  }
  for (let round = 0; round < 3; round++) for (const d of devices) {
    await d.now.cloud.sync();
    if (d.now.cloud.get().status === 'choose') expect(await d.now.cloud.choose('there')).toBe(true);
    expect(d.now.cloud.get().status).toBe('safe');
  }
  const all = devices.map((d) => marks(d.now.game.state()).sort());
  expect(all[1]).toEqual(all[0]);
  expect(all[2]).toEqual(all[0]);
  return tally;
}

const sum = (list: Record<string, number>[]) => list.reduce((a, b) => Object.fromEntries(Object.keys(b).map((k) => [k, (a[k] ?? 0) + b[k]!])), {});

test('aucun geste enregistré ne disparaît, sur trois mille échanges avec pannes', async () => {
  const tallies = [];
  for (let seed = 1; seed <= 30; seed++) {
    const accounts = fakeAccounts(() => T0), players: Player[] = ['a@example.com', 'b@example.com'].map((email) => accounts.join(email));
    // sans limite de dix : ici on suit chaque marque jusqu'au bout
    const shelves: string[][] = [[], []];
    tallies.push(await trial(seed, 100, {
      ids: players.map(({ id }) => id),
      connect: (who, net) => accounts.device(players[who]!, false, () => net.fault()),
      async online(who) {
        const a = accounts.all.get(players[who]!.id)!, shelf = shelves[who]!;
        for (const s of a.shelf) if (!shelf.includes(s.save)) shelf.push(s.save);
        return { now: a.remote?.save ?? null, shelf };
      },
    }));
  }
  const total = sum(tallies);
  // l'épreuve ne vaut que si tout est arrivé pour de bon
  for (const [what, n] of Object.entries(total)) expect(n, what).toBeGreaterThan(10);
});

test('la même épreuve sur la vraie base', async () => {
  const base = await database();
  for (let seed = 101; seed <= 104; seed++) {
    const players = [await base.join(`${seed}a@example.com`), await base.join(`${seed}b@example.com`)], shelves: string[][] = [[], []];
    await trial(seed, 60, {
      ids: players.map(({ id }) => id),
      connect(who, net) {
        const inner = pgServer(base, players[who]!);
        void inner.signOut();
        const flaky = Object.fromEntries((['read', 'write', 'replace', 'shelve', 'shelved'] as const).map((name) => [name, async (...a: never[]) => {
          const fault = net.fault();
          if (fault === 'before') throw new Error('réseau');
          // l'épreuve joue des heures en une seconde, la base compte en vrai temps : sa limite est testée dans sql.test.ts
          await base.db.exec('delete from private.pace');
          const answer = await (inner[name] as (...x: never[]) => Promise<unknown>)(...a);
          if (fault) throw new Error('réponse perdue');
          return answer;
        }]));
        return { ...inner, ...flaky } as Server;
      },
      async online(who) {
        const me = players[who]!, shelf = shelves[who]!, saves = await base.db.query<{ save: string }>('select save from private.saves where user_id = $1', [me.id]), put = await base.db.query<{ save: string }>('select save from private.shelved where user_id = $1', [me.id]);
        for (const { save } of put.rows) if (!shelf.includes(save)) shelf.push(save);
        return { now: saves.rows[0]?.save ?? null, shelf };
      },
    });
  }
});

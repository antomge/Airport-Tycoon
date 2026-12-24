/**
 * L'épreuve : trois appareils jouent au hasard sur un même compte, avec des coupures avant ou après chaque appel,
 * des fermetures brutales et des choix. Chaque geste laisse une marque unique. À tout moment, une marque enregistrée
 * doit exister quelque part : dans le compte, sur un appareil, ou parmi les parties écartées.
 */
import { expect, test } from 'vitest';
import { fakePlatform, flush, lockRoom, memory, V3 } from '../app/fake.ts';
import { decode, encode, type SaveFile } from '../app/save.ts';
import type { Store, View } from '../app/types.ts';
import { createState } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';
import { fakeAccounts } from './fake.ts';
import { database, pgServer } from './pg.ts';
import { ASIDE_KEY, createCloud, type Cloud } from './sync.ts';
import type { Player, Server } from './types.ts';

// l'heure vraie : la base compare avec la sienne
const T0 = Date.now(), SAVE = 'partie';
const { settings } = decode(V3)!;
const marks = (s: GameState | undefined) => Object.keys(s?.levels ?? {}).filter((k) => k.startsWith('m')).map((k) => k.slice(1));

/** Un jeu réduit à l'essentiel : un geste ajoute une marque, et l'enregistrement est celui de l'appareil. */
function tinyStore(mem: ReturnType<typeof memory>, now: () => number) {
  let state = decode(mem.data.get(SAVE) ?? null)?.state ?? createState(now()), played = 0;
  const fns = new Set<() => void>(), emit = () => { for (const fn of [...fns]) fn(); };
  const file = (): SaveFile => ({ v: 4, savedAt: now(), state, settings });
  const store = {
    get: () => ({ state, played, save: 'ok' }) as View,
    subscribe(fn: () => void) { fns.add(fn); return () => void fns.delete(fn); },
    async peek() { const f = file(); mem.data.set(SAVE, encode(f)); return f; },
    async adopt(next: GameState, at?: number) { if (at !== undefined && at !== played) return false; state = next; mem.data.set(SAVE, encode(file())); emit(); return true; },
  };
  return {
    store: store as unknown as Store,
    act(mark: number) { state = { ...state, levels: { ...state.levels, [`m${mark}`]: 1 }, stats: { ...state.stats, bought: state.stats.bought + 1 }, earnedTotal: state.earnedTotal + 5 }; played++; emit(); },
    idle() { state = { ...state, earnedTotal: state.earnedTotal + 1 }; emit(); },
    erase() { state = createState(now()); played++; mem.data.set(SAVE, encode(file())); emit(); },
    state: () => state,
  };
}

interface Net { fault: () => 'before' | 'after' | null }
type Connect = (net: Net) => { server: Server };
interface World { connect: Connect; online(): Promise<{ now: string | null; shelf: string[] }> }

async function trial(seed: number, steps: number, world: World) {
  let x = seed * 7919 + 1;
  const roll = (n: number) => { x = (Math.imul(x, 1_103_515_245) + 12_345) & 0x7fffffff; return (x >> 9) % n; };
  let next = 1, uuids = 0, faults = 0;
  const net: Net = { fault: () => { if (!faults || roll(3)) return null; return roll(2) ? 'before' : 'after'; } };
  const saved = new Set<string>(), tally = { choose: 0, taken: 0, crash: 0, restore: 0, erase: 0 };

  const devices = await Promise.all([0, 1, 2].map(async () => {
    const mem = memory(), { server } = world.connect(net);
    const open = async () => {
      const f = fakePlatform(mem, lockRoom(), T0), game = tinyStore(mem, () => f.clock.t);
      const cloud: Cloud = createCloud(f.platform, game.store, async () => server, () => `00000000-0000-4000-8000-${String(seed * 1e6 + ++uuids).padStart(12, '0')}`);
      await cloud.start();
      return { game, cloud };
    };
    return { mem, now: await open(), open };
  }));
  for (const d of devices) await d.now.cloud.signIn();

  for (let step = 0; step < steps; step++) {
    faults = roll(3) ? 0 : 1;
    const d = devices[roll(3)]!, { game, cloud } = d.now, what = roll(100);
    // un geste peut tomber en plein échange
    const busy = roll(4) === 0 ? cloud.sync() : null;
    if (what < 45) game.act(next++);
    else if (what < 60) game.idle();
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
    if (d.now.cloud.get().status === 'choose' && roll(2)) { if (await d.now.cloud.choose(roll(2) ? 'here' : 'there')) tally.choose++; }

    const { now, shelf } = await world.online(), aside = devices.map((e) => (JSON.parse(e.mem.data.get(ASIDE_KEY) ?? 'null') as { save: string } | null)?.save ?? null);
    const alive = new Set([now, ...shelf, ...aside, ...devices.map((e) => e.mem.data.get(SAVE) ?? null)].flatMap((raw) => marks(decode(raw)?.state)));
    // une partie effacée exprès avant d'avoir été envoyée est perdue, comme sans compte : on ne la réclame pas
    if (what === 94) { for (const m of [...saved]) if (!alive.has(m)) saved.delete(m); }
    expect([...saved].filter((m) => !alive.has(m)), `graine ${seed}, étape ${step}, action ${what}`).toEqual([]);
    for (const raw of [now, d.mem.data.get(SAVE) ?? null]) for (const m of marks(decode(raw)?.state)) saved.add(m);
  }

  // le compte a bien servi : une épreuve où rien ne part ne prouverait rien
  expect(marks(decode((await world.online()).now)?.state).length).toBeGreaterThan(0);

  // le réseau revient : tout le monde finit sur la même partie, sans question restée ouverte
  faults = 0;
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
    const accounts = fakeAccounts(() => T0), me: Player = accounts.join('a@example.com');
    // sans limite de dix : ici on suit chaque marque jusqu'au bout
    const shelf: string[] = [];
    tallies.push(await trial(seed, 100, {
      connect: (net) => ({ server: accounts.device(me, false, () => net.fault()) }),
      async online() {
        const a = accounts.all.get(me.id)!;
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
    const me = await base.join(`${seed}@example.com`), shelf: string[] = [];
    await trial(seed, 60, {
      connect(net) {
        const inner = pgServer(base, me);
        void inner.signOut();
        const flaky = Object.fromEntries((['read', 'write', 'replace', 'shelve', 'shelved'] as const).map((name) => [name, async (...a: never[]) => {
          const fault = net.fault();
          if (fault === 'before') throw new Error('réseau');
          const answer = await (inner[name] as (...x: never[]) => Promise<unknown>)(...a);
          if (fault) throw new Error('réponse perdue');
          return answer;
        }]));
        return { server: { ...inner, ...flaky } as Server };
      },
      async online() {
        const saves = await base.db.query<{ save: string }>('select save from private.saves where user_id = $1', [me.id]), put = await base.db.query<{ save: string }>('select save from private.shelved where user_id = $1', [me.id]);
        for (const { save } of put.rows) if (!shelf.includes(save)) shelf.push(save);
        return { now: saves.rows[0]?.save ?? null, shelf };
      },
    });
  }
});

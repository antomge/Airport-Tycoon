import { afterEach, describe, expect, test } from 'vitest';
import { fakePlatform, flush, lockRoom, memory, V3 } from '../app/fake.ts';
import { decode, encode, MAIN_KEY } from '../app/save.ts';
import { createStore } from '../app/store.ts';
import { AIRPORTS } from '../content/airports.ts';
import type { GameState } from '../sim/types.ts';
import { fakeAccounts } from './fake.ts';
import { ASIDE_KEY, createCloud, LINK_KEY, SEND_MS, type Cloud } from './sync.ts';
import type { Player } from './types.ts';

const T0 = 1_800_000_000_000, HOUR = 3_600_000;
const clock = { t: T0 };
const stops: (() => void)[] = [];
afterEach(() => { for (const stop of stops.splice(0)) stop(); });

/** Un appareil complet : le vrai jeu, une vraie sauvegarde, un compte. `mem` : le même appareil, rouvert. */
async function device(accounts: ReturnType<typeof fakeAccounts>, who: Player, o: { state?: Partial<GameState>; mem?: ReturnType<typeof memory>; on?: boolean; late?: number } = {}) {
  const mem = o.mem ?? memory(), net = { fault: null as 'before' | 'after' | null, calls: 0, once: false };
  const f = fakePlatform(mem, lockRoom(), clock.t + (o.late ?? 0));
  if (o.state) { const game = decode(V3)!; mem.data.set(MAIN_KEY, encode({ ...game, savedAt: f.clock.t, state: { ...game.state, lastSeen: f.clock.t, ...o.state } })); }
  const store = createStore(f.platform);
  const server = accounts.device(who, o.on ?? mem.data.has(LINK_KEY), () => { net.calls++; const now = net.fault; if (net.once) net.fault = null; return now; });
  const cloud: Cloud = createCloud(f.platform, store, async () => server);
  await store.start();
  await cloud.start();
  stops.push(() => { cloud.stop(); void store.stop(); });
  const cash = () => store.get().state.levels['tourism'];
  return { store, cloud, mem, net, server, f, cash, status: () => cloud.get().status, run: (ms: number) => f.run(ms), play: (n = 1) => { for (let i = 0; i < n; i++) if (!store.buy('tourism')) throw new Error('achat refusé'); } };
}
type Device = Awaited<ReturnType<typeof device>>;
const RICH: Partial<GameState> = { airport: 'aerodrome', levels: { checkin: 20, baggage: 20, gate: 20, tourism: 1 }, cash: 1e15, event: null };
/** l'heure du serveur */
const server = { t: T0 };
const setup = () => { clock.t = server.t = T0; const accounts = fakeAccounts(() => server.t); return { accounts, me: accounts.join('a@example.com') }; };
const online = (accounts: ReturnType<typeof fakeAccounts>, me: Player) => decode(accounts.all.get(me.id)?.remote?.save ?? null)?.state;
/** `dirty` : un geste fait ici manque encore au compte */
const link = (d: Device) => { const known = JSON.parse(d.mem.data.get(LINK_KEY)!) as Record<string, unknown>; return { ...known, dirty: d.store.get().state.acts > (known.acts as number) }; };

describe('se connecter', () => {
  test('sans compte, le serveur n’est jamais appelé et le jeu tourne', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    a.play();
    await a.run(SEND_MS + 10_000);
    expect(a.status()).toBe('out');
    expect(a.net.calls).toBe(0);
    expect(a.mem.data.has(LINK_KEY)).toBe(false);
  });

  test('la première connexion envoie la partie, une autre la récupère sur un appareil neuf', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    a.play(3);
    await a.cloud.signIn();
    expect(a.cloud.get()).toMatchObject({ status: 'safe', player: me, news: null });
    const b = await device(accounts, me);
    b.store.setSettings({ lang: 'en', music: 0 });
    await b.cloud.signIn();
    expect(b.cloud.get()).toMatchObject({ status: 'safe', news: 'taken' });
    expect(b.cash()).toBe(4);
    // les réglages restent ceux de l'appareil, et la partie est bien enregistrée ici
    expect(b.store.get().settings).toMatchObject({ lang: 'en', music: 0 });
    expect(decode(b.mem.data.get(MAIN_KEY)!)!.state.levels['tourism']).toBe(4);
    // une partie neuve remplacée n'encombre pas les écartées
    expect(await b.cloud.shelved()).toEqual([]);
  });

  test('fermer la page de Google ne connecte pas et ne change rien', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    a.server.signIn = async () => {};
    await a.cloud.signIn();
    expect(a.status()).toBe('out');
    expect(a.cloud.get().news).toBeNull();
    a.server.signIn = async () => { throw new Error('refus'); };
    await a.cloud.signIn();
    expect(a.cloud.get()).toMatchObject({ status: 'out', news: 'failed' });
    expect(a.mem.data.has(LINK_KEY)).toBe(false);
  });

  test('version PC : on dit que ça se passe dans le navigateur, et le joueur peut renoncer', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH }), real = a.server.signIn;
    let free = () => {}, cancelled = 0;
    a.server.outside = { cancel() { cancelled++; free(); } };
    a.server.signIn = () => new Promise((ok) => { free = ok; });
    a.cloud.cancel();
    const first = a.cloud.signIn();
    await expect.poll(() => a.cloud.get()).toMatchObject({ status: 'busy', outside: true });
    a.cloud.cancel();
    await first;
    expect(cancelled).toBe(1);
    expect(a.cloud.get()).toMatchObject({ status: 'out', outside: false, news: null });
    a.server.signIn = async () => { throw new Error('refus'); };
    await a.cloud.signIn();
    expect(a.cloud.get()).toMatchObject({ status: 'out', outside: false, news: 'failed' });
    a.server.signIn = real;
    await a.cloud.signIn();
    expect(a.cloud.get()).toMatchObject({ status: 'safe', outside: false });
  });

  test('l’absence est créditée une seule fois, depuis la date de la partie reprise', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    const sent = online(accounts, me)!;
    const b = await device(accounts, me, { late: 2 * HOUR });
    await b.cloud.signIn();
    const { offline, state } = b.store.get();
    expect(offline!.awaySec).toBeCloseTo((b.f.clock.t - sent.lastSeen) / 1000, 0);
    expect(state.cash).toBeCloseTo(sent.cash + offline!.cash, -3);
    await b.run(1000);
    expect(b.store.get().offline).toBe(offline);
  });
});

describe('au retour de Google', () => {
  async function comeBack(player: 'connecté' | 'refus' | 'code refusé' | 'panne') {
    const { accounts, me } = setup(), f = fakePlatform(memory(), lockRoom(), clock.t), store = createStore(f.platform), server = accounts.device(me, player === 'connecté');
    if (player === 'panne') server.player = async () => { throw new Error('réseau'); };
    const cloud = createCloud(f.platform, store, async () => server);
    await store.start();
    await cloud.start(player === 'refus' ? 'refused' : 'code');
    stops.push(() => { cloud.stop(); void store.stop(); });
    return cloud.get();
  }
  test('connecté : la partie est protégée tout de suite', async () => { expect(await comeBack('connecté')).toMatchObject({ status: 'safe', news: null }); });
  test.each(['refus', 'code refusé', 'panne'] as const)('%s : le jeu s’ouvre et le dit', async (how) => { expect(await comeBack(how)).toMatchObject({ status: 'out', news: 'failed' }); });

  test('connexion expirée : déconnecté, et le joueur l’apprend', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    await a.server.signOut();
    await a.cloud.sync();
    expect(a.cloud.get()).toMatchObject({ status: 'out', news: 'lost' });
    // se reconnecter reprend où on en était
    a.play(1);
    await a.cloud.signIn();
    expect(a.cloud.get()).toMatchObject({ status: 'safe', news: null });
  });
});

describe('jouer sur deux appareils', () => {
  async function pair() {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    const b = await device(accounts, me);
    await b.cloud.signIn();
    b.cloud.clearNews();
    return { accounts, me, a, b };
  }

  test('l’un après l’autre : aucune question', async () => {
    const { a, b } = await pair();
    a.play(5);
    b.f.pause();
    await a.cloud.sync();
    b.f.resume();
    await b.cloud.sync();
    expect(b.cash()).toBe(6);
    expect(b.cloud.get().news).toBe('taken');
    b.play(2);
    await b.cloud.sync();
    await a.cloud.sync();
    expect(a.cash()).toBe(8);
    expect([a.status(), b.status()]).toEqual(['safe', 'safe']);
  });

  test('un appareil rouvert une semaine après, pilote allumé, prend la partie du compte sans rien demander', async () => {
    const { accounts, me } = setup();
    const auto = { build: true, grow: true, chores: false, move: false, fly: false };
    const a = await device(accounts, me, { state: { ...RICH, auto, wings: 1e6 } });
    await a.cloud.signIn();
    const b = await device(accounts, me);
    await b.cloud.signIn();
    b.cloud.stop();
    await b.store.stop();
    a.play(1);
    await a.cloud.sync();
    server.t += 7 * 24 * HOUR;
    const again = await device(accounts, me, { mem: b.mem, late: 7 * 24 * HOUR });
    // le pilote a bien acheté tout seul pendant l'absence
    expect(again.store.get().offline!.bought).toBeGreaterThan(0);
    expect(again.cloud.get()).toMatchObject({ status: 'safe', news: 'taken', there: null });
  });

  test('joué des deux côtés : on demande, et rien ne change en attendant', async () => {
    const { accounts, me, a, b } = await pair();
    a.play(5);
    await a.cloud.sync();
    b.play(1);
    await b.cloud.sync();
    expect(b.cloud.get()).toMatchObject({ status: 'choose', there: { device: 'PC', file: { state: { levels: { tourism: 6 } } } } });
    await b.run(SEND_MS + 10_000);
    expect(b.cash()).toBe(2);
    expect(online(accounts, me)!.levels['tourism']).toBe(6);
  });

  test.each([['here', 2, 6], ['there', 6, 2]] as const)('choisir %s : l’autre partie se retrouve dans les écartées et se reprend', async (side, kept, other) => {
    const { accounts, me, a, b } = await pair();
    a.play(5);
    await a.cloud.sync();
    b.play(1);
    await b.cloud.sync();
    expect(await b.cloud.choose(side)).toBe(true);
    expect(b.status()).toBe('safe');
    expect(b.cash()).toBe(kept);
    await b.cloud.sync();
    expect(online(accounts, me)!.levels['tourism']).toBe(kept);
    const list = (await b.cloud.shelved())!;
    expect(list.map((k) => k.file.state.levels['tourism'])).toEqual([other]);
    // et retour : la partie qu'on quitte est rangée à son tour
    expect(await b.cloud.restore(list[0]!)).toBe(true);
    expect(b.cash()).toBe(other);
    expect(online(accounts, me)!.levels['tourism']).toBe(other);
    expect((await b.cloud.shelved())!.map((k) => k.file.state.levels['tourism'])).toContain(kept);
  });

  test('le compte change encore pendant qu’on réfléchit : la nouvelle partie est montrée, pas écrasée', async () => {
    const { accounts, me } = setup();
    let t = T0;
    const live = fakeAccounts(() => ++t), who = live.join('a@example.com');
    void accounts; void me;
    const a = await device(live, who, { state: RICH });
    await a.cloud.signIn();
    const b = await device(live, who, { state: { ...RICH, cash: 1e14 } });
    await b.cloud.signIn();
    expect(b.status()).toBe('choose');
    a.play(4);
    await a.cloud.sync();
    expect(await b.cloud.choose('here')).toBe(false);
    expect(b.cloud.get()).toMatchObject({ status: 'choose', there: { file: { state: { levels: { tourism: 5 } } } } });
    expect(online(live, who)!.levels['tourism']).toBe(5);
  });

  test('un geste fait pendant l’échange n’est pas effacé par la partie du compte', async () => {
    const { a, b } = await pair();
    a.play(5);
    await a.cloud.sync();
    const read = b.server.read;
    b.server.read = async () => { const there = await read(); b.server.read = read; b.play(1); return there; };
    await b.cloud.sync();
    expect(b.status()).toBe('choose');
    expect(b.cash()).toBe(2);
  });

  test('recommencer à zéro remplace la partie en ligne, mais l’ancienne se reprend', async () => {
    const { accounts, me, a } = await pair();
    a.play(5);
    await a.cloud.sync();
    await a.store.reset();
    await a.cloud.sync();
    expect(online(accounts, me)!.earnedTotal).toBeLessThan(1e6);
    expect((await a.cloud.shelved())!.map((k) => k.file.state.levels['tourism'])).toEqual([6]);
  });
});

describe('quand ça se passe mal', () => {
  test('sans réseau à l’ouverture : le jeu tourne, réessaie, et rattrape', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    a.net.fault = 'before';
    a.play(2);
    await a.cloud.sync();
    expect(a.status()).toBe('waiting');
    await a.run(40_000);
    expect(a.cash()).toBe(3);
    a.net.fault = null;
    await a.run(65_000);
    expect(a.status()).toBe('safe');
    expect(online(accounts, me)!.levels['tourism']).toBe(3);
  });

  test('les essais s’espacent : pas plus de vingt appels en une heure sans réseau', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    a.net.calls = 0;
    a.net.fault = 'before';
    await a.run(HOUR / 2);
    expect(a.net.calls).toBeGreaterThan(5);
    expect(a.net.calls).toBeLessThan(12);
  });

  test('réponse perdue : l’appareil n’entre pas en conflit avec lui-même, et la suite part aussi', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    a.play(1);
    a.net.fault = 'after';
    await a.cloud.sync();
    expect(a.status()).toBe('waiting');
    a.play(1);
    a.net.fault = null;
    await a.cloud.sync();
    expect(a.status()).toBe('safe');
    expect(online(accounts, me)!.levels['tourism']).toBe(3);
    expect(link(a)).toMatchObject({ dirty: false, stamp: null });
  });

  test('réponse perdue, puis nouvelle coupure : le geste fait entre les deux reste à envoyer', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    a.play(1);
    a.net.fault = 'after';
    await a.cloud.sync();
    a.play(1);
    // le renvoi passe, l'envoi suivant non
    a.net.fault = null;
    const { write } = a.server;
    let calls = 0;
    a.server.write = async (...args) => { if (++calls > 1) throw new Error('réseau'); return write(...args); };
    await a.cloud.sync();
    expect(a.status()).toBe('waiting');
    expect(online(accounts, me)!.levels['tourism']).toBe(2);
    expect(link(a)).toMatchObject({ dirty: true, rev: 2 });
  });

  test('un geste fait au moment même du remplacement n’est pas perdu', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    const b = await device(accounts, me);
    await b.cloud.signIn();
    a.play(5);
    await a.cloud.sync();
    const { adopt } = b.store;
    let done = false;
    b.store.adopt = async (...args) => { if (!done) { done = true; b.play(1); } return adopt(...args); };
    await b.cloud.sync();
    expect(done).toBe(true);
    expect(b.status()).toBe('choose');
    expect(b.cash()).toBe(2);
  });

  test('un geste fait pendant l’envoi reste à envoyer', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    const { write } = a.server;
    a.server.write = async (...args) => { a.play(1); return write(...args); };
    await a.cloud.sync();
    await flush();
    expect(online(accounts, me)!.levels['tourism']).toBe(1);
    expect(link(a)).toMatchObject({ dirty: true });
  });

  test('choisir la partie du compte sans réseau échoue sans rien changer, la question reste', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    const b = await device(accounts, me, { state: { ...RICH, cash: 1e14 } });
    await b.cloud.signIn();
    b.net.fault = 'before';
    expect(await b.cloud.choose('there')).toBe(false);
    expect(b.status()).toBe('choose');
    expect(b.cash()).toBe(1);
    b.net.fault = null;
    expect(await b.cloud.choose('here')).toBe(true);
  });

  test('horloge en avance de deux jours : on le dit, la partie reste ici, et tout repart une fois l’heure corrigée', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH, late: 48 * HOUR });
    a.play(1);
    await a.cloud.signIn();
    expect(a.status()).toBe('clock');
    expect(a.cash()).toBe(2);
    a.f.clock.t = T0 + HOUR;
    await a.run(SEND_MS + 10_000);
    expect(a.status()).toBe('safe');
    expect(online(accounts, me)!.levels['tourism']).toBe(2);
  });

  test('partie en ligne d’une version plus récente : rien n’est écrit', async () => {
    const { accounts, me } = setup(), future = JSON.stringify({ sum: 0, data: { v: 99, savedAt: T0, state: { airport: 'lune', lastSeen: T0 } } });
    await accounts.device(me).write(future, 0, 'iPhone', 'x');
    const a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    expect(a.status()).toBe('newer');
    a.play(1);
    await a.run(SEND_MS + 10_000);
    expect(accounts.all.get(me.id)!.remote).toMatchObject({ rev: 1, save: future });
  });

  test('partie en ligne illisible : rangée, pas écrasée', async () => {
    const { accounts, me } = setup(), broken = JSON.stringify({ sum: 1, data: { v: 4, savedAt: T0, state: { airport: 'aerodrome', lastSeen: T0 } } });
    await accounts.device(me).write(broken, 0, 'iPhone', 'x');
    const a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    expect(a.status()).toBe('safe');
    expect(accounts.all.get(me.id)!.shelf.map((s) => s.save)).toEqual([broken]);
  });

  test('compte supprimé ailleurs : cet appareil se déconnecte et garde sa partie', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    a.play(3);
    await accounts.device(me).remove();
    await a.cloud.sync();
    expect(a.cloud.get()).toMatchObject({ status: 'out', player: null, news: 'gone' });
    expect(a.cash()).toBe(4);
    expect(a.mem.data.has(LINK_KEY)).toBe(false);
    expect(accounts.all.size).toBe(0);
  });

  test('stockage plein : la partie en ligne n’est pas prise à moitié', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    const b = await device(accounts, me);
    b.mem.fail.set = true;
    await b.cloud.signIn();
    expect(b.status()).toBe('out');
    b.mem.fail.set = false;
    await b.cloud.signIn();
    expect(b.status()).toBe('safe');
  });
});

describe('au quotidien', () => {
  test('envoie toutes les cinq minutes et à la mise en pause ; pas caché', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH }), rev = () => accounts.all.get(me.id)!.remote!.rev;
    await a.cloud.signIn();
    expect(rev()).toBe(1);
    await a.run(SEND_MS + 10_000);
    expect(rev()).toBe(2);
    a.f.pause();
    await flush();
    expect(rev()).toBe(3);
    await a.run(SEND_MS * 2);
    expect(rev()).toBe(3);
    a.f.resume();
    await flush();
    expect(rev()).toBe(4);
  });

  test('un déménagement part au compte dans les secondes qui suivent', async () => {
    const { accounts, me } = setup(), { goal, goalServiceLevel: level } = AIRPORTS.aerodrome;
    const a = await device(accounts, me, { state: { ...RICH, earnedHere: goal, levels: { checkin: level, baggage: level, gate: level, tourism: 1 } } });
    await a.cloud.signIn();
    expect(a.store.move()).toBe(true);
    await a.run(6000);
    expect(online(accounts, me)!.airport).toBe('regional');
  });

  test('un geste est noté sur l’appareil, et y reste après une fermeture', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    expect(link(a)).toMatchObject({ dirty: false });
    await a.run(2000);
    expect(link(a)).toMatchObject({ dirty: false });
    a.play(1);
    await flush();
    expect(link(a)).toMatchObject({ dirty: true });
  });

  test('se déconnecter envoie d’abord ; se reconnecter ne pose aucune question', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    a.play(2);
    await a.cloud.signOut();
    expect(a.cloud.get()).toMatchObject({ status: 'out', player: null });
    expect(online(accounts, me)!.levels['tourism']).toBe(3);
    a.play(1);
    a.net.calls = 0;
    await a.run(SEND_MS + 10_000);
    expect(a.net.calls).toBe(0);
    await a.cloud.signIn();
    expect(a.status()).toBe('safe');
    expect(online(accounts, me)!.levels['tourism']).toBe(4);
  });

  test('supprimer le compte efface tout en ligne et garde la partie ici', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    await a.cloud.signIn();
    a.net.fault = 'before';
    expect(await a.cloud.remove()).toBe(false);
    expect(a.status()).toBe('safe');
    a.net.fault = null;
    expect(await a.cloud.remove()).toBe(true);
    expect(accounts.all.size).toBe(0);
    expect(a.status()).toBe('out');
    expect(a.cash()).toBe(1);
  });

  test('la partie mise de côté sur l’appareil disparaît après 30 jours', async () => {
    const { accounts, me } = setup(), a = await device(accounts, me, { state: RICH });
    // le format du premier essai se lit encore
    a.mem.data.set(ASIDE_KEY, JSON.stringify({ at: a.f.clock.t, save: V3 }));
    expect(await a.cloud.shelved()).toHaveLength(1);
    a.f.clock.t += 31 * 24 * HOUR;
    expect(await a.cloud.shelved()).toEqual([]);
  });
});

/** Un appareil partagé, une partie recommencée, une sauvegarde abîmée : ce que la relecture du 24/12/2026 a trouvé. */
import { afterEach, describe, expect, test } from 'vitest';
import { fakePlatform, flush, lockRoom, memory, V3 } from '../app/fake.ts';
import { BACKUP_KEY, decode, encode, MAIN_KEY } from '../app/save.ts';
import { createStore } from '../app/store.ts';
import type { GameState } from '../sim/types.ts';
import { fakeAccounts } from './fake.ts';
import { SESSION_KEY } from './project.ts';
import { ASIDE_KEY, createCloud, LINK_KEY, SEND_MS } from './sync.ts';
import type { Player, Server } from './types.ts';

const T0 = 1_800_000_000_000, HOUR = 3_600_000, DAY = 24 * HOUR;
const stops: (() => void)[] = [];
afterEach(() => { for (const stop of stops.splice(0)) stop(); });
const RICH: Partial<GameState> = { airport: 'aerodrome', levels: { checkin: 20, baggage: 20, gate: 20, tourism: 1 }, cash: 1e15, event: null, born: 11 };

function world() {
  const clock = { t: T0 }, accounts = fakeAccounts(() => clock.t);
  const game = (who: Player) => decode(accounts.all.get(who.id)?.remote?.save ?? null)?.state;
  return { clock, accounts, ana: accounts.join('ana@example.com'), bob: accounts.join('bob@example.com'), game, shelf: (who: Player) => accounts.all.get(who.id)!.shelf.map((s) => decode(s.save)!.state.levels['tourism']) };
}
type World = ReturnType<typeof world>;

/** Un appareil où l'on peut changer de compte. `mem` : le même, rouvert. */
async function device(w: World, who: Player, o: { state?: Partial<GameState>; mem?: ReturnType<typeof memory>; late?: number; back?: 'code' | 'refused' } = {}) {
  const mem = o.mem ?? memory(), net = { down: false, broken: false, calls: 0 };
  const f = fakePlatform(mem, lockRoom(), w.clock.t + (o.late ?? 0));
  if (o.state) { const base = decode(V3)!; mem.data.set(MAIN_KEY, encode({ ...base, savedAt: f.clock.t, state: { ...base.state, lastSeen: f.clock.t, ...o.state } })); }
  const store = createStore(f.platform), fault = () => { net.calls++; return net.down ? 'before' as const : null; };
  const server: Server = w.accounts.device(who, mem.data.has(LINK_KEY), fault);
  const cloud = createCloud(f.platform, store, async () => { if (net.broken) throw new Error('module absent'); return server; });
  await store.start();
  await cloud.start(o.back);
  let stopped = false;
  const stop = async () => { if (!stopped) { stopped = true; cloud.stop(); await store.stop(); } };
  stops.push(() => void stop());
  return {
    store, cloud, mem, net, server, f, stop,
    status: () => cloud.get().status, news: () => cloud.get().news, tourism: () => store.get().state.levels['tourism'],
    run: (ms: number) => f.run(ms),
    async play(n = 1) { for (let i = 0; i < n; i++) if (!store.buy('tourism')) throw new Error('achat refusé'); await flush(); },
    /** la personne suivante s'assoit devant l'écran */
    async as(player: Player) { Object.assign(server, w.accounts.device(player, false, fault)); await cloud.signIn(); },
    /** recommencer, puis dépasser l'ancienne partie */
    async restart() { await store.reset(); const s = store.get().state; await store.adopt({ ...s, ...RICH, born: s.born, earnedTotal: 1e30 }); if (!store.buy('tourism')) throw new Error('achat refusé'); await flush(); },
  };
}

describe('recommencer à zéro', () => {
  test('sans réseau, puis dépasser l’ancienne partie : l’ancienne est quand même mise de côté', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    a.net.down = true;
    await a.restart();
    await a.cloud.sync();
    a.net.down = false;
    await a.cloud.sync();
    expect(a.status()).toBe('safe');
    expect(w.game(w.ana)!.levels['tourism']).toBe(2);
    expect(w.shelf(w.ana)).toEqual([5]);
  });

  test('déconnecté, puis dépasser l’ancienne partie : à la connexion, on demande', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    await a.cloud.signOut();
    await a.restart();
    await a.cloud.signIn();
    expect(a.cloud.get()).toMatchObject({ status: 'choose', foreign: false, there: { file: { state: { levels: { tourism: 5 } } } } });
    expect(w.game(w.ana)!.levels['tourism']).toBe(5);
  });
});

describe('changer de compte sur le même appareil', () => {
  test('le second n’a pas de partie : la première n’entre pas chez lui sans qu’il le dise', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    await a.cloud.signOut();
    await a.as(w.bob);
    expect(a.cloud.get()).toMatchObject({ status: 'choose', foreign: true, there: { id: 'new', file: { state: { airport: 'aerodrome', earnedTotal: 0 } } } });
    expect(w.game(w.bob)).toBeUndefined();
    // il commence la sienne
    expect(await a.cloud.choose('there')).toBe(true);
    expect(a.status()).toBe('safe');
    expect(a.store.get().state).toMatchObject({ airport: 'aerodrome', acts: 0, stats: { bought: 0 } });
    expect(w.game(w.bob)!.earnedTotal).toBeLessThan(1e6);
    // celle d'Ana n'apparaît ni dans ses parties à lui, ni dans son compte
    expect(await a.cloud.shelved()).toEqual([]);
    expect(w.shelf(w.bob)).toEqual([]);
    expect(w.game(w.ana)!.levels['tourism']).toBe(5);
  });

  test('ou il prend celle de l’appareil, s’il le demande', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    await a.cloud.signOut();
    await a.as(w.bob);
    expect(await a.cloud.choose('here')).toBe(true);
    expect(a.status()).toBe('safe');
    expect(w.game(w.bob)!.levels['tourism']).toBe(5);
    expect(w.game(w.ana)!.levels['tourism']).toBe(5);
  });

  test('chacun a sa partie, tout est envoyé : chacun retrouve la sienne, sans question', async () => {
    const w = world(), b = await device(w, w.bob, { state: { ...RICH, born: 22 } });
    await b.play(8);
    await b.cloud.signIn();
    const a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    await a.cloud.signOut();
    await a.as(w.bob);
    expect(a.cloud.get()).toMatchObject({ status: 'safe', news: 'taken', there: null });
    expect(a.tourism()).toBe(9);
    await a.play(1);
    await a.cloud.signOut();
    await a.as(w.ana);
    expect(a.status()).toBe('safe');
    expect(a.tourism()).toBe(5);
    expect(w.game(w.bob)!.levels['tourism']).toBe(10);
    expect([w.shelf(w.ana), w.shelf(w.bob)]).toEqual([[], []]);
  });

  test('déconnexion sans réseau : on prévient, et les derniers progrès attendent leur propriétaire', async () => {
    const w = world(), b = await device(w, w.bob, { state: { ...RICH, born: 22 } });
    await b.play(8);
    await b.cloud.signIn();
    const a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    await a.play(4);
    a.net.down = true;
    await a.cloud.signOut();
    expect(a.cloud.get()).toMatchObject({ status: 'out', news: 'unsent' });
    a.net.down = false;
    await a.as(w.bob);
    // joué et jamais envoyé : on demande, en disant que la partie vient d'un autre compte
    expect(a.cloud.get()).toMatchObject({ status: 'choose', foreign: true });
    expect(await a.cloud.choose('there')).toBe(true);
    expect(a.tourism()).toBe(9);
    expect(w.shelf(w.bob)).toEqual([]);
    expect(await a.cloud.shelved()).toEqual([]);
    await a.cloud.signOut();
    await a.as(w.ana);
    expect((await a.cloud.shelved())!.map((k) => k.file.state.levels['tourism'])).toEqual([5]);
  });

  test('un choix pas encore envoyé reste au joueur qui l’a fait', async () => {
    const w = world(), b = await device(w, w.bob, { state: { ...RICH, born: 22 } });
    await b.play(8);
    await b.cloud.signIn();
    const first = await device(w, w.ana, { state: RICH });
    await first.play(4);
    await first.cloud.signIn();
    // la même partie qu'Ana, restée en arrière sur cet appareil : elle la préfère, sans réseau, puis laisse la place
    const a = await device(w, w.ana, { state: RICH });
    await a.play(1);
    await a.cloud.signIn();
    a.net.down = true;
    expect(await a.cloud.choose('here')).toBe(true);
    await a.cloud.signOut();
    expect(a.news()).toBe('unsent');
    a.net.down = false;
    await a.as(w.bob);
    expect(a.cloud.get()).toMatchObject({ status: 'choose', foreign: true });
    expect(a.tourism()).toBe(2);
  });

  test('connexion expirée après avoir recommencé : la nouvelle partie n’entre pas chez le suivant sans qu’il le dise', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    a.net.down = true;
    await a.restart();
    a.net.down = false;
    await a.server.signOut();
    await a.cloud.sync();
    expect(a.news()).toBe('lost');
    await a.as(w.bob);
    expect(a.cloud.get()).toMatchObject({ status: 'choose', foreign: true });
    expect(w.game(w.bob)).toBeUndefined();
  });

  test('une partie vide passe au suivant dès la décision, même si la réponse se perd', async () => {
    const w = world(), a = await device(w, w.ana);
    await a.cloud.signIn();
    await a.cloud.signOut();
    // Bob n'a pas de partie : celle-ci, vierge, devient la sienne, mais il n'en a pas la confirmation
    const { bob } = w;
    Object.assign(a.server, w.accounts.device(bob, false));
    a.server.write = async () => { throw new Error('réseau'); };
    await a.cloud.signIn();
    expect(a.status()).toBe('waiting');
    await a.store.adopt({ ...a.store.get().state, cash: 1e9 });
    await a.play(1);
    await a.cloud.signOut();
    await a.as(w.ana);
    expect(a.cloud.get()).toMatchObject({ status: 'choose', foreign: true });
  });

  test('se déconnecter quand tout est parti ne prévient de rien', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    await a.play(1);
    await a.cloud.signOut();
    expect(a.cloud.get()).toMatchObject({ status: 'out', news: null });
  });
});

describe('se déconnecter pour de bon', () => {
  test('même si le module des comptes ne se charge pas, il ne reste pas de connexion sur l’appareil', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    await a.stop();
    a.mem.data.set(SESSION_KEY, 'jeton');
    const f = fakePlatform(a.mem, lockRoom(), T0), store = createStore(f.platform), cloud = createCloud(f.platform, store, async () => { throw new Error('module absent'); });
    await store.start();
    await cloud.start();
    stops.push(() => { cloud.stop(); void store.stop(); });
    expect(cloud.get().status).toBe('waiting');
    await cloud.signOut();
    expect(cloud.get().status).toBe('out');
    expect(a.mem.data.has(SESSION_KEY)).toBe(false);
  });

  test('page fermée pendant la déconnexion : elle se termine à l’ouverture suivante', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    a.mem.data.set(SESSION_KEY, 'jeton');
    a.server.write = () => new Promise(() => {});
    await a.play(1);
    void a.cloud.signOut();
    await flush();
    expect(a.status()).toBe('busy');
    a.cloud.stop();
    const again = await device(w, w.ana, { mem: a.mem });
    expect(again.status()).toBe('out');
    expect(a.mem.data.has(SESSION_KEY)).toBe(false);
  });

  test('refuser sur la page de Google ne rouvre pas une ancienne connexion', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    await a.cloud.signOut();
    await a.stop();
    // la connexion d'Ana traîne encore : `device` rouvre avec un serveur connecté
    const b = await device(w, w.ana, { mem: a.mem, back: 'refused' });
    expect(b.cloud.get()).toMatchObject({ status: 'out', player: null, news: 'failed' });
    expect(b.net.calls).toBe(0);
  });
});

describe('ne rien oublier', () => {
  test('un achat fait pendant un échange lent compte, même si la page se ferme avant la réponse', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    a.server.write = () => new Promise(() => {});
    void a.cloud.sync();
    await flush();
    await a.play(3);
    await a.store.peek();
    a.cloud.stop();
    const b = await device(w, w.ana);
    await b.cloud.signIn();
    await b.play(5);
    await b.cloud.sync();
    const again = await device(w, w.ana, { mem: a.mem });
    expect(again.status()).toBe('choose');
    expect(again.tourism()).toBe(4);
  });

  test('sauvegardes de l’appareil illisibles : la partie du compte revient, elle n’est pas remplacée par du vide', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    await a.stop();
    for (const key of [MAIN_KEY, BACKUP_KEY]) a.mem.data.set(key, 'abîmé');
    const again = await device(w, w.ana, { mem: a.mem });
    expect(again.status()).toBe('safe');
    expect(again.tourism()).toBe(5);
    expect(w.game(w.ana)!.levels['tourism']).toBe(5);
  });

  test('la copie de secours, plus ancienne, ne remplace pas la partie du compte', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH }), old = a.mem.data.get(MAIN_KEY)!;
    await a.run(60_000);
    await a.play(4);
    await a.cloud.signIn();
    await a.stop();
    a.mem.data.set(MAIN_KEY, 'abîmé');
    a.mem.data.set(BACKUP_KEY, old);
    // même heure : aucune absence à créditer, la secours a donc moins gagné
    const again = await device(w, w.ana, { mem: a.mem });
    expect(again.tourism()).toBe(5);
    expect(w.game(w.ana)!.levels['tourism']).toBe(5);
  });

  test('plusieurs parties mises de côté sur l’appareil se gardent toutes', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(2);
    const other = (n: number) => { const file = decode(V3)!; return { id: `x${n}`, device: 'iPhone', at: T0, file: { ...file, state: { ...file.state, ...RICH, born: 100 + n, levels: { ...RICH.levels, tourism: 100 + n } } as GameState } }; };
    for (let n = 1; n <= 3; n++) expect(await a.cloud.restore(other(n))).toBe(true);
    expect((await a.cloud.shelved())!.map((k) => k.file.state.levels['tourism']).sort()).toEqual([101, 102, 3]);
    expect(new Set((await a.cloud.shelved())!.map((k) => k.id)).size).toBe(3);
  });

  test('suivre un autre appareil n’encombre pas les parties mises de côté', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH }), b = await device(w, w.ana);
    await a.cloud.signIn();
    await b.cloud.signIn();
    for (let i = 0; i < 3; i++) { await a.play(1); await a.cloud.sync(); await b.cloud.sync(); }
    expect(b.tourism()).toBe(4);
    expect(await b.cloud.shelved()).toEqual([]);
  });

  test('horloge en avance de 40 jours : la partie mise de côté se cache, elle ne s’efface pas', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    a.mem.data.set(ASIDE_KEY, JSON.stringify([{ at: T0, save: V3, user: null }]));
    a.f.clock.t = T0 + 40 * DAY;
    expect(await a.cloud.shelved()).toEqual([]);
    a.f.clock.t = T0;
    expect(await a.cloud.shelved()).toHaveLength(1);
  });

  test('partie du compte écrite par un jeu plus récent, au même numéro de version : on n’y touche pas', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH }), file = decode(V3)!;
    const future = encode({ ...file, state: { ...file.state, decor: { ...file.state.decor, owned: ['fusee'] } } } as unknown as typeof file);
    await w.accounts.device(w.ana).write(future, 0, 'iPhone', 'x');
    await a.cloud.signIn();
    expect(a.status()).toBe('newer');
    expect(w.accounts.all.get(w.ana.id)!.remote).toMatchObject({ rev: 1, save: future });
  });
});

describe('deux appareils ouverts en même temps', () => {
  async function pair() {
    const w = world(), a = await device(w, w.ana, { state: RICH }), b = await device(w, w.ana);
    await a.cloud.signIn();
    await b.cloud.signIn();
    b.cloud.clearNews();
    const both = async (ms: number) => { for (let t = 0; t < ms; t += 10_000) { w.clock.t += 10_000; await a.run(10_000); await b.run(10_000); } };
    return { w, a, b, both };
  }
  test('personne ne joue : aucune fenêtre ne s’ouvre', async () => {
    const { a, b, both } = await pair();
    await both(4 * SEND_MS);
    for (const d of [a, b]) {
      expect(d.cloud.get()).toMatchObject({ status: 'safe', news: null });
      expect(d.store.get().offline).toBeNull();
    }
  });
  test('on passe de l’un à l’autre : chacun l’apprend une fois', async () => {
    const { a, b, both } = await pair();
    await b.play(3);
    await both(2 * SEND_MS + 20_000);
    expect(a.cloud.get()).toMatchObject({ status: 'safe', news: 'taken' });
    expect(a.tourism()).toBe(4);
    a.cloud.clearNews();
    a.store.closeOffline();
    await b.play(1);
    await both(2 * SEND_MS);
    expect(a.tourism()).toBe(5);
    expect(a.news()).toBeNull();
    // ni fenêtre, ni bilan d'absence : cet appareil n'a pas quitté l'écran
    expect(a.store.get().offline).toBeNull();
  });
  test('un PC resté ouvert sans y toucher ne pose aucune question au téléphone', async () => {
    const { w, a, b, both } = await pair();
    await both(SEND_MS + 60_000);
    // le PC envoie son progrès tout seul, et on touche le téléphone avant son premier échange
    await a.cloud.sync();
    await b.play(1);
    await b.cloud.sync();
    expect(b.cloud.get()).toMatchObject({ status: 'safe', there: null });
    expect(w.game(w.ana)!.levels['tourism']).toBe(2);
    await a.cloud.sync();
    expect(a.tourism()).toBe(2);
    // recommencer à zéro ici tient aussi, malgré lui
    await a.cloud.sync();
    await b.store.reset();
    await a.cloud.sync();
    await b.cloud.sync();
    expect(b.store.get().state.stats.bought).toBe(0);
    expect(b.status()).toBe('safe');
    expect(w.shelf(w.ana)).toEqual([2]);
  });
  test('un PC resté ouvert des jours, bien plus loin que le téléphone : on demande', async () => {
    const { a, b, w } = await pair();
    const far = a.store.get().state;
    await a.store.adopt({ ...far, playedSec: far.playedSec + 7200 });
    await a.cloud.sync();
    await b.play(1);
    await b.cloud.sync();
    expect(b.status()).toBe('choose');
    void w;
  });
});

describe('une note de l’ancienne version', () => {
  test.each([['jamais échangé', { rev: 0, at: null }], ['déjà échangé', { rev: 1, at: T0 }]])('%s, un envoi en suspens : l’échange repart', async (_, seen) => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    if (seen.rev) await a.cloud.signIn();
    await a.stop();
    a.mem.data.set(LINK_KEY, JSON.stringify({ user: w.ana.id, on: true, dirty: true, earned: 0, swap: false, stamp: '00000000-0000-4000-8000-000000000001', ...seen }));
    const again = await device(w, w.ana, { mem: a.mem });
    expect(again.cloud.get()).toMatchObject({ status: 'safe', trouble: null });
    await again.play(1);
    await again.cloud.sync();
    expect(w.game(w.ana)!.levels['tourism']).toBe(2);
  });
});

describe('dire ce qui s’est passé', () => {
  test.each(['here', 'there'] as const)('pendant qu’on lit la question, l’autre appareil envoie son progrès : garder %s ne la repose pas', async (side) => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    const b = await device(w, w.ana, { state: { ...RICH, born: 22 } });
    await b.cloud.signIn();
    expect(b.status()).toBe('choose');
    await a.run(30_000);
    await a.cloud.sync();
    const { playedSec } = w.game(w.ana)!;
    expect(await b.cloud.choose(side)).toBe(true);
    expect(b.cloud.get()).toMatchObject({ status: 'safe', there: null });
    expect(b.tourism()).toBe(side === 'here' ? 1 : 5);
    // et c'est bien la version la plus avancée qui arrive
    if (side === 'there') expect(b.store.get().state.playedSec).toBeGreaterThanOrEqual(playedSec);
  });

  test('reconnecté sans que l’échange passe : la date du dernier envoi reste affichée', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    const { at } = a.cloud.get();
    await a.cloud.signOut();
    a.net.down = true;
    await a.as(w.ana);
    expect(at).not.toBeNull();
    expect(a.cloud.get()).toMatchObject({ status: 'waiting', at });
  });

  test('« Garder » sur cet appareil sans réseau : le choix est pris, et part plus tard', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    const b = await device(w, w.ana, { state: { ...RICH, born: 22 } });
    await b.cloud.signIn();
    expect(b.status()).toBe('choose');
    b.net.down = true;
    expect(await b.cloud.choose('here')).toBe(true);
    expect(b.cloud.get()).toMatchObject({ status: 'waiting', there: null });
    b.net.down = false;
    await b.cloud.sync();
    expect(b.status()).toBe('safe');
    expect(w.game(w.ana)!.levels['tourism']).toBe(1);
    expect(w.shelf(w.ana)).toEqual([5]);
  });

  test('« Garder » celle du compte sans réseau, plusieurs fois : rien ne change et rien ne s’accumule', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.play(4);
    await a.cloud.signIn();
    const b = await device(w, w.ana, { state: { ...RICH, born: 22 } });
    await b.cloud.signIn();
    b.net.down = true;
    for (let i = 0; i < 3; i++) expect(await b.cloud.choose('there')).toBe(false);
    expect(b.status()).toBe('choose');
    b.net.down = false;
    expect(await b.cloud.choose('there')).toBe(true);
    expect(await b.cloud.shelved()).toHaveLength(1);
  });

  test('supprimer son compte efface aussi ses parties mises de côté sur l’appareil, pas celles des autres', async () => {
    const w = world(), a = await device(w, w.ana, { state: RICH });
    await a.cloud.signIn();
    a.mem.data.set(ASIDE_KEY, JSON.stringify([{ at: T0, save: V3, user: w.ana.id }, { at: T0, save: V3, user: w.bob.id }]));
    expect(await a.cloud.remove()).toBe(true);
    expect((JSON.parse(a.mem.data.get(ASIDE_KEY)!) as { user: string }[]).map((x) => x.user)).toEqual([w.bob.id]);
  });
});

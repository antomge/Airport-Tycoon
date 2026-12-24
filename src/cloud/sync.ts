/**
 * L'échange avec le compte. Le jeu tourne toujours sur la sauvegarde de l'appareil : ici, on ne fait que
 * l'envoyer, ou la remplacer quand le compte a avancé ailleurs. Rien n'est jamais perdu sans être mis de côté.
 */
import type { Platform } from '../platform/types.ts';
import { decode, encode, isIntact, isNewer, type SaveFile } from '../app/save.ts';
import type { Store } from '../app/types.ts';
import { createState } from '../sim/index.ts';
import type { GameState } from '../sim/types.ts';
import { decide, matches, since, untouched, versionOf, type Known } from './decide.ts';
import { SESSION_KEY } from './project.ts';
import type { Player, Remote, Server, Written } from './types.ts';

const TICK_MS = 5_000;
export const SEND_MS = 5 * 60_000;
const RETRY_MS = 15_000;
const KEEP_MS = 30 * 86_400_000;
/** parties mises de côté sur l'appareil, tous comptes confondus */
const ASIDES = 20;

export const LINK_KEY = 'airport-tycoon:account';
/** présent : déconnexion demandée. Si la page se ferme avant la fin, elle se termine à l'ouverture suivante. */
export const LEAVING_KEY = 'airport-tycoon:leaving';
/** les parties de l'appareil qui ont cédé la place : on peut les reprendre pendant 30 jours */
export const ASIDE_KEY = 'airport-tycoon:aside';
export const ASKED_KEY = 'airport-tycoon:asked';

/** Ce que cet appareil sait de son compte, gardé à côté de la sauvegarde. Reste après une déconnexion. */
interface Link extends Known {
  user: string;
  on: boolean;
  /** le compte d'où vient la partie de l'appareil, tant qu'elle n'a pas été échangée avec celui de `user` */
  owner: string | null;
  /** une écriture dont on n'a pas eu la réponse, et la partie qu'elle portait : on la renvoie sous le même nom, elle ne comptera qu'une fois */
  stamp: { id: string } & Pick<Known, 'game' | 'acts' | 'lastAct'> | null;
  at: number | null;
}
/** `user` : le compte à qui elle est, null si elle n'en avait pas. `auto` : le joueur n'a rien demandé, elle est aussi dans ce compte. */
interface Aside { at: number; save: string; user: string | null; auto?: boolean }

/**
 * 'off' : pas encore démarré ; 'out' : pas de compte ici ; 'busy' : échange en cours pour la première fois ; 'safe' : partie protégée ;
 * 'waiting' : pas de réseau, on réessaie ; 'choose' : deux parties, au joueur de dire ; 'clock' : horloge en avance ; 'newer' : jeu à mettre à jour
 */
export type CloudStatus = 'off' | 'out' | 'busy' | 'safe' | 'waiting' | 'choose' | 'clock' | 'newer';
export interface Kept { id: string; file: SaveFile; device: string; at: number }
export interface CloudView {
  status: CloudStatus;
  player: Player | null;
  /** dernier envoi réussi */
  at: number | null;
  /** la partie du compte, quand il faut choisir ; une partie neuve, d'identifiant 'new', s'il n'en a pas */
  there: Kept | null;
  /** celle de l'appareil vient d'un autre compte */
  foreign: boolean;
  /**
   * À dire une fois au joueur. 'taken' : partie reprise du compte ; 'gone' : compte supprimé ailleurs ;
   * 'lost' : connexion expirée, il faut se reconnecter ; 'failed' : la connexion n'a pas abouti ;
   * 'unsent' : déconnecté sans réseau, les derniers gestes ne sont que sur l'appareil
   */
  news: 'taken' | 'gone' | 'lost' | 'failed' | 'unsent' | null;
  /** l'appareil d'où vient la partie reprise */
  from: string | null;
  /** on a déjà proposé au joueur de protéger sa partie : une fois suffit */
  asked: boolean;
  /** version PC : la page de Google est ouverte dans le navigateur, on attend le joueur */
  outside: boolean;
  /** pourquoi le dernier échange n'a pas abouti : pour la console, pas pour le joueur */
  trouble: string | null;
}
export interface Cloud {
  get(): CloudView;
  subscribe(fn: () => void): () => void;
  /** `back` : on revient de la page de connexion, avec un code ou sans */
  start(back?: 'code' | 'refused'): Promise<void>;
  stop(): void;
  signIn(): Promise<void>;
  /** renonce à la connexion ouverte dans le navigateur */
  cancel(): void;
  signOut(): Promise<void>;
  sync(): Promise<void>;
  /** les quatre suivantes rendent faux si le réseau n'a pas suivi. Garder la partie d'ici est toujours possible : elle partira plus tard. */
  choose(side: 'here' | 'there'): Promise<boolean>;
  restore(item: Kept): Promise<boolean>;
  remove(): Promise<boolean>;
  shelved(): Promise<Kept[] | null>;
  clearNews(): void;
  /** on vient de le lui proposer */
  ask(): void;
}

const isLink = (x: unknown): x is Link => typeof x === 'object' && x !== null && typeof (x as Link).user === 'string';

export function createCloud(p: Platform, store: Store, open: () => Promise<Server>, uuid = () => crypto.randomUUID() as string): Cloud {
  let view: CloudView = { status: 'off', player: null, at: null, there: null, foreign: false, news: null, from: null, asked: false, outside: false, trouble: null };
  const listeners = new Set<() => void>();
  const show = (next: Partial<CloudView>) => { view = { ...view, ...next }; for (const fn of [...listeners]) fn(); };

  let server: Promise<Server> | null = null;
  // un échec de chargement ne condamne pas les essais suivants
  const connect = () => (server ??= open().catch((e: unknown) => { server = null; throw e; }));

  let detach: (() => void)[] = [];
  let hidden = false;
  let due = 0, failures = 0;
  let seen = store.get();
  /** le joueur sait déjà que cet appareil suit un autre : inutile de le redire à chaque échange */
  let told = false;

  /** Tout passe à la file : un échange ne croise jamais un geste du joueur ni un autre échange. */
  let tail: Promise<unknown> = Promise.resolve();
  function job<T>(work: () => Promise<T>): Promise<T> {
    const done = tail.then(work);
    tail = done.catch(() => {});
    return done;
  }

  // relu à chaque fois : un autre onglet a pu jouer entre-temps
  async function readLink(): Promise<Link | null> {
    try {
      const link: unknown = JSON.parse(await p.storage.get(LINK_KEY) ?? 'null');
      // les premiers essais gardaient un simple texte dans `stamp` : le renvoyer tel quel échouerait à chaque fois
      return isLink(link) ? { ...{ game: 0, acts: 0, lastAct: 0, owner: null }, ...link, stamp: typeof link.stamp?.id === 'string' ? link.stamp : null } : null;
    } catch (e) {
      if (e instanceof SyntaxError) return null;
      throw e;
    }
  }
  const keep = (link: Link) => p.storage.set(LINK_KEY, JSON.stringify(link));
  /** seul l'onglet qui joue échange */
  const playing = () => ['ok', 'unavailable'].includes(store.get().save);

  /** la partie du compte que le joueur est en train de comparer ; null : il n'en a pas */
  let question: Remote | null = null;
  const readable = (r: Remote): Kept | null => { const file = decode(r.save); return file && { id: 'account', file, device: r.device, at: r.at }; };

  async function readAside(): Promise<Aside[]> {
    try {
      const box: unknown = JSON.parse(await p.storage.get(ASIDE_KEY) ?? '[]');
      return (Array.isArray(box) ? box : [{ user: null, ...box as object }]).filter((x: Aside) => typeof x?.save === 'string' && typeof x.at === 'number') as Aside[];
    } catch (e) {
      if (e instanceof SyntaxError) return [];
      throw e;
    }
  }
  async function setAside(file: SaveFile, user: string | null, auto = false) {
    if (untouched(file.state)) return;
    // d'office, une seule par partie : changer souvent de compte ne chasse pas celles que le joueur a écartées
    const others = (await readAside()).filter((x) => !(auto && x.auto && x.user === user && decode(x.save)?.state.born === file.state.born));
    await p.storage.set(ASIDE_KEY, JSON.stringify([{ at: p.now(), save: encode(file), user, auto }, ...others].slice(0, ASIDES)));
  }
  /** à qui est la partie de l'appareil : une partie recommencée depuis n'est plus à personne */
  const ownerOf = (link: Link | null, { born }: GameState) => (link && link.game === born ? link.owner ?? link.user : null);
  /** La connexion s'arrête : la partie de l'appareil reste celle de ce compte, même recommencée et jamais envoyée. */
  function parted(link: Link): Link {
    const { state } = store.get();
    return { ...link, on: false, ...(link.game !== state.born && { rev: null, ...versionOf(state), acts: -1, swap: false, stamp: null }) };
  }

  /** Ce qu'on sait du compte qui vient de se connecter. */
  function meet(old: Link | null, { id: user }: Player): Link {
    const { state } = store.get(), link = old?.on && old.user !== user ? parted(old) : old;
    // recommencée pendant la déconnexion : deux parties différentes, au joueur de dire
    if (link?.user === user) return { ...link, on: true, ...(link.game !== state.born && { rev: null, stamp: null }) };
    // ce que l'ancien compte connaît de cette partie dit si elle est toute à l'abri chez lui
    return { user, on: true, rev: null, game: link?.game ?? 0, acts: link?.swap ? -1 : link?.acts ?? 0, lastAct: link?.lastAct ?? 0, owner: ownerOf(link, state), swap: false, stamp: null, at: null };
  }

  /** Un échange complet. Rend où on en est ; rejette si le réseau ou le stockage manque. */
  async function exchange(): Promise<Partial<CloudView>> {
    let link = await readLink();
    if (!link?.on) return { status: 'out', player: null, at: null, there: null };
    const s = await connect(), player = await s.player();
    if (!player) {
      await keep(parted(link));
      return { status: 'out', player: null, at: null, there: null, news: 'lost' };
    }
    if (link.user !== player.id) link = meet(link, player);

    for (let tries = 0; tries < 6; tries++) {
      const { state, ...file } = await store.peek(), save = encode({ ...file, state });
      // une version ancienne ou vierge, sans que le joueur l'ait voulu, ne remplace pas la partie du compte
      const lost = link.rev !== null && since(link, state) === 'lost';
      if (link.rev !== null && !lost) {
        const again: boolean = link.stamp !== null, stamp: NonNullable<Link['stamp']> = link.stamp ?? { id: uuid(), ...versionOf(state) };
        link = { ...link, stamp };
        await keep(link);
        const done: Written = await (link.swap || state.born !== link.game ? s.replace : s.write)(save, link.rev!, p.device(), stamp.id);
        link = { ...link, stamp: null };
        if (done.ok) {
          const { id: _, ...sent } = stamp;
          link = { ...link, ...sent, rev: done.rev, swap: false, owner: null, at: p.now() };
          await keep(link);
          // la réponse perdue concernait peut-être une partie plus ancienne que celle-ci : on envoie celle-ci maintenant
          if (again) continue;
          return { status: 'safe', player, at: link.at, there: null };
        }
        if (done.why === 'gone') {
          await p.storage.remove(LINK_KEY);
          await s.signOut().catch(() => {});
          return { status: 'out', player: null, at: null, there: null, news: 'gone' };
        }
        await keep(link);
        if (done.why === 'future') return { status: 'clock', player };
        if (done.why === 'invalid') throw new Error('partie refusée');
      }

      const remote = await s.read(), there = remote && readable(remote);
      if (remote && (isNewer(remote.save) || (!there && isIntact(remote.save)))) return { status: 'newer', player };
      if (remote && !there) {
        // la partie du compte est abîmée : on la met de côté au lieu de l'écraser
        link = { ...link, rev: remote.rev, swap: true };
        continue;
      }
      const foreign = link.owner !== null && link.owner !== player.id;
      const verdict = decide(state, link, { owner: link.owner, foreign }, there && there.file.state);
      if (verdict === 'choose') {
        await keep(link);
        question = remote;
        return { status: 'choose', player, foreign, there: there ?? { id: 'new', file: { ...file, state: createState(p.now()) }, device: '', at: p.now() } };
      }
      if (verdict === 'take') {
        const next = there!.file.state, quiet = told || (link.rev !== null && matches(link, next)), hush = quiet && !store.get().offline;
        if (next.born !== state.born) await setAside({ ...file, state }, link.owner ?? link.user, true);
        // refusée si le joueur vient de faire un geste ici : on recommence en le comptant
        if (!await store.adopt(next, state)) { if (!playing()) return {}; continue; }
        link = { ...link, ...versionOf(next), rev: remote!.rev, owner: null, swap: false, stamp: null, at: p.now() };
        await keep(link);
        told = true;
        if (hush) store.closeOffline();
        return { status: 'safe', player, at: link.at, there: null, ...(!quiet && { news: 'taken' as const, from: remote!.device }) };
      }
      // dès maintenant, elle est à ce compte. Et s'il n'en avait pas, il n'y a rien à remplacer.
      link = { ...link, owner: null, rev: remote?.rev ?? 0, ...(!remote && { ...versionOf(state), swap: false }) };
    }
    throw new Error('le compte change sans arrêt');
  }

  /** Un échange, et la suite : quand recommencer, et quoi montrer. */
  async function round(): Promise<boolean> {
    if (!playing()) return false;
    try {
      const next = await exchange();
      failures = 0;
      due = p.now() + SEND_MS;
      show({ ...next, trouble: null });
      return true;
    } catch (e) {
      due = p.now() + Math.min(SEND_MS, RETRY_MS * 2 ** failures++);
      // une question déjà posée reste posée
      show({ trouble: String(e), ...(view.status !== 'choose' && { status: 'waiting' }) });
      return false;
    }
  }
  const sync = () => job(async () => { await round(); });

  /** Oublie la connexion, même sans réseau. */
  async function leave() {
    const link = await readLink().catch(() => null);
    if (link?.on) await keep(parted(link)).catch(() => {});
    await connect().then((s) => s.signOut()).catch(() => {});
    // au cas où le module des comptes ne se serait pas chargé
    await p.storage.remove(SESSION_KEY).then(() => p.storage.remove(LEAVING_KEY)).catch(() => {});
  }

  /** Après une connexion : le compte est-il celui qu'on connaissait déjà ? */
  const arrive = (back: boolean) => job(async () => {
    try {
      const player = await (await connect()).player();
      if (!player) return show({ status: 'out', news: back ? 'failed' : null });
      await p.storage.remove(LEAVING_KEY);
      const link = meet(await readLink(), player);
      await keep(link);
      show({ status: 'busy', player, at: link.at, news: null });
    } catch {
      return show({ status: 'out', news: 'failed' });
    }
    await round();
  });

  function watch() {
    const now = store.get(), old = seen;
    seen = now;
    if (now.state.acts !== old.state.acts) told = false;
    // un déménagement, un Envol, ou cet onglet reprend la partie : ça mérite d'être à l'abri tout de suite
    if (now.state.airport !== old.state.airport || now.state.stats.takeoffs !== old.state.stats.takeoffs || (now.save === 'ok' && old.save === 'other-tab')) due = 0;
  }
  const idle = () => hidden || ['off', 'out', 'choose', 'newer'].includes(view.status);
  function tick() {
    if (idle()) return;
    const now = p.now();
    // une horloge reculée ne fait pas attendre plus longtemps que prévu
    if (now >= due || due - now > SEND_MS) { due = now + SEND_MS; void sync(); }
  }

  return {
    get: () => view,
    subscribe(fn) { listeners.add(fn); return () => void listeners.delete(fn); },
    async start(back) {
      if (view.status !== 'off') return;
      seen = store.get();
      detach = [
        store.subscribe(watch), p.every(TICK_MS, tick),
        p.onPause(() => { if (!idle()) void sync(); hidden = true; }),
        p.onResume(() => { hidden = false; told = false; if (!idle()) void sync(); }),
      ];
      const link = await readLink().catch(() => null), asked = !!link || !!await p.storage.get(ASKED_KEY).catch(() => null);
      if (asked) show({ asked });
      const leaving = await p.storage.get(LEAVING_KEY).catch(() => null) !== null, on = !!link?.on && !leaving;
      if (back !== 'code') show({ status: on ? 'busy' : 'out', at: link?.at ?? null, ...(back && !on && { news: 'failed' }) });
      if (leaving) await job(leave);
      if (back === 'code') return arrive(true);
      if (on) await sync();
    },
    stop() {
      for (const off of detach) off();
      detach = [];
      view = { ...view, status: 'off' };
    },
    async signIn() {
      show({ status: 'busy', news: null });
      try {
        const s = await connect();
        if (s.outside) show({ outside: true });
        await s.signIn();
      } catch {
        return show({ status: 'out', outside: false, news: 'failed' });
      }
      show({ outside: false });
      await arrive(false);
    },
    cancel() { if (view.outside) void connect().then((s) => s.outside?.cancel()); },
    signOut() {
      show({ status: 'busy' });
      void p.storage.set(LEAVING_KEY, '1').catch(() => {});
      return job(async () => {
        // ce qui n'est pas encore parti d'abord, si le réseau le permet
        await round();
        const link = await readLink().catch(() => null), unsent = !!link && since(link, store.get().state) === 'played';
        show({ status: 'busy' });
        await leave();
        show({ status: 'out', player: null, at: null, there: null, ...(unsent && { news: 'unsent' }) });
      });
    },
    sync,
    choose: (side) => job(async () => {
      const { there, foreign } = view;
      if (view.status !== 'choose' || !there) return false;
      try {
        const link = await readLink();
        if (!link?.on) return false;
        const next: Link = { ...link, ...versionOf(there.file.state), rev: question?.rev ?? 0, stamp: null, owner: null };
        if (side === 'here') {
          // si on a encore joué ailleurs entre-temps, l'échange le verra et reposera la question
          await keep({ ...next, swap: true });
          show({ status: 'busy', there: null });
          await round();
          return (view.status as CloudStatus) !== 'choose';
        }
        const fresh = there.id === 'new', s = await connect(), remote = fresh ? null : await s.read(), now = remote && readable(remote);
        // on a encore joué ailleurs : on repose la question. Si l'autre appareil est seulement resté ouvert, sa version du moment convient.
        if (!fresh && !(now && matches(next, now.file.state))) return await round() && (view.status as CloudStatus) === 'safe';
        const file = await store.peek(), state = now?.file.state ?? createState(p.now());
        // celle d'un autre compte ne part pas dans celui-ci : elle attend sur l'appareil, à son nom
        if (foreign) await setAside(file, link.owner);
        else if (!await s.shelve(encode(file), p.device())) await setAside(file, link.user);
        if (!await store.adopt(state)) return false;
        await keep({ ...next, ...versionOf(state), rev: remote?.rev ?? 0, swap: false, at: p.now() });
        show({ status: fresh ? 'busy' : 'safe', at: p.now(), there: null });
        if (fresh) await round();
        return true;
      } catch {
        return false;
      }
    }),
    restore: (item) => job(async () => {
      try {
        const on = (await readLink())?.on;
        // la partie en cours part d'abord au compte : c'est elle qui sera mise de côté
        if (on && !(await round() && view.status === 'safe')) return false;
        const link = await readLink();
        if (link) await keep({ ...link, swap: true });
        if (!on) { const file = await store.peek(); await setAside(file, ownerOf(link, file.state)); }
        if (!await store.adopt(item.file.state)) return false;
        if (on) await round();
        return true;
      } catch {
        return false;
      }
    }),
    remove: () => job(async () => {
      try {
        const s = await connect(), link = await readLink();
        await s.remove();
        await s.signOut().catch(() => {});
        await p.storage.remove(SESSION_KEY);
        await p.storage.remove(LINK_KEY);
        await p.storage.set(ASIDE_KEY, JSON.stringify((await readAside()).filter((x) => x.user !== link?.user)));
        show({ status: 'out', player: null, at: null, there: null });
        return true;
      } catch {
        return false;
      }
    }),
    shelved: () => job(async () => {
      try {
        const link = await readLink(), list: Kept[] = [];
        // trop vieilles, elles ne se montrent plus ; mais une horloge fausse ne doit pas les effacer
        (await readAside()).forEach(({ at, save, user }, i) => {
          const file = p.now() - at < KEEP_MS && (user === null || user === link?.user) ? decode(save) : null;
          if (file) list.push({ id: `ici-${i}`, file, device: p.device(), at });
        });
        if (link?.on) {
          for (const { save, ...rest } of await (await connect()).shelved()) {
            const file = decode(save);
            if (file) list.push({ ...rest, file });
          }
        }
        return list.sort((a, b) => b.at - a.at);
      } catch {
        return null;
      }
    }),
    clearNews: () => show({ news: null }),
    ask() {
      show({ asked: true });
      void p.storage.set(ASKED_KEY, '1').catch(() => {});
    },
  };
}

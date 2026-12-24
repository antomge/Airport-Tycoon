/**
 * L'échange avec le compte. Le jeu tourne toujours sur la sauvegarde de l'appareil : ici, on ne fait que
 * l'envoyer, ou la remplacer quand le compte a avancé ailleurs. Rien n'est jamais perdu sans être mis de côté.
 */
import type { Platform } from '../platform/types.ts';
import { decode, encode, isNewer, type SaveFile } from '../app/save.ts';
import type { Store } from '../app/types.ts';
import { decide, untouched } from './decide.ts';
import type { Player, Remote, Server } from './types.ts';

const TICK_MS = 5_000;
export const SEND_MS = 5 * 60_000;
const RETRY_MS = 15_000;
const KEEP_MS = 30 * 86_400_000;

export const LINK_KEY = 'airport-tycoon:account';
/** la partie de l'appareil remplacée d'office par celle du compte : on peut la reprendre pendant 30 jours */
export const ASIDE_KEY = 'airport-tycoon:aside';

export const ASKED_KEY = 'airport-tycoon:asked';

/** Ce que cet appareil sait de son compte, gardé à côté de la sauvegarde. */
interface Link {
  user: string;
  on: boolean;
  /** numéro de la partie du compte envoyée ou reçue en dernier ; null : aucune */
  rev: number | null;
  /** le joueur a joué ici depuis */
  dirty: boolean;
  /** revenus cumulés lors de cet échange : en avoir moins veut dire que la partie n'est plus la même */
  earned: number;
  /** la prochaine écriture range d'abord la partie du compte parmi les écartées */
  swap: boolean;
  /** une écriture dont on n'a pas eu la réponse : on la renvoie sous le même nom, elle ne comptera qu'une fois */
  stamp: string | null;
  at: number | null;
}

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
  /** la partie du compte, quand il faut choisir */
  there: Kept | null;
  /**
   * À dire une fois au joueur. 'taken' : partie reprise du compte ; 'gone' : compte supprimé ailleurs ;
   * 'lost' : connexion expirée, il faut se reconnecter ; 'failed' : la connexion n'a pas abouti
   */
  news: 'taken' | 'gone' | 'lost' | 'failed' | null;
  /** l'appareil d'où vient la partie reprise */
  from: string | null;
  /** on a déjà proposé au joueur de protéger sa partie : une fois suffit */
  asked: boolean;
}
export interface Cloud {
  get(): CloudView;
  subscribe(fn: () => void): () => void;
  /** `back` : on revient de la page de connexion */
  start(back?: boolean): Promise<void>;
  stop(): void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  sync(): Promise<void>;
  /** les quatre suivantes rendent faux si le réseau n'a pas suivi : rien n'a changé */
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
  let view: CloudView = { status: 'off', player: null, at: null, there: null, news: null, from: null, asked: false };
  const listeners = new Set<() => void>();
  const show = (next: Partial<CloudView>) => { view = { ...view, ...next }; for (const fn of [...listeners]) fn(); };

  let server: Promise<Server> | null = null;
  // un échec de chargement ne condamne pas les essais suivants
  const connect = () => (server ??= open().catch((e: unknown) => { server = null; throw e; }));

  let detach: (() => void)[] = [];
  let hidden = false;
  let due = 0, failures = 0;
  let seen = store.get();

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
      return isLink(link) ? link : null;
    } catch (e) {
      if (e instanceof SyntaxError) return null;
      throw e;
    }
  }
  const keep = (link: Link) => p.storage.set(LINK_KEY, JSON.stringify(link));
  /** seul l'onglet qui joue échange */
  const playing = () => ['ok', 'unavailable'].includes(store.get().save);

  const readable = (r: Remote): Kept | null => { const file = decode(r.save); return file && { id: 'account', file, device: r.device, at: r.at }; };

  async function setAside(file: SaveFile) {
    if (!untouched(file.state)) await p.storage.set(ASIDE_KEY, JSON.stringify({ at: p.now(), save: encode(file) }));
  }

  /** Un échange complet. Rend où on en est ; rejette si le réseau ou le stockage manque. */
  async function exchange(): Promise<Partial<CloudView>> {
    let link = await readLink();
    if (!link?.on) return { status: 'out', player: null, at: null, there: null };
    const s = await connect(), player = await s.player();
    if (!player) {
      await keep({ ...link, on: false });
      return { status: 'out', player: null, at: null, there: null, news: 'lost' };
    }
    if (link.user !== player.id) link = newLink(player.id);

    const { played: start } = store.get();
    for (let tries = 0; tries < 6; tries++) {
      const { played } = store.get(), file = await store.peek();
      // un geste fait pendant un tour précédent n'est pas encore noté : la note attend la fin de l'échange
      if (played !== start) link.dirty = true;
      if (link.rev !== null) {
        const again = link.stamp !== null;
        link.stamp ??= uuid();
        await keep(link);
        const swap = link.swap || file.state.earnedTotal < link.earned;
        const done = await (swap ? s.replace : s.write)(encode(file), link.rev, p.device(), link.stamp);
        link.stamp = null;
        if (done.ok) {
          link.rev = done.rev;
          link.swap = false;
          // la réponse perdue concernait une partie plus ancienne que celle-ci : on envoie celle-ci maintenant
          if (!again) {
            link.earned = file.state.earnedTotal;
            link.at = p.now();
            // un geste fait pendant l'envoi attend son tour à la file, et le remettra à vrai
            link.dirty = false;
          }
          await keep(link);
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

      const remote = await s.read();
      if (remote && isNewer(remote.save)) return { status: 'newer', player };
      const there = remote && readable(remote);
      if (remote && !there) {
        // la partie du compte ne se lit pas : on la met de côté au lieu de l'écraser
        link = { ...link, rev: remote.rev, swap: true };
        continue;
      }
      const verdict = decide({ state: file.state, dirty: link.dirty, known: link.rev }, remote);
      if (verdict === 'choose') {
        await keep(link);
        return { status: 'choose', player, there };
      }
      if (verdict === 'take') {
        await setAside(file);
        // refusée si le joueur vient de faire un geste ici : on recommence en le comptant
        if (!await store.adopt(there!.file.state, played)) { if (!playing()) return {}; continue; }
        link = { ...link, rev: remote!.rev, dirty: false, earned: there!.file.state.earnedTotal, swap: false, at: p.now() };
        await keep(link);
        return { status: 'safe', player, at: link.at, there: null, news: 'taken', from: remote!.device };
      }
      link = { ...link, rev: remote?.rev ?? 0, swap: false };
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
      show(next);
      return true;
    } catch {
      due = p.now() + Math.min(SEND_MS, RETRY_MS * 2 ** failures++);
      // une question déjà posée reste posée
      if (view.status !== 'choose') show({ status: 'waiting' });
      return false;
    }
  }
  const sync = () => job(async () => { await round(); });

  function newLink(user: string): Link {
    return { user, on: true, rev: null, dirty: true, earned: 0, swap: false, stamp: null, at: null };
  }

  /** Après une connexion : le compte est-il celui qu'on connaissait déjà ? */
  const arrive = (back: boolean) => job(async () => {
    try {
      const player = await (await connect()).player();
      if (!player) return show({ status: 'out', news: back ? 'failed' : null });
      const link = await readLink();
      await keep(link?.user === player.id ? { ...link, on: true } : newLink(player.id));
      show({ status: 'busy', player, news: null });
    } catch {
      return show({ status: 'out', news: 'failed' });
    }
    await round();
  });

  function watch() {
    const now = store.get(), old = seen;
    seen = now;
    if (now.played !== old.played) {
      void job(async () => {
        const link = await readLink();
        if (link && !link.dirty) await keep({ ...link, dirty: true });
      }).catch(() => {});
    }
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
        p.onResume(() => { hidden = false; if (!idle()) void sync(); }),
      ];
      const link = await readLink().catch(() => null), asked = !!link || !!await p.storage.get(ASKED_KEY).catch(() => null);
      if (asked) show({ asked });
      if (back) return arrive(true);
      show({ status: link?.on ? 'busy' : 'out', at: link?.at ?? null });
      if (link?.on) await sync();
    },
    stop() {
      for (const off of detach) off();
      detach = [];
      view = { ...view, status: 'off' };
    },
    async signIn() {
      show({ status: 'busy', news: null });
      try {
        await (await connect()).signIn();
      } catch {
        return show({ status: 'out', news: 'failed' });
      }
      await arrive(false);
    },
    signOut: () => job(async () => {
      // ce qui n'est pas encore parti d'abord, si le réseau le permet
      await round();
      const link = await readLink().catch(() => null);
      if (link) await keep({ ...link, on: false }).catch(() => {});
      await connect().then((s) => s.signOut()).catch(() => {});
      show({ status: 'out', player: null, at: null, there: null });
    }),
    sync,
    choose: (side) => job(async () => {
      const { there } = view;
      if (view.status !== 'choose' || !there) return false;
      try {
        const link = await readLink(), s = await connect(), remote = await s.read();
        if (!link) return false;
        // le compte a encore changé pendant que le joueur réfléchissait : on lui montre la nouvelle partie
        if (!remote || remote.at !== there.at) return await round() && (view.status as CloudStatus) === 'safe';
        if (side === 'here') {
          await keep({ ...link, rev: remote.rev, swap: true, stamp: null, dirty: true });
          return await round() && (view.status as CloudStatus) === 'safe';
        }
        const file = await store.peek();
        await setAside(file);
        await s.shelve(encode(file), p.device());
        if (!await store.adopt(there.file.state)) return false;
        await keep({ ...link, rev: remote.rev, dirty: false, earned: there.file.state.earnedTotal, swap: false, stamp: null, at: p.now() });
        show({ status: 'safe', at: p.now(), there: null });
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
        if (link) await keep({ ...link, swap: true, dirty: true });
        if (!on) await setAside(await store.peek());
        if (!await store.adopt(item.file.state)) return false;
        if (on) await round();
        return true;
      } catch {
        return false;
      }
    }),
    remove: () => job(async () => {
      try {
        const s = await connect();
        await s.remove();
        await s.signOut().catch(() => {});
        await p.storage.remove(LINK_KEY);
        show({ status: 'out', player: null, at: null, there: null });
        return true;
      } catch {
        return false;
      }
    }),
    shelved: () => job(async () => {
      try {
        const list: Kept[] = [];
        const box = JSON.parse(await p.storage.get(ASIDE_KEY) ?? 'null') as { at: number; save: string } | null, own = box && decode(box.save);
        if (own && p.now() - box.at < KEEP_MS) list.push({ id: 'aside', file: own, device: p.device(), at: box.at });
        else if (box) await p.storage.remove(ASIDE_KEY);
        if ((await readLink())?.on) {
          for (const { save, ...rest } of await (await connect()).shelved()) {
            const file = decode(save);
            // celle que cet appareil garde aussi n'apparaît qu'une fois
            if (file && save !== box?.save) list.push({ ...rest, file });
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

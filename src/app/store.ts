/** La boucle du jeu : fait avancer les règles, enregistre, et prévient les menus. */
import { adBoost, adDouble, alertOf, autoOn, buy, buyDecor, claimDaily, claimMission, claimStar, collect, computeFlow, countFor, createState, hire, live, move, offline, refill, setAuto, takeOff, useBoost, wear } from '../sim/index.ts';
import type { GameState, OfflineReport, Qty } from '../sim/types.ts';
import type { Platform } from '../platform/types.ts';
import { BACKUP_KEY, MAIN_KEY, VERSION, VOLUMES, decode, encode, isNewer, load, write, type SaveFile } from './save.ts';
import type { SaveStatus, Settings, Store, View } from './types.ts';

const LOOP_MS = 100;
const SAVE_MS = 10_000;
/** au-delà, le jeu considère qu'on était absent : bilan affiché, pas de temps de jeu */
const AWAY_SEC = 60;
/** le temps d'une pub n'est pas une absence, sauf si le joueur part avant d'en revenir */
const AD_SEC = 600;

type Claim = Awaited<ReturnType<Platform['claim']>>;

function merge(a: OfflineReport | null, b: OfflineReport): OfflineReport {
  if (!a) return b;
  return {
    awaySec: a.awaySec + b.awaySec, countedSec: a.countedSec + b.countedSec, cash: a.cash + b.cash,
    pax: a.pax + b.pax, flights: a.flights + b.flights, capped: a.capped || b.capped,
    bought: a.bought + b.bought, moves: a.moves + b.moves, wings: a.wings + b.wings, miles: a.miles + b.miles, double: a.double + b.double,
  };
}

/** `fresh` : la partie d'un nouveau joueur, et celle qu'on retrouve après avoir tout effacé. */
export function createStore(p: Platform, fresh: (now: number) => GameState = createState): Store {
  let state: GameState = fresh(p.now());
  let settings: Settings = { lang: p.language(), reducedMotion: p.prefersReducedMotion(), eco: false, ...VOLUMES };
  let qty: Qty = 1;
  let report: OfflineReport | null = null;
  let collected = 0;
  let status: SaveStatus = 'ok';

  let claim: Claim | null = null;
  let started = false;
  /** cet onglet joue : lui seul avance et écrit */
  let running = false;
  let paused = false;
  /** une pub couvre le jeu */
  let held = false;
  /** le stockage n'a pas pu être lu : on n'écrit rien, pour ne rien écraser */
  let blind = false;
  /** ce que contient le stockage d'après nous ; autre chose de valide = un autre onglet a écrit */
  let known: string | null = null;
  /** la partie en mémoire n'est pas enregistrée */
  let unsaved = false;
  let hasGame = false;
  /** la partie telle que lue à l'ouverture */
  let opened: GameState | null = null;
  let detach: (() => void)[] = [];

  const listeners = new Set<() => void>();
  let view: View | null = null;
  /** l'alerte en cours : elle ne s'éteint pas au même niveau qu'elle s'allume */
  let alert: View['alert'] = null;
  const current = (): View => {
    if (view) return view;
    const flow = computeFlow(state);
    // le pilote s'occupe déjà des services : rien à signaler au joueur
    alert = autoOn(state, 'build') ? null : alertOf(state, flow, alert);
    return (view = { state, flow, alert, settings, qty, offline: report, today: p.today(), collected, save: status });
  };
  const emit = () => { view = null; for (const fn of [...listeners]) fn(); };
  const setStatus = (next: SaveStatus) => { if (status !== next) { status = next; emit(); } };

  /** Les écritures et les changements de vie passent chacun à la file. */
  const queue = () => {
    let tail: Promise<unknown> = Promise.resolve();
    return (job: () => Promise<void>): Promise<void> => {
      const done = tail.then(job);
      tail = done.catch(() => {});
      return done;
    };
  };
  const writes = queue();
  const life = queue();

  /** Fait avancer la partie jusqu'à maintenant. Une horloge reculée ne change que l'horodatage. */
  function advance(resumed = false) {
    const now = p.now();
    const dt = (now - state.lastSeen) / 1000, { airport, stats } = state;
    if (resumed || dt >= AWAY_SEC) {
      const r = offline(state, now);
      state = r.state;
      if (r.report.awaySec >= (held ? AD_SEC : AWAY_SEC)) report = merge(report, r.report);
    } else {
      state = dt > 0 ? { ...live(state, dt), lastSeen: now } : { ...state, lastSeen: now };
    }
    state = refill(state);
    // le pilote automatique a déménagé ou s'est envolé : l'alerte parlait de l'ancien aéroport, et l'étape mérite d'être enregistrée
    if (state.airport !== airport || state.stats.takeoffs !== stats.takeoffs) {
      alert = null;
      if (running && !paused) void save();
    }
  }

  const acted = (s: GameState): GameState => ({ ...s, acts: s.acts + 1, lastAct: Math.max(0, p.now()) });

  /**
   * Joue un coup : fait avancer la partie, applique `act`, prévient les menus. Null si le coup est refusé.
   * Refusé aussi quand le pilote vient de déménager ou de s'envoler pendant cette avance : le joueur visait l'ancien aéroport.
   */
  function turn<T extends { state: GameState }>(act: (s: GameState) => T | null): T | null {
    if (!running) return null;
    const { airport, stats: { takeoffs } } = state;
    advance();
    const done = state.airport === airport && state.stats.takeoffs === takeoffs ? act(state) : null;
    if (done) state = acted(done.state);
    emit();
    return done;
  }
  const simple = (act: (s: GameState) => GameState | null) => turn((s) => { const state = act(s); return state && { state }; }) !== null;

  const snapshot = (): SaveFile => ({ v: VERSION, savedAt: p.now(), state, settings });

  /** Enregistre la partie telle qu'elle est à l'appel. Ne rejette jamais. */
  function save(): Promise<void> {
    const file = snapshot();
    return writes(async () => {
      if (blind) return;
      try {
        const stored = await p.storage.get(MAIN_KEY);
        if (stored !== known && (decode(stored) || isNewer(stored))) return lose(false);
        await write(p.storage, file);
        known = encode(file);
        unsaved = false;
        if (running) setStatus('ok');
      } catch {
        unsaved = true;
        if (running) setStatus('unavailable');
      }
    });
  }

  function halt() {
    running = false;
    paused = false;
    for (const off of detach) off();
    detach = [];
  }

  /** Un autre onglet prend la partie. `flush` : enregistrer d'abord (le garde-fou refuse s'il a déjà écrit). */
  function lose(flush: boolean) {
    if (!running) return;
    let last: Promise<void> = Promise.resolve();
    if (flush) {
      if (!paused) advance();
      last = save();
    }
    halt();
    status = 'other-tab';
    const mine = claim;
    void last.then(() => { if (!running) mine?.release(); });
    emit();
  }

  function attach() {
    detach = [
      p.every(LOOP_MS, () => { if (!paused) { advance(); emit(); } }),
      p.every(SAVE_MS, () => { if (!paused) void save(); }),
      p.onPause(() => {
        if (paused) return;
        advance();
        paused = true;
        void save();
        emit();
      }),
      p.onResume(() => {
        if (!paused) return;
        paused = false;
        advance(true);
        emit();
        void save();
      }),
    ];
  }

  /** Lit la sauvegarde puis, si cet onglet possède la partie, la fait tourner. */
  async function enter(owned: boolean) {
    await writes(async () => {});
    try {
      const stored = await p.storage.get(MAIN_KEY);
      const { file, from } = await load(p.storage);
      if (from === 'newer') {
        status = 'newer';
        emit();
        return;
      }
      blind = false;
      // Une partie jamais enregistrée ne cède la place que si quelqu'un d'autre a écrit depuis.
      const keepMemory = hasGame && unsaved && (stored === known || !file);
      known = stored;
      if (file && !keepMemory) {
        state = file.state;
        alert = null;
        settings = file.settings;
        unsaved = false;
      } else if (!file && !keepMemory && !hasGame) {
        state = fresh(p.now());
      }
      report = null;
      status = 'ok';
    } catch {
      blind = true;
      status = 'unavailable';
    }
    if (!owned) {
      status = 'other-tab';
      emit();
      return;
    }
    hasGame = true;
    running = true;
    opened = state;
    advance(true);
    attach();
    emit();
    await save();
  }

  const onLost = () => lose(true);

  /** Écrit une partie qui n'est pas la suite de la précédente. La secours aussi, sinon l'ancienne pourrait revenir. */
  function overwrite(): Promise<void> {
    const file = snapshot();
    return writes(async () => {
      const raw = encode(file);
      try {
        await p.storage.set(MAIN_KEY, raw);
        known = raw;
        blind = false;
        await p.storage.set(BACKUP_KEY, raw).catch(() => p.storage.remove(BACKUP_KEY));
        unsaved = false;
        setStatus('ok');
      } catch {
        unsaved = true;
        setStatus('unavailable');
      }
    });
  }

  return {
    get: current,
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    opened: () => opened,
    start: () => life(async () => {
      if (started) return;
      started = true;
      try {
        claim = await p.claim(onLost);
      } catch {
        claim = { owned: true, take: async () => {}, release: () => {} };
      }
      await enter(claim.owned);
    }),
    stop: () => life(async () => {
      if (!started) return;
      started = false;
      if (running) {
        if (!paused) advance();
        const last = save();
        halt();
        await last;
      }
      claim?.release();
      claim = null;
    }),
    takeOver: () => life(async () => {
      if (running || !claim) return;
      try {
        await claim.take();
      } catch {
        return;
      }
      await enter(true);
    }),
    reset: () => life(async () => {
      if (!running) return;
      // un geste voulu : une partie vierge sans lui serait celle d'un appareil qui a perdu sa sauvegarde
      state = acted(fresh(p.now()));
      opened = null;
      alert = null;
      report = null;
      emit();
      await overwrite();
    }),
    async peek() {
      const file = snapshot();
      await save();
      return file;
    },
    async adopt(next, from) {
      let done = false;
      await life(async () => {
        if (!running || (from && (from.born !== state.born || from.acts !== state.acts))) return;
        state = next;
        opened = null;
        alert = null;
        report = null;
        // caché, le jeu créditera l'absence à son retour
        if (!paused) advance(true);
        emit();
        await overwrite();
        done = true;
      });
      return done;
    },
    buy: (id) => simple((s) => buy(s, id, countFor(s, id, qty))),
    hire: (id) => simple((s) => hire(s, id)),
    collect() {
      // Sans avancer d'abord : l'action que le joueur voit encore est la sienne.
      const done = running ? collect(state) : null;
      if (!done) return null;
      state = acted(done.state);
      collected++;
      emit();
      return { kind: done.kind, cash: done.cash };
    },
    move() {
      const done = simple((s) => { const next = move(s); if (next) alert = null; return next; });
      if (done) void save();
      return done;
    },
    takeOff() {
      const before = state.wings, done = simple((s) => { const next = takeOff(s); if (next) alert = null; return next && refill(next); });
      if (!done) return null;
      void save();
      return state.wings - before;
    },
    claimMission: (index) => turn((s) => claimMission(s, index))?.miles ?? null,
    claimStar: (id) => turn((s) => claimStar(s, id))?.miles ?? null,
    claimDaily: () => turn((s) => claimDaily(s, p.today()))?.miles ?? null,
    useBoost(id) {
      const done = turn((s) => useBoost(s, id));
      return done && { cash: done.cash };
    },
    hold(on) { held = on; },
    adBoost() {
      const done = simple((s) => adBoost(s, p.today()));
      if (done) void save();
      return done;
    },
    adDouble() {
      const done = turn((s) => report && adDouble(s, report));
      if (!done || !report) return null;
      report = { ...report, cash: report.cash + done.cash, double: 0 };
      emit();
      void save();
      return done.cash;
    },
    buyDecor: (id) => simple((s) => buyDecor(s, id)),
    wear: (id) => simple((s) => wear(s, id)),
    setAuto(id, on) {
      const done = simple((s) => setAuto(s, id, on));
      if (done) void save();
      return done;
    },
    setQty(q) {
      qty = q;
      emit();
    },
    closeOffline() {
      report = null;
      emit();
    },
    setSettings(patch) {
      settings = { ...settings, ...patch };
      emit();
      if (running) void save();
    },
    setTutorialStep(n) {
      if (!running) return;
      state = { ...state, tutorialStep: n };
      emit();
    },
  };
}

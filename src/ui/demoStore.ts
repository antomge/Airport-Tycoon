/** Un faux Store en mémoire, avec les vraies règles : sert à la démo et aux tests des menus. */
import { VERSION } from '../app/save.ts';
import type { SaveStatus, Settings, Store, View } from '../app/types.ts';
import { adBoost, adDouble, alertOf, autoOn, buy, buyDecor, claimDaily, claimMission, claimStar, collect, computeFlow, countFor, createState, hire, live, move, refill, setAuto, takeOff, useBoost, wear } from '../sim/index.ts';
import type { GameState, OfflineReport, Qty } from '../sim/types.ts';

export interface DemoOptions {
  state?: Partial<GameState>;
  settings?: Partial<Settings>;
  qty?: Qty;
  offline?: OfflineReport | null;
  save?: SaveStatus;
  today?: number;
  /** ce qui différait à l'ouverture de la partie */
  opened?: Partial<GameState>;
}
export interface DemoStore extends Store {
  /** change la partie de l'extérieur, comme le ferait la boucle du jeu */
  patch(p: Partial<GameState>): void;
}

export function demoStore(o: DemoOptions = {}): DemoStore {
  let state: GameState = refill({ ...createState(0), ...o.state });
  const today = o.today ?? 20_000;
  let settings: Settings = { lang: 'fr', reducedMotion: false, eco: false, music: 0.5, sound: 0.7, ...o.settings };
  let qty: Qty = o.qty ?? 1, offline = o.offline ?? null, save: SaveStatus = o.save ?? 'ok', collected = 0;
  let view: View | null = null, alert: View['alert'] = null, timer: ReturnType<typeof setInterval> | undefined;
  const fns = new Set<() => void>();
  const emit = () => { view = null; for (const fn of [...fns]) fn(); };
  const swap = (next: GameState | null) => {
    if (next) state = next;
    emit();
    return next !== null;
  };
  const gain = (done: { state: GameState; miles: number } | null) => { swap(done?.state ?? null); return done?.miles ?? null; };
  return {
    get() {
      if (view) return view;
      const flow = computeFlow(state);
      alert = autoOn(state, 'build') ? null : alertOf(state, flow, alert);
      return (view = { state, flow, alert, settings, qty, offline, today, collected, save });
    },
    subscribe(fn) { fns.add(fn); return () => void fns.delete(fn); },
    opened: () => (o.opened ? { ...state, ...o.opened } : null),
    async start() { timer ??= setInterval(() => swap(live(state, 0.1)), 100); },
    async stop() { clearInterval(timer); timer = undefined; },
    buy: (id) => swap(buy(state, id, countFor(state, id, qty))),
    hire: (id) => swap(hire(state, id)),
    collect() {
      const done = collect(state);
      if (!done) return null;
      collected++;
      swap(done.state);
      return { kind: done.kind, cash: done.cash };
    },
    move() { alert = null; return swap(move(state)); },
    takeOff() {
      const before = state.wings, next = takeOff(state);
      if (!next) return null;
      alert = null;
      swap(refill(next));
      return state.wings - before;
    },
    claimMission: (index) => gain(claimMission(state, index)),
    claimStar: (id) => gain(claimStar(state, id)),
    claimDaily: () => gain(claimDaily(state, today)),
    useBoost(id) {
      const done = useBoost(state, id);
      swap(done?.state ?? null);
      return done && { cash: done.cash };
    },
    hold() {},
    adBoost: () => swap(adBoost(state, today)),
    adDouble() {
      const done = offline && adDouble(state, offline);
      if (!done || !offline) return null;
      offline = { ...offline, cash: offline.cash + done.cash, double: 0 };
      swap(done.state);
      return done.cash;
    },
    buyDecor: (id) => swap(buyDecor(state, id)),
    wear: (id) => swap(wear(state, id)),
    setAuto: (id, on) => swap(setAuto(state, id, on)),
    setQty(q) { qty = q; emit(); },
    closeOffline() { offline = null; emit(); },
    setSettings(p) { settings = { ...settings, ...p }; emit(); },
    setTutorialStep(n) { swap({ ...state, tutorialStep: n }); },
    async takeOver() { save = 'ok'; emit(); },
    async peek() { return { v: VERSION, savedAt: state.lastSeen, state, settings }; },
    async adopt(next) { return swap(next); },
    async reset() { alert = null; swap(createState(0)); },
    patch(p) { swap({ ...state, ...p }); },
  };
}

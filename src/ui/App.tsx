/** Toute l'interface du jeu, posée au-dessus de la carte. */
import '@fontsource-variable/lexend';
import './styles.css';
import './goals.css';
import { render } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Ads } from '../app/ads.ts';
import type { Pocket } from '../app/pocket.ts';
import type { Store } from '../app/types.ts';
import type { Cloud } from '../cloud/sync.ts';
import type { SoundId } from '../audio/types.ts';
import { elementName, shortName, t, tn, type Key } from '../content/i18n.ts';
import type { Insets } from '../scene/types.ts';
import { airportOf, autoOn, completion, milestone, takeOffAdvised } from '../sim/index.ts';
import type { ElementId, GameState } from '../sim/types.ts';
import { AccountNews, AccountScreen, ChoiceScreen } from './Account.tsx';
import { Action } from './Action.tsx';
import { EndScreen, FullScreen } from './End.tsx';
import { EnvContext, useCloud, useShown, type Env } from './env.ts';
import { FlownScreen, FlyScreen } from './Flight.tsx';
import { count, money, rate } from './format.ts';
import { isFinished } from './goal.ts';
import { GoalsScreen } from './Goals.tsx';
import { GUIDE, GUIDE_DONE, GUIDE_END, guideStep } from './guide.ts';
import { Guide } from './Guide.tsx';
import { Hud, incomeOf } from './Hud.tsx';
import { measureInsets, pixelVars, sameInsets } from './layout.ts';
import { Nav } from './Nav.tsx';
import { PilotMark, PilotScreen, type PilotNews } from './Pilot.tsx';
import { GoalScreen, MovedScreen, NewerScreen, NoSaveScreen, OfflineScreen, OtherTabScreen, SettingsScreen } from './screens.tsx';
import type { Was } from './Row.tsx';
import { Sheet, type Picked } from './Sheet.tsx';
import { autoCount } from './pilot.ts';
import { TAB_OF, type TabId } from './tabs.ts';

export { money } from './format.ts';

interface UIOptions {
  /** adresse du dossier public, terminée par / */
  base: string;
  /** le joueur s'intéresse à cet élément : la carte peut s'y recentrer */
  onFocus(id: ElementId): void;
  /** place couverte par les menus */
  onInsets(insets: Insets): void;
  onSound?(id: SoundId): void;
  /** les comptes, si cette version du jeu en a */
  cloud?: Cloud | null;
  /** l'application pour téléphone : vibrations et messages */
  pocket?: Pocket | null;
  /** les pubs choisies, si cette version du jeu en a */
  ads?: Ads | null;
  /** on revient de la page de connexion : montrer où on en est */
  back?: boolean;
  /** l'appareil et son navigateur, en quelques mots */
  about?: string;
}
interface Remote {
  select(id: ElementId): void;
  /** la petite action en cours a été touchée sur la carte */
  collect(): void;
}

/** Affiche les menus dans `root`. `select` ouvre la fiche d'un élément touché sur la carte. */
export function mountUI(root: HTMLElement, store: Store, o: UIOptions): Remote {
  const remote: Remote = { select: () => {}, collect: () => {} };
  render(<App store={store} remote={remote} {...o} />, root);
  return { select: (id) => remote.select(id), collect: () => remote.collect() };
}

const ANNOUNCE_MS = 10_000;
/** avec le pilote, l'argent change sans arrêt : on le dit bien moins souvent */
const ANNOUNCE_AUTO_MS = 60_000;
/** un pilote pressé enchaîne les aéroports : le lecteur d'écran n'en entend qu'un de temps en temps */
const NEWS_GAP_MS = 10_000;
/** le temps qu'il faut pour voir que l'aéroport a changé : un toucher parti avant visait encore l'ancien */
const REACT_MS = 400;
/** le temps de voir la dernière étoile s'allumer, ou le dernier niveau s'acheter, avant la fête */
const PARTY_MS = 900;
/** au-delà, en secondes de jeu, ce n'est plus la même partie qui avance : on vient d'en charger une autre */
const LEAP_SEC = 60;
/** `goal` est ouvert par le joueur ; `goals` : missions, succès et Boutique ; `fly` demande de confirmer l'Envol */
type Screen = 'settings' | 'account' | 'goal' | 'moved' | 'goals' | 'fly' | 'flown' | 'pilot';
/** ce que ces fenêtres proposent n'a plus de sens dès que l'aéroport change */
const STALE: readonly (Screen | null)[] = ['goal', 'moved', 'fly'];

function App({ store, remote, base, onFocus, onInsets, onSound, cloud = null, pocket = null, ads = null, back = false, about = '' }: UIOptions & { store: Store; remote: Remote }) {
  // App ne suit que ce qui change la structure de l'écran, jamais l'argent : chaque pièce suit ses propres valeurs.
  const view = useShown(store, (v) => ({
    airport: v.state.airport, settings: v.settings, offline: v.offline, save: v.save, step: guideStep(v), savedStep: v.state.tutorialStep,
    advised: takeOffAdvised(v.state), finished: isFinished(v.state), whole: completion(v.state).part >= 1, life: v.state.stats.takeoffs,
  }))!;
  const { airport, step, advised, finished, whole, life } = view, { lang } = view.settings;
  const calm = view.settings.reducedMotion; // au premier lancement, ce réglage suit celui de l'appareil
  const [tab, setTab] = useState<TabId>('services');
  const [pick, setPick] = useState<Picked | null>(null);
  const [screen, setScreen] = useState<Screen | null>(back ? 'account' : null);
  const account = useCloud(cloud).view;
  /** « Décider plus tard » : la question revient à la prochaine ouverture du jeu */
  const [postponed, setPostponed] = useState(false);
  const [warned, setWarned] = useState(false);
  /** Ailes du dernier Envol, pour l'arrivée */
  const [gained, setGained] = useState(0);
  /** le conseil de s'envoler a été vu dans l'onglet : son repère se tait jusqu'au prochain */
  const [seen, setSeen] = useState(false);
  const [pilotNews, setPilotNews] = useState<PilotNews | null>(null);
  /** les deux fêtes, en attente d'un écran libre */
  const [ended, setEnded] = useState(false), [full, setFull] = useState(false);
  const [dpr, setDpr] = useState(window.devicePixelRatio || 1);
  const root = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null);
  const news = useRef<HTMLDivElement>(null), purse = useRef<HTMLSpanElement>(null);

  /** ce geste a déjà fait son bruit */
  const heard = useRef(false);

  const env = useMemo<Env>(() => ({
    sound: (id) => { heard.current = true; onSound?.(id); },
    store, cloud, pocket, ads, about, lang, airport,
    say: (text) => { if (news.current) news.current.textContent = text; },
    tr: (key: Key, vars) => t(lang, key, vars),
    trn: (key, n, vars) => tn(lang, key, n, { n: count(Math.floor(n), lang), ...vars }),
    nameOf: (id) => elementName(lang, airport, id),
    shortOf: (id) => shortName(lang, airport, id),
    icon: (name) => `${base}art/icons/${name}.png`,
  }), [store, cloud, lang, airport, base]);

  const show = (id: ElementId, fromMap: boolean) => {
    const def = airportOf(store.get().state).elements.find((e) => e.id === id);
    if (!def) return;
    setTab(TAB_OF[def.family]);
    setPick((p) => ({ id, n: (p?.n ?? 0) + 1, fromMap }));
  };
  const openTab = (next: TabId) => {
    setTab(next);
    setPick(null);
  };
  remote.select = (id) => {
    if (busy || performance.now() < swapped.current + REACT_MS) return;
    show(id, true);
    env.sound('tap');
  };

  // Une fiche désignée par la carte ou par « le goulot » vient à l'écran.
  useEffect(() => {
    if (!pick) return;
    const row = list.current?.querySelector(`[data-row="${pick.id}"]`);
    row?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [pick]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Place couverte par les menus, à chaque changement de taille ou de zoom.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    let last: Insets | null = null;
    const read = () => {
      setDpr(window.devicePixelRatio || 1);
      const now = measureInsets(el);
      if (last && sameInsets(last, now)) return;
      last = now;
      // Pour ce qui vit hors des menus, comme le message affiché quand la carte manque.
      for (const [edge, px] of Object.entries(now)) document.documentElement.style.setProperty(`--menu-${edge}`, `${px}px`);
      onInsets(now);
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    for (const part of el.querySelectorAll('[data-part]')) watch.observe(part);
    window.addEventListener('resize', read);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', read);
    };
  }, []);

  // Le montant est annoncé toutes les 10 secondes au plus, et seulement s'il a changé.
  useEffect(() => {
    let at = -Infinity, said = '';
    const announce = () => {
      const now = performance.now(), seen = store.get();
      if (now - at < (autoCount(seen.state).on ? ANNOUNCE_AUTO_MS : ANNOUNCE_MS)) return;
      const text = t(lang, 'hud.cash', { cash: money(seen.state.cash, lang), rate: rate(incomeOf(seen), lang) });
      at = now;
      if (text !== said && purse.current) purse.current.textContent = said = text;
    };
    announce();
    return store.subscribe(announce);
  }, [store, lang]);

  /** la partie d'il y a un instant, pour voir ce qui vient de lui arriver */
  const before = useRef(store.opened() ?? store.get().state), mine = useRef(false);
  /** heure du dernier changement d'aéroport que le joueur n'a pas demandé, et du dernier dit à voix haute */
  const swapped = useRef(-Infinity), told = useRef(-Infinity), parties = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lost = useRef(false);

  const pilotDid = ({ airport: to, wings }: GameState, was: GameState) => {
    const flown = wings > was.wings, now = performance.now();
    const text = env.tr(flown ? 'auto.flown' : 'auto.moved'), value = flown ? `+${env.trn('wings.n', wings - was.wings)}` : env.tr(`airport.${to}`);
    setPilotNews({ text, value, n: now });
    if (now - told.current < NEWS_GAP_MS) return;
    told.current = now;
    onSound?.(flown ? 'fly' : 'move');
    env.say(`${text}. ${value}.`);
  };
  /** Regarde ce qui a changé. `own` : le joueur vient lui-même de déménager ou de s'envoler. */
  const follow = (own = false) => {
    if (mine.current) return;
    const view = store.get(), was = before.current, now = view.state, lived = now.playedSec - was.playedSec;
    before.current = now;
    const same = now.airport === was.airport && now.stats.takeoffs === was.stats.takeoffs;
    if (!same && !own) {
      swapped.current = performance.now();
      setPick(null);
      setScreen((s) => (STALE.includes(s) ? null : s));
      // sa fiche va disparaître : le clavier ne doit pas se perdre avec elle
      lost.current = !!document.activeElement?.closest('.sheet-in');
    }
    // une autre partie vient d'être chargée, ou tout a été effacé : il ne s'est rien passé, et rien ne reste à fêter
    if (!(lived >= 0 && lived <= LEAP_SEC)) {
      parties.current.splice(0).forEach(clearTimeout);
      setEnded(false);
      setFull(false);
      return;
    }
    if (!same && !own && !view.offline && autoOn(now, now.wings > was.wings ? 'fly' : 'move')) pilotDid(now, was);
  };
  const latest = useRef(follow);
  latest.current = follow;
  useEffect(() => store.subscribe(() => latest.current()), [store]);
  useEffect(() => () => parties.current.forEach(clearTimeout), []);

  // Chaque fête a lieu une seule fois dans toute la partie. L'étape enregistrée retient lesquelles sont passées :
  // atteinte pendant une absence, même jeu fermé, la fête attend le retour du joueur.
  const party = (due: number, open: (on: boolean) => void) => parties.current.push(setTimeout(() => { if (guideStep(store.get()) <= due) open(true); }, PARTY_MS));
  const endDue = finished && step <= GUIDE.end, fullDue = whole && step <= GUIDE.full;
  useEffect(() => { if (endDue) party(GUIDE.end, setEnded); }, [endDue]);
  useEffect(() => { if (fullDue) party(GUIDE.full, setFull); }, [fullDue]);

  /** Un coup du joueur qui change d'aéroport. S'il est refusé, c'est peut-être que le pilote a été plus rapide. */
  const act = <T,>(go: () => T): T => {
    mine.current = true;
    const done = go();
    mine.current = false;
    follow(done !== null && done !== false);
    return done;
  };
  const moveOn = () => {
    if (!act(() => store.move())) return;
    env.sound('move');
    openTab('services');
    setScreen('moved');
  };
  const flyOff = () => {
    const gain = act(() => store.takeOff());
    if (gain === null) return;
    env.sound('fly');
    setGained(gain);
    openTab('services');
    setScreen('flown');
  };

  // La prise en main avance dès que l'action est faite, même dans un autre ordre.
  useEffect(() => { if (step !== view.savedStep) store.setTutorialStep(step); }, [step, view.savedStep]);

  useEffect(() => {
    if (!advised) setSeen(false);
    else if (tab === 'flight') {
      setSeen(true);
      if (step === GUIDE.flight) store.setTutorialStep(GUIDE.auto);
    }
  }, [advised, tab, step]);

  const bought = (id: ElementId, from: number, to: number, was: Was) => {
    const name = env.nameOf(id), boost = 2 ** (milestone(to) - milestone(from));
    env.sound(from === 0 ? 'open' : boost > 1 ? 'milestone' : 'buy');
    if (from === 0) env.say(env.tr('buy.opened', { name }));
    else if (was === 'slow' && store.get().alert !== id) env.say(env.tr('buy.freed', { name, level: to }));
    else env.say(boost > 1 ? env.tr('buy.boost', { name, level: to, n: boost }) : env.tr('buy.done', { name, level: to }));
    // Le décor vient de changer : on le montre.
    if (from === 0 || boost > 1) onFocus(id);
    if (step === GUIDE.slow && was) store.setTutorialStep(GUIDE.slow + 1);
  };

  const close = () => setScreen(null), toFlight = () => { close(); openTab('flight'); };
  const openPilot = () => {
    setScreen('pilot');
    setPilotNews(null);
    if (step === GUIDE.auto) store.setTutorialStep(GUIDE.end);
  };
  const signIn = () => { cloud?.clearNews(); setScreen('account'); };
  /** le premier déménagement montre qu'on tient à sa partie : c'est le moment de proposer, une seule fois */
  const moved = () => {
    const ask = !!cloud && account?.status === 'out' && !account.asked;
    if (ask) cloud.ask();
    setScreen(ask ? 'account' : null);
  };
  const heardOf = account?.news && account.news !== 'failed' && account.news !== 'unsent' ? account.news : null;
  const modal = view.save === 'other-tab' ? <OtherTabScreen key="other" />
    : view.save === 'newer' ? <NewerScreen key="newer" />
    : account?.status === 'choose' && account.there && !postponed && (!screen || screen === 'account') ? <ChoiceScreen key={`choice${account.there.at}`} there={account.there} foreign={account.foreign} onLater={() => { setPostponed(true); close(); }} />
    : view.offline ? <OfflineScreen key="offline" report={view.offline} from={heardOf === 'taken' ? account!.from : null} onSeen={() => { if (heardOf === 'taken') cloud!.clearNews(); }} />
    : view.save === 'unavailable' && !warned ? <NoSaveScreen key="nosave" onClose={() => setWarned(true)} />
    : heardOf && (!screen || screen === 'account') ? <AccountNews key={heardOf} news={heardOf} from={account!.from} onClose={() => cloud!.clearNews()} onSignIn={signIn} />
    : ended && !screen ? <EndScreen key="end" sudden onClose={() => setEnded(false)} onFlight={() => { setEnded(false); toFlight(); }} />
    : full && (!screen || screen === 'goals') ? <FullScreen key="full" onClose={() => setFull(false)} />
    : screen === 'settings' ? <SettingsScreen key="settings" onClose={close} onReset={() => { close(); openTab('services'); }} onAccount={() => setScreen('account')} />
    : screen === 'account' ? <AccountScreen key="account" onClose={close} onChoose={() => setPostponed(false)} />
    : screen === 'goal' ? (finished ? <EndScreen key="end" sudden={false} onClose={close} onFlight={toFlight} /> : <GoalScreen key="goal" onClose={close} onMove={moveOn} onFlight={toFlight} />)
    : screen === 'pilot' ? <PilotScreen key="pilot" onClose={close} />
    : screen === 'goals' ? <GoalsScreen key="goals" onClose={close} />
    : screen === 'fly' ? <FlyScreen key="fly" onClose={close} onTakeOff={flyOff} />
    : screen === 'flown' ? <FlownScreen key="flown" gain={gained} onClose={close} />
    : screen === 'moved' ? <MovedScreen key="moved" onClose={moved} />
    : null;

  // Le focus revient là où il était, une fois les menus de nouveau actifs, même après plusieurs fenêtres d'affilée.
  const busy = modal !== null, origin = useRef<Element | null>(null);
  if (busy) origin.current ??= document.activeElement;
  useLayoutEffect(() => {
    if (busy) return;
    const el = origin.current;
    origin.current = null;
    // après un Envol, le bouton d'origine n'existe plus : l'onglet ouvert prend sa place
    const back = el?.isConnected ? el : el && document.getElementById(`tab-${tab}`);
    if (back instanceof HTMLElement) back.focus({ preventScroll: true });
  }, [busy]);
  useLayoutEffect(() => {
    if (lost.current && !busy) document.getElementById(`tab-${tab}`)?.focus({ preventScroll: true });
    lost.current = false;
  }, [airport, life]);

  /** heure où le doigt s'est posé ; null au clavier, ou une fois le toucher fini */
  const aimed = useRef<number | null>(null);
  /** Retient ce qui visait encore l'ancien aéroport : le doigt trouverait sous lui un tout autre bouton. */
  const guard = (e: MouseEvent) => {
    const down = e.type === 'pointerdown', at = (down || e.detail === 0 ? null : aimed.current) ?? e.timeStamp;
    aimed.current = down ? e.timeStamp : null;
    heard.current = false;
    if (at < swapped.current + REACT_MS && e.target instanceof Element && e.target.closest('.stage')) e.stopImmediatePropagation();
  };
  /** Tout bouton répond : par son propre bruit, sinon par un petit « toc ». */
  const knock = (e: MouseEvent) => {
    if (!heard.current && e.target instanceof Element && e.target.closest('button')) env.sound('tap');
  };

  return (
    <EnvContext.Provider value={env}>
      <div class="ui" ref={root} style={pixelVars(dpr)} data-calm={calm || undefined} onPointerDownCapture={guard} onClickCapture={guard} onClick={knock}>
        <div class="stage" inert={busy}>
          <Hud purse={purse} onSettings={() => setScreen('settings')} onWings={() => openTab('flight')}
            onMiles={() => {
              setScreen('goals');
              if (step === GUIDE.goals) store.setTutorialStep(GUIDE.goals + 1);
            }}
            onGoal={() => {
              setScreen('goal');
              if (step === GUIDE.goal) store.setTutorialStep(GUIDE.goal + 1);
            }} />
          <Action remote={remote} busy={busy} />
          <PilotMark news={pilotNews} busy={busy} onDone={() => setPilotNews(null)} onOpen={openPilot} />
          <Sheet tab={tab} pick={pick} list={list} onBought={bought} onFly={() => setScreen('fly')} onPilot={openPilot}
            onPick={(id) => {
              if (pick?.id === id) return setPick(null);
              show(id, false);
              onFocus(id);
            }}
            onShow={(id) => { show(id, true); onFocus(id); }} />
          <Nav tab={tab} seen={seen} onTab={openTab} />
          {!busy && step < GUIDE_DONE && (
            <Guide tab={tab} step={step} calm={calm} onSkip={() => store.setTutorialStep(GUIDE_END)} onOk={() => store.setTutorialStep(step + 1)} />
          )}
        </div>
        {modal}
        <div class="sr" aria-live="polite" ref={news} />
      </div>
    </EnvContext.Provider>
  );
}

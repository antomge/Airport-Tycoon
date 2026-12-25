/**
 * Les menus seuls, sur fond d'herbe. Adresses utiles :
 * demo.html?screen=offline|move|moved|settings|othertab|nosave|last|end|full|tutorial|goals|fly|flown|pilot
 * &lang=fr|en &airport=regional|national|international|hub|megahub &cash=12480 &level=12 &tab=shops &qty=max &step=2 &away=36000 &calm=1
 * &team=3 (ou 3,0,1) &event=vip|rush|bag &left=12 &rush=24 &boost=7140 &open=gate &still=1
 * &wings=12 &ahead=22 (Ailes à gagner) &miles=123 &page=missions|awards|market &done=0.6 (part des missions et des succès) &taken=1 (cadeau du jour pris)
 * &auto=build,grow (tâches du pilote allumées, ou all) &did=move|fly (ce que le pilote fait au bout d'une seconde) &stars=3 (étoiles de chaque succès) &decor=1 (toutes les décorations)
 * au retour : &bought=128 &moves=2 &gained=40
 */
import { AIRPORTS } from '../content/airports.ts';
import { WING_UNIT } from '../content/envol.ts';
import { EVENTS } from '../content/events.ts';
import { AWARDS } from '../content/goals.ts';
import { DECORS } from '../content/market.ts';
import { AUTOS, computeFlow, createState, offlineCap, rankOf, refill } from '../sim/index.ts';
import type { GameState, OfflineReport, Qty, StatId } from '../sim/types.ts';
import { mountUI } from './App.tsx';
import { demoStore } from './demoStore.ts';
import { GUIDE_DONE } from './guide.ts';

const q = new URLSearchParams(location.search), num = (key: string) => (q.has(key) ? Number(q.get(key)) : null);
const screen = q.get('screen');
const asked = Object.values(AIRPORTS).find((a) => a.id === q.get('airport'))?.id;
const airport = screen === 'end' || screen === 'last' || screen === 'full' ? 'megahub' : asked ?? (screen === 'fly' || screen === 'flown' ? 'international' : 'aerodrome');
const air = AIRPORTS[airport], reached = screen === 'move' || screen === 'moved' || screen === 'end';
const [services = 0, shops = services, runway = services] = (q.get('team') ?? '0').split(',').map(Number);
const event = Object.values(EVENTS).find((e) => e.kind === q.get('event'));
const auto = q.get('auto') ?? '', stars = num('stars') ?? (screen === 'full' ? 3 : 0), decorated = q.has('decor') || screen === 'full';
const level = num('level') ?? (reached ? air.goalServiceLevel : null);

const wings = num('wings') ?? 0, ahead = num('ahead') ?? (screen === 'fly' || screen === 'flown' ? 22 : 0), done = num('done') ?? 0.6, TODAY = 20_000;
/** l'argent gagné en tout qui mérite ce nombre d'Ailes */
const earned = wings + ahead ? (wings + ahead) ** 2 * WING_UNIT * (1 + 1e-9) : air.goal * 1.8;

let state: GameState = {
  ...createState(Date.now()), airport,
  cash: num('cash') ?? (screen === 'tutorial' ? air.startCash : 12_480),
  levels: Object.fromEntries(air.elements.map((e, i) => [
    e.id, level ?? (screen === 'tutorial' ? e.startLevel : e.startLevel && 12 - ((i * 5) % 9)),
  ])),
  earnedHere: reached ? air.goal : num('earned') ?? air.goal * 0.64, earnedTotal: earned, earnedRun: earned, pax: 48_210, flights: 1_376,
  wings, miles: num('miles') ?? 46, boost: num('boost') ?? 0, daily: { day: q.has('taken') ? TODAY : 0, count: 3 },
  tutorialStep: screen === 'tutorial' ? num('step') ?? 0 : num('step') ?? GUIDE_DONE,
  team: { services, shops, runway }, event: event ? { kind: event.kind, left: num('left') ?? event.stays } : null, rush: num('rush') ?? 0,
  auto: Object.fromEntries(AUTOS.map((id) => [id, auto === 'all' || auto.split(',').includes(id)])) as GameState['auto'],
  stars: Object.fromEntries(Object.values(AWARDS).map((a) => [a.id, stars])) as GameState['stars'],
};
if (decorated) state.decor.owned = Object.values(DECORS).filter((d) => d.miles > 0).map((d) => d.id);
// Chaque compteur à `done` de son prochain palier : au-delà de 1, les récompenses sont prêtes.
for (const { count, steps: [first] } of Object.values(AWARDS)) if (count in state.stats) state.stats[count as StatId] = Math.floor(first * done);
state.stats.airports = rankOf(airport);
state = refill(state);
state.missions = state.missions.map((m, i) => ({ ...m, from: m.from - Math.floor(m.target * Math.min(1, done + i * 0.15)) }));

function report(): OfflineReport {
  const awaySec = num('away') ?? 11_640, countedSec = Math.min(awaySec, offlineCap(state)), f = computeFlow(state), min = countedSec / 60;
  return {
    awaySec, countedSec, cash: f.income * countedSec, pax: (f.departures + f.arrivals) * min, flights: f.flights * min,
    capped: awaySec > countedSec, bought: num('bought') ?? 0, moves: num('moves') ?? 0, wings: num('gained') ?? 0, miles: num('reward') ?? 0, double: 0,
  };
}

const wanted = q.get('qty');
const qty: Qty = wanted === 'max' ? 'max' : wanted === '10' ? 10 : 1;
const store = demoStore({
  state, qty,
  settings: { lang: q.get('lang') === 'en' ? 'en' : 'fr', reducedMotion: q.has('calm'), music: num('music') ?? 0.5, sound: num('sound') ?? 0.7 },
  today: TODAY,
  offline: screen === 'offline' ? report() : null,
  save: screen === 'othertab' ? 'other-tab' : screen === 'nosave' ? 'unavailable' : 'ok',
});

const ui = mountUI(document.getElementById('ui')!, store, {
  base: import.meta.env.BASE_URL,
  onFocus: (id) => console.info('focus', id),
  onSound: (id) => console.info('son', id),
  onInsets: (i) => console.info('insets', JSON.stringify(i)),
});
Object.assign(window, { store, ui });
// Le pilote agit derrière les menus, comme dans la boucle du jeu.
const did = q.get('did');
if (did) setTimeout(() => {
  const { state } = store.get(), to = did === 'fly' ? AIRPORTS.aerodrome : AIRPORTS[AIRPORTS[state.airport].next ?? 'aerodrome'];
  store.patch({
    airport: to.id, levels: Object.fromEntries(to.elements.map((e) => [e.id, e.startLevel && 20])), cash: to.startCash, earnedHere: 0,
    ...(did === 'fly' && { wings: state.wings + 40, stats: { ...state.stats, takeoffs: state.stats.takeoffs + 1 } }),
  });
}, num('wait') ?? 1000);
if (screen === 'full') setTimeout(() => store.patch({ stars: { ...store.get().state.stars, pax: 2 } }), 100), setTimeout(() => store.patch({ stars: { ...store.get().state.stars, pax: 3 } }), 250);

// Ouvre les écrans par les vrais boutons, comme un joueur.
const press = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
const then = (...steps: string[]) => steps.forEach((s, i) => setTimeout(press, 60 * (i + 1), s));
if (screen === 'settings') then('.gear');
if (screen === 'move' || screen === 'end' || screen === 'last') then('.goal');
if (screen === 'pilot') then('#tab-flight', '[data-guide=auto]');
if (screen === 'moved') then('.goal', '.actions .btn:last-child');
if (screen === 'goals') {
  then('.miles-pill');
  setTimeout(press, 650, `#page-${q.get('page') ?? 'missions'}`);
}
if (screen === 'fly' || screen === 'flown') then('#tab-flight', '[data-guide=fly]');
if (screen === 'flown') setTimeout(press, 1400, '[data-fly=go]');
if (q.has('tab')) then(`#tab-${q.get('tab')}`, ...(q.has('open') ? [`[data-row="${q.get('open')}"] .row-main`] : []));
if (!q.has('still')) void store.start();

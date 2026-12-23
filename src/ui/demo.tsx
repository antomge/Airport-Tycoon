/**
 * Les menus seuls, sur fond d'herbe. Adresses utiles :
 * demo.html?screen=offline|move|moved|settings|othertab|nosave|end|tutorial
 * &lang=fr|en &airport=regional|national &cash=12480 &level=12 &tab=shops &qty=max &step=2 &away=36000 &calm=1
 * &team=3 (ou 3,0,1) &event=vip|rush|bag &left=12 &rush=24 &open=gate &still=1
 */
import { AIRPORTS } from '../content/airports.ts';
import { OFFLINE_CAP_SEC, computeFlow, createState } from '../sim/index.ts';
import { EVENTS } from '../content/events.ts';
import type { GameState, OfflineReport, Qty } from '../sim/types.ts';
import { mountUI } from './App.tsx';
import { demoStore } from './demoStore.ts';
import { GUIDE_END } from './guide.ts';

const q = new URLSearchParams(location.search), num = (key: string) => (q.has(key) ? Number(q.get(key)) : null);
const screen = q.get('screen');
const asked = Object.values(AIRPORTS).find((a) => a.id === q.get('airport'))?.id;
const airport = screen === 'end' ? 'national' : asked ?? 'aerodrome';
const air = AIRPORTS[airport], reached = screen === 'move' || screen === 'moved' || screen === 'end';
const [services = 0, shops = services, runway = services] = (q.get('team') ?? '0').split(',').map(Number);
const event = Object.values(EVENTS).find((e) => e.kind === q.get('event'));
const level = num('level') ?? (reached ? air.goalServiceLevel : null);

const state: GameState = {
  ...createState(Date.now()), airport,
  cash: num('cash') ?? (screen === 'tutorial' ? air.startCash : 12_480),
  levels: Object.fromEntries(air.elements.map((e, i) => [
    e.id, level ?? (screen === 'tutorial' ? e.startLevel : e.startLevel && 12 - ((i * 5) % 9)),
  ])),
  earnedHere: reached ? air.goal : num('earned') ?? air.goal * 0.64, earnedTotal: air.goal * 1.8, pax: 48_210, flights: 1_376,
  tutorialStep: screen === 'tutorial' ? num('step') ?? 0 : GUIDE_END,
  team: { services, shops, runway }, event: event ? { kind: event.kind, left: num('left') ?? event.stays } : null, rush: num('rush') ?? 0,
};

function report(): OfflineReport {
  const awaySec = num('away') ?? 11_640, countedSec = Math.min(awaySec, OFFLINE_CAP_SEC), f = computeFlow(state), min = countedSec / 60;
  return {
    awaySec, countedSec, cash: f.income * countedSec, pax: (f.departures + f.arrivals) * min, flights: f.flights * min,
    capped: awaySec > countedSec,
  };
}

const wanted = q.get('qty');
const qty: Qty = wanted === 'max' ? 'max' : wanted === '10' ? 10 : 1;
const store = demoStore({
  state, qty,
  settings: { lang: q.get('lang') === 'en' ? 'en' : 'fr', reducedMotion: q.has('calm') },
  offline: screen === 'offline' ? report() : null,
  save: screen === 'othertab' ? 'other-tab' : screen === 'nosave' ? 'unavailable' : 'ok',
});

const ui = mountUI(document.getElementById('ui')!, store, {
  base: import.meta.env.BASE_URL,
  onFocus: (id) => console.info('focus', id),
  onInsets: (i) => console.info('insets', JSON.stringify(i)),
});
Object.assign(window, { store, ui });

// Ouvre les écrans par les vrais boutons, comme un joueur.
const press = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
const then = (...steps: string[]) => steps.forEach((s, i) => setTimeout(press, 60 * (i + 1), s));
if (screen === 'settings') then('.gear');
if (screen === 'move' || screen === 'end') then('.goal');
if (screen === 'moved') then('.goal', '.actions .btn:last-child');
if (q.has('tab')) then(`#tab-${q.get('tab')}`, ...(q.has('open') ? [`[data-row="${q.get('open')}"] .row-main`] : []));
if (!q.has('still')) void store.start();

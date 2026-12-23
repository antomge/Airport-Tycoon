/**
 * Les menus seuls, sur fond d'herbe. Adresses utiles :
 * demo.html?screen=offline|move|moved|settings|othertab|nosave|end|tutorial
 * &lang=fr|en &airport=regional &cash=12480 &level=12 &tab=shops &qty=max &step=2 &away=36000 &calm=1
 */
import { AIRPORTS } from '../content/airports.ts';
import { OFFLINE_CAP_SEC, computeFlow, createState } from '../sim/index.ts';
import type { AirportId, GameState, OfflineReport, Qty } from '../sim/types.ts';
import { mountUI } from './App.tsx';
import { demoStore } from './demoStore.ts';
import { GUIDE_END } from './guide.ts';

const q = new URLSearchParams(location.search), num = (key: string) => (q.has(key) ? Number(q.get(key)) : null);
const screen = q.get('screen');
const airport: AirportId = q.get('airport') === 'regional' || screen === 'end' ? 'regional' : 'aerodrome';
const air = AIRPORTS[airport], reached = screen === 'move' || screen === 'moved' || screen === 'end';
const level = num('level') ?? (reached ? air.goalServiceLevel : null);

const state: GameState = {
  ...createState(Date.now()), airport,
  cash: num('cash') ?? (screen === 'tutorial' ? air.startCash : 12_480),
  levels: Object.fromEntries(air.elements.map((e, i) => [
    e.id, level ?? (screen === 'tutorial' ? e.startLevel : e.startLevel && 12 - ((i * 5) % 9)),
  ])),
  earnedHere: reached ? air.goal : num('earned') ?? air.goal * 0.64, earnedTotal: air.goal * 1.8, pax: 48_210, flights: 1_376,
  tutorialStep: screen === 'tutorial' ? num('step') ?? 0 : GUIDE_END,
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
if (q.has('tab')) then(`#tab-${q.get('tab')}`);
if (!q.has('still')) void store.start();

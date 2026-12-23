// @vitest-environment happy-dom
import { act } from 'preact/test-utils';
import { render } from 'preact';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { t } from '../content/i18n.ts';
import { costOf } from '../sim/index.ts';
import type { ElementId, GameState } from '../sim/types.ts';
import { mountUI } from './App.tsx';
import { demoStore, type DemoOptions, type DemoStore } from './demoStore.ts';
import { GUIDE, GUIDE_END, guideCue, guideStep } from './guide.ts';
import { HOLD_EVERY_MS, HOLD_WAIT_MS } from './hold.ts';
import { iconSize } from './layout.ts';

const RICH = 1e30;
let root: HTMLElement;

function mount(o: DemoOptions = {}) {
  const store = demoStore({ ...o, state: { tutorialStep: GUIDE_END, ...o.state } });
  const onFocus = vi.fn<(id: ElementId) => void>(), onInsets = vi.fn();
  let ui = { select: (_: ElementId) => {} };
  act(() => { ui = mountUI(root, store, { base: './', onFocus, onInsets }); });
  return { store, onFocus, onInsets, ui };
}
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
/** la dernière annonce faite au lecteur d'écran */
const news = () => all('[aria-live]').at(-1)!.textContent;
const buyButton = (id: ElementId) => $(`[data-guide="buy-${id}"]`);
/** un vrai toucher se termine par un clic dont `detail` vaut 1 ; le clavier envoie 0 */
const click = (el: Element, detail = 1) => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })); });
const pointer = (el: Element, type: string) =>
  act(() => { el.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, button: 0, pointerId: 1 })); });
const key = (el: Element, k: string, more: KeyboardEventInit = {}) =>
  act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more })); });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const patch = (store: DemoStore, p: Partial<GameState>) => act(() => store.patch(p));
const level = (store: DemoStore, id: ElementId) => store.get().state.levels[id] ?? 0;
const levels = (airport: 'aerodrome' | 'regional', n: number) =>
  Object.fromEntries(AIRPORTS[airport].elements.map((e) => [e.id, n])) as GameState['levels'];

/** un vrai goulot : les bagages traitent trois fois moins de monde que le reste */
const JAMMED: GameState['levels'] = { checkin: 4, baggage: 1, gate: 3, vending: 0, tourism: 3 };

beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  act(() => render(null, root));
  root.remove();
  vi.useRealTimers();
});

describe('acheter', () => {
  test('toucher le bouton appelle store.buy une fois', () => {
    const { store } = mount({ state: { cash: RICH } });
    const spy = vi.spyOn(store, 'buy'), b = buyButton('checkin');
    pointer(b, 'pointerdown');
    wait(80);
    pointer(b, 'pointerup');
    click(b);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('checkin');
  });

  test('sans argent, le bouton est désactivé mais le prix reste lisible', () => {
    const { store } = mount({ state: { cash: 0 } });
    const b = buyButton('checkin');
    expect(b.getAttribute('aria-disabled')).toBe('true');
    expect(b.textContent).toMatch(/\d.*\$/);
    click(b);
    expect(level(store, 'checkin')).toBe(1);
    expect(news()).toMatch(/Il te manque .*\$/);
    patch(store, { cash: RICH });
    expect(buyButton('checkin').getAttribute('aria-disabled')).toBe('false');
  });

  test('garder appuyé répète après 400 ms, 8 fois par seconde, sans achat de trop au relâchement', () => {
    const { store } = mount({ state: { cash: RICH } });
    const spy = vi.spyOn(store, 'buy'), b = buyButton('checkin');
    pointer(b, 'pointerdown');
    wait(HOLD_WAIT_MS - 1);
    expect(spy).toHaveBeenCalledTimes(0);
    wait(1);
    expect(spy).toHaveBeenCalledTimes(1);
    wait(HOLD_EVERY_MS * 8);
    expect(spy).toHaveBeenCalledTimes(9);
    pointer(b, 'pointerup');
    click(b);
    wait(2000);
    expect(spy).toHaveBeenCalledTimes(9);
    click(b);
    expect(spy).toHaveBeenCalledTimes(10);
  });

  test.each(['pointercancel', 'pointerleave', 'blur'])('%s arrête la répétition', (type) => {
    const { store } = mount({ state: { cash: RICH } });
    const spy = vi.spyOn(store, 'buy'), b = buyButton('checkin');
    pointer(b, 'pointerdown');
    wait(HOLD_WAIT_MS + HOLD_EVERY_MS);
    expect(spy).toHaveBeenCalledTimes(2);
    if (type === 'blur') act(() => { window.dispatchEvent(new Event('blur')); });
    else pointer(b, type);
    wait(3000);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  test('changer d’onglet pendant un appui prolongé arrête tout', () => {
    const { store } = mount({ state: { cash: RICH } });
    const spy = vi.spyOn(store, 'buy');
    pointer(buyButton('checkin'), 'pointerdown');
    wait(HOLD_WAIT_MS);
    click($('#tab-planes'));
    wait(3000);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('au clavier : le clic compte, et Entrée gardée enfoncée ne s’emballe pas', () => {
    const { store } = mount({ state: { cash: RICH } });
    const spy = vi.spyOn(store, 'buy'), b = buyButton('checkin');
    pointer(b, 'pointerdown');
    wait(HOLD_WAIT_MS);
    pointer(b, 'pointerleave');
    click(b, 0);
    expect(spy).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 10; i++) key(b, 'Enter', { repeat: true });
    expect(spy.mock.calls.length).toBeLessThanOrEqual(3);
  });

  test('ouvrir : « Ouvrir » devient une fiche normale, et la carte montre la nouveauté', () => {
    const { store, onFocus } = mount({ state: { cash: RICH } });
    click($('#tab-shops'));
    expect(buyButton('vending').textContent).toContain('Ouvrir');
    pointer(buyButton('vending'), 'pointerdown');
    wait(2000);
    expect(level(store, 'vending')).toBe(0);
    click(buyButton('vending'));
    expect(level(store, 'vending')).toBe(1);
    expect($('.cheer').textContent).toContain('Ouvert');
    expect(onFocus).toHaveBeenCalledWith('vending');
    expect($('[data-row=vending]').textContent).toContain('Niv. 1');
    wait(3000);
    expect($('.cheer')).toBeNull();
  });

  test('palier : « ×2 ! » s’affiche, mais pas pour une partie simplement rechargée', () => {
    const { store } = mount({ state: { cash: RICH, levels: { ...levels('aerodrome', 9) } } });
    click(buyButton('checkin'));
    expect($('.cheer').textContent).toMatch(/×2\s!/);
    wait(3000);
    patch(store, { levels: levels('aerodrome', 60) });
    expect($('.cheer')).toBeNull();
  });

  test('la quantité choisie s’affiche sur le bouton', () => {
    const { store } = mount({ state: { cash: RICH } });
    click(all('.sheet-head .qty button')[1]!);
    expect(store.get().qty).toBe(10);
    expect(buyButton('checkin').textContent).toContain('×10');
    click(buyButton('checkin'));
    expect(level(store, 'checkin')).toBe(11);
  });
});

describe('fiches', () => {
  test('circuit équilibré : aucune alerte, ni fiche, ni onglet, et la phrase le dit', () => {
    const { store } = mount();
    expect(store.get().flow.bottleneck).toBe('checkin');
    expect(all('.row[data-slow], .slow, .nav .dot')).toEqual([]);
    expect($('.hint').textContent).toContain('aucun goulot');
  });

  test('régler le goulot : l’alerte disparaît partout et la fiche le fête', () => {
    const { store } = mount({ state: { cash: RICH, levels: JAMMED } });
    let clicks = 0;
    while (store.get().alert && clicks < 20) { click(buyButton('baggage')); clicks++; }
    expect(clicks).toBeGreaterThan(1);
    expect($('.cheer').textContent).toContain('Débloqué');
    expect(all('.row[data-slow], .slow')).toEqual([]);
    expect($('.hint').textContent).toContain('aucun goulot');
  });

  test('le goulot porte un repère écrit, une phrase l’explique et y conduit', () => {
    const { store, onFocus } = mount({ state: { levels: JAMMED } });
    const slow = store.get().alert!;
    expect(slow).toBe('baggage');
    expect(all('.row[data-slow]').map((r) => r.dataset.row)).toEqual([slow]);
    expect($(`[data-row=${slow}]`).textContent).toContain('Goulot');
    expect($('.hint').textContent).toContain('ralentit tout le circuit');
    click($('.hint'));
    expect(onFocus).toHaveBeenCalledWith(slow);
  });

  test('select ouvre le bon onglet et déplie la fiche ; un élément absent est ignoré', () => {
    const { ui } = mount();
    act(() => ui.select('tourism'));
    expect($('#tab-planes').getAttribute('aria-selected')).toBe('true');
    expect($('[data-row=tourism]').dataset.open).toBe('true');
    act(() => ui.select('security'));
    expect($('#tab-planes').getAttribute('aria-selected')).toBe('true');
  });

  test('chaque élément des deux aéroports a sa fiche, dans les deux langues', () => {
    for (const airport of ['aerodrome', 'regional'] as const) {
      for (const lang of ['fr', 'en'] as const) {
        mount({ state: { airport, levels: levels(airport, 12) }, settings: { lang } });
        const seen = (['services', 'shops', 'planes'] as const).flatMap((tab) => {
          click($(`#tab-${tab}`));
          return all('.row').map((r) => r.dataset.row);
        });
        expect(seen.sort()).toEqual(AIRPORTS[airport].elements.map((e) => e.id).sort());
        expect(root.textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
        act(() => render(null, root));
      }
    }
  });

  test('Équipe et Envol expliquent ce qu’ils apporteront', () => {
    mount();
    click($('#tab-team'));
    expect($('.sheet').textContent).toContain(t('fr', 'team.text'));
    click($('.wings'));
    expect($('.sheet').textContent).toContain(t('fr', 'flight.text'));
  });

  test('onglets au clavier', () => {
    mount();
    key($('#tab-services'), 'ArrowRight');
    expect($('#tab-shops').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe('tab-shops');
    key($('#tab-shops'), 'End');
    expect($('#tab-flight').getAttribute('aria-selected')).toBe('true');
    expect(all('[role=tab][tabindex="0"]')).toHaveLength(1);
  });
});

describe('fenêtres', () => {
  const dialog = () => root.querySelector<HTMLElement>('[role=dialog]');
  const actions = () => all('.actions .btn');

  test('retour après absence : le bilan se ferme par le bouton ou Échap', () => {
    const { store } = mount({ offline: { awaySec: 99_999, countedSec: 28_800, cash: 1.24e6, pax: 12_000.7, flights: 31.9, capped: true } });
    expect(dialog()!.textContent).toMatch(/\+1,24\sM\$/);
    expect(dialog()!.textContent).toMatch(/8\sh/);
    expect(dialog()!.textContent).toMatch(/12\s000/);
    expect($('.stage').inert).toBe(true);
    key(dialog()!, 'Escape');
    expect(store.get().offline).toBeNull();
    expect(dialog()).toBeNull();
    expect($('.stage').inert).toBe(false);
  });

  test('le focus reste dans la fenêtre et revient au bouton d’origine', () => {
    mount();
    $('.gear').focus();
    click($('.gear'));
    expect(document.activeElement).toBe(dialog());
    const stops = [...dialog()!.querySelectorAll('button')];
    stops.at(-1)!.focus();
    key(stops.at(-1)!, 'Tab');
    expect(document.activeElement).toBe(stops[0]);
    key(stops[0]!, 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe(stops.at(-1));
    key(dialog()!, 'Escape');
    expect(document.activeElement).toBe($('.gear'));
    click($('.gear'));
    click($('.card .link'));
    key(dialog()!, 'Escape');
    key(dialog()!, 'Escape');
    expect(document.activeElement).toBe($('.gear'));
  });

  test('déménager : avant, l’action, puis l’accueil dans le nouvel aéroport', () => {
    const { store } = mount({ state: { earnedHere: AIRPORTS.aerodrome.goal, levels: levels('aerodrome', AIRPORTS.aerodrome.goalServiceLevel) } });
    expect($('.goal').textContent).toContain('Déménager');
    click($('.goal'));
    expect(dialog()!.textContent).toContain('Turbopropulseur');
    click(actions()[1]!);
    expect(store.get().state.airport).toBe('regional');
    expect(dialog()!.textContent).toContain('Bienvenue');
    click(actions()[0]!);
    expect(dialog()).toBeNull();
    expect(all('.row')).toHaveLength(5);
  });

  test('objectif en cours : la barre explique ce qui manque', () => {
    mount({ state: { earnedHere: AIRPORTS.aerodrome.goal } });
    expect($('.goal').textContent).toContain('0/3');
    click($('.goal'));
    expect(dialog()!.textContent).toContain('Services au niveau');
    expect(actions()).toHaveLength(1);
  });

  test('fin de l’étape : s’ouvre seule quand l’objectif est atteint en jouant, et le jeu continue', () => {
    const { goal, goalServiceLevel } = AIRPORTS.regional;
    const state = { airport: 'regional' as const, levels: levels('regional', goalServiceLevel), earnedHere: goal * 0.999, playedSec: 5000 };
    const { store } = mount({ state });
    expect(dialog()).toBeNull();
    patch(store, { earnedHere: goal, playedSec: 5000.1 });
    expect(dialog()!.textContent).toContain('L’aéroport national arrive bientôt');
    wait(400);
    click(actions()[0]!);
    expect(dialog()).toBeNull();
    patch(store, { playedSec: 5000.2 });
    expect(dialog()).toBeNull();
    click(buyButton('checkin'));
  });

  test('fin de l’étape : une partie rechargée déjà finie n’ouvre rien', () => {
    const { goal, goalServiceLevel } = AIRPORTS.regional;
    const { store } = mount();
    patch(store, { airport: 'regional', levels: levels('regional', goalServiceLevel), earnedHere: goal, playedSec: 9000 });
    expect(dialog()).toBeNull();
    expect($('.goal').textContent).toContain('Objectif atteint');
  });

  test('autre onglet : bloque le jeu jusqu’à « Jouer ici »', async () => {
    const { store } = mount({ save: 'other-tab' });
    key(dialog()!, 'Escape');
    expect(dialog()).not.toBeNull();
    const spy = vi.spyOn(store, 'takeOver');
    await act(async () => { actions()[0]!.click(); });
    expect(spy).toHaveBeenCalledOnce();
    expect(dialog()).toBeNull();
  });

  test('partie d’une version plus récente : bloque le jeu et propose de recharger', () => {
    mount({ save: 'newer' });
    key(dialog()!, 'Escape');
    expect(dialog()!.textContent).toContain('version plus récente');
    expect(actions().map((b) => b.textContent)).toEqual(['Recharger']);
  });

  test('chaque bouton annonce un gain en $/s ; un gain nul se voit et s’explique', () => {
    // les niveaux de la partie qui a révélé le défaut : une Porte très en avance
    const { store } = mount({ state: { cash: 6616, levels: { checkin: 32, baggage: 27, gate: 51, vending: 2, tourism: 40 } } });
    for (const b of all('.buy small')) expect(b.textContent).toMatch(/\+.*\$\/s$/);
    expect(buyButton('gate').textContent).toMatch(/\+0\s\$\/s/);
    expect(all('.buy[data-idle]').map((b) => b.dataset.guide)).toEqual(['buy-gate']);
    expect($('[data-row=gate] .meta').textContent).toMatch(/3\s672 pass\.\/min/);
    expect($('[data-row=gate] .more').textContent).toMatch(/ne rapporte rien.*Accueil/);
    expect($('[data-row=checkin] .more').textContent).not.toContain('ne rapporte rien');
    // l'Accueil rattrape la Porte : elle rapporte de nouveau
    patch(store, { levels: { ...store.get().state.levels, checkin: 100, baggage: 100, tourism: 100 } });
    expect(all('.buy[data-idle]').map((b) => b.dataset.guide)).not.toContain('buy-gate');
  });

  test('avions pleins : aucun service ne rapporte, la phrase envoie vers les avions sans alerte', () => {
    const { store, onFocus } = mount({ state: { levels: { checkin: 9, baggage: 9, gate: 9, vending: 0, tourism: 4 } } });
    expect(store.get().alert).toBeNull();
    expect(all('.buy[data-idle]')).toHaveLength(3);
    expect(all('.slow, .nav .dot')).toEqual([]);
    expect($('.hint').textContent).toContain('améliore tes avions');
    click($('.hint'));
    expect(onFocus).toHaveBeenCalledWith('tourism');
    expect($('#tab-planes').getAttribute('aria-selected')).toBe('true');
  });

  test('sauvegarde impossible : prévenu une fois, puis un repère reste sur les réglages', () => {
    mount({ save: 'unavailable' });
    click(actions()[0]!);
    expect(dialog()).toBeNull();
    expect($('.gear').getAttribute('aria-label')).toContain('sauvegarde impossible');
    click($('.gear'));
    expect(dialog()!.textContent).toContain('Sauvegarde impossible');
  });

  test('réglages : langue, animations, économie', () => {
    const { store } = mount();
    click($('.gear'));
    const [motion, eco] = all('[role=switch]');
    click(motion!);
    click(eco!);
    expect(store.get().settings).toMatchObject({ reducedMotion: true, eco: true });
    expect($('.ui').dataset.calm).toBe('true');
    click($('[lang=en]'));
    expect(dialog()!.textContent).toContain('Settings');
    expect(document.documentElement.lang).toBe('en');
  });

  test('recommencer demande deux confirmations', () => {
    const { store } = mount({ state: { cash: 5000 } });
    const spy = vi.spyOn(store, 'reset');
    click($('.gear'));
    click($('.card .link'));
    click($('.actions .danger'));
    expect(spy).not.toHaveBeenCalled();
    click($('.actions .danger'));
    expect(spy).toHaveBeenCalledOnce();
    expect(dialog()).toBeNull();
  });
});

describe('prise en main', () => {
  const start = (s: Partial<GameState> = {}) => mount({ state: { tutorialStep: 0, ...s } });
  const bubble = () => root.querySelector<HTMLElement>('.bubble');
  const step = (store: DemoStore) => store.get().state.tutorialStep;

  test('avance quand l’action est faite, dans l’ordre utile au joueur, jusqu’au bout', () => {
    const { store } = start({ cash: RICH });
    expect(bubble()!.textContent).toContain('Accueil');
    click(buyButton('checkin'));
    expect(step(store)).toBe(GUIDE.plane);
    expect(bubble()!.textContent).toContain('avions');
    click($('#tab-planes'));
    click(buyButton('tourism'));
    expect(step(store)).toBe(GUIDE.goal);
    expect(bubble()!.textContent).toContain('Remplis cette barre');
    click($('.bubble .btn'));
    expect(step(store)).toBe(GUIDE.vending);
    expect(bubble()!.textContent).toContain('Boutiques');
    click($('#tab-shops'));
    expect(bubble()!.textContent).toContain('Distributeur');
    click(buyButton('vending'));
    expect(step(store)).toBe(GUIDE_END);
    expect(bubble()).toBeNull();
  });

  test('ce qui est déjà fait est sauté, quel que soit l’ordre', () => {
    const { store } = start({ cash: RICH });
    click($('#tab-planes'));
    click(buyButton('tourism'));
    click($('#tab-shops'));
    click(buyButton('vending'));
    expect(step(store)).toBe(GUIDE.checkin);
    click($('#tab-services'));
    click(buyButton('checkin'));
    expect(step(store)).toBe(GUIDE.goal);
    click($('.bubble .btn'));
    expect(step(store)).toBe(GUIDE_END);
  });

  test('le goulot s’explique au premier vrai goulot, pas avant', () => {
    const { store } = start({ tutorialStep: GUIDE.slow, cash: 0 });
    expect(bubble()).toBeNull();
    patch(store, { levels: JAMMED });
    expect(bubble()!.textContent).toContain('Un goulot');
    click($('.bubble .btn'));
    expect(step(store)).toBe(GUIDE.vending);
  });

  test('améliorer le goulot vaut « Compris ! », améliorer autre chose non', () => {
    const { store } = start({ tutorialStep: GUIDE.slow, cash: RICH, levels: JAMMED });
    click(buyButton('checkin'));
    expect(step(store)).toBe(GUIDE.slow);
    click(buyButton('baggage'));
    expect(step(store)).toBe(GUIDE.vending);
  });

  test('sans goulot, la boutique n’attend pas', () => {
    const { store } = start({ tutorialStep: GUIDE.slow, cash: 0 });
    patch(store, { cash: RICH });
    expect(step(store)).toBe(GUIDE.vending);
    expect(bubble()!.textContent).toContain('Boutiques');
  });

  test.each([['tourism', GUIDE.plane], ['vending', GUIDE.vending]] as const)('%s : aucune bulle tant que le joueur ne peut pas payer', (id, at) => {
    const { store } = start({ tutorialStep: at, cash: 0 });
    const cost = costOf(store.get().state, id, 1);
    expect(bubble()).toBeNull();
    patch(store, { cash: cost * 0.99 });
    expect(bubble()).toBeNull();
    patch(store, { cash: cost });
    expect(bubble()).not.toBeNull();
    expect(step(store)).toBe(at);
  });

  test('ouvrir l’objectif termine cette étape, et elle seule', () => {
    const { store } = start({ tutorialStep: GUIDE.goal, cash: 0 });
    click($('.goal'));
    expect(step(store)).toBe(GUIDE.slow);
    act(() => render(null, root));
    const early = start({ tutorialStep: GUIDE.checkin });
    click($('.goal'));
    expect(step(early.store)).toBe(GUIDE.checkin);
  });

  test('se passe en un geste, et ne revient pas', () => {
    const { store } = start();
    click($('.bubble .link'));
    expect(step(store)).toBe(GUIDE_END);
    expect(bubble()).toBeNull();
  });

  test('reprend à la bonne étape après rechargement, et finit après un déménagement', () => {
    const { store } = start({ tutorialStep: GUIDE.goal });
    expect(bubble()!.textContent).toContain('Remplis cette barre');
    expect(guideStep({ state: { ...store.get().state, airport: 'regional', levels: levels('regional', 1) }, alert: null })).toBe(GUIDE_END);
  });

  test('chaque bulle montre un bouton qui existe', () => {
    for (const at of [GUIDE.checkin, GUIDE.slow, GUIDE.plane, GUIDE.goal, GUIDE.vending]) {
      const { store } = start({ tutorialStep: at, cash: RICH, ...(at === GUIDE.slow && { levels: JAMMED }) });
      for (const tab of ['services', 'shops', 'planes', 'team', 'flight'] as const) {
        click($(`#tab-${tab}`));
        const cue = guideCue(store.get(), at, tab)!;
        expect($(`[data-guide="${cue.target}"]`), `${at} ${tab}`).not.toBeNull();
      }
      act(() => render(null, root));
    }
  });
});

describe('fluidité', () => {
  test('un battement de la partie ne touche qu’au compteur, pas aux fiches', () => {
    const { store } = mount({ state: { cash: 5e8, earnedHere: 10 } });
    const touched = new Set<string>(), watch = new MutationObserver(() => {});
    watch.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 1; i <= 20; i++) patch(store, { cash: 5e8 + i * 1e6, playedSec: i / 10 });
    for (const m of watch.takeRecords()) {
      const el = m.target instanceof Element ? m.target : m.target.parentElement!;
      touched.add(el.closest('.counter') ? 'compteur' : `${m.type} ${el.className}`);
    }
    expect([...touched]).toEqual(['compteur']);
  });

  test('si le montant affiché ne change pas, rien n’est écrit', () => {
    const { store } = mount({ state: { cash: 5e8 } });
    const watch = new MutationObserver(() => {});
    watch.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 1; i <= 20; i++) patch(store, { cash: 5e8 + i, playedSec: i / 10 });
    expect(watch.takeRecords()).toHaveLength(0);
  });

  test('une fiche de l’ancien aéroport ne casse rien quand la partie change sous elle', () => {
    const { store } = mount({ state: { airport: 'regional', levels: levels('regional', 5), cash: RICH } });
    expect(all('.row')).toHaveLength(5);
    act(() => { void store.reset(); });
    expect(all('.row')).toHaveLength(3);
  });
});

test('le montant est annoncé au plus toutes les 10 secondes', () => {
  const { store } = mount({ state: { cash: 100 } });
  const live = $('.cash [aria-live]'), first = live.textContent;
  for (let i = 1; i < 90; i++) {
    wait(100);
    patch(store, { cash: 100 + i * 50 });
  }
  expect(live.textContent).toBe(first);
  wait(1500);
  patch(store, { cash: 9999 });
  expect(live.textContent).not.toBe(first);
});

test('la place couverte par les menus est donnée dès l’affichage', () => {
  const { onInsets } = mount();
  expect(onInsets).toHaveBeenCalledWith({ top: 0, right: 0, bottom: expect.any(Number), left: 0 });
});

test('une icône occupe un nombre entier de pixels d’écran par pixel dessiné', () => {
  for (const dpr of [1, 1.25, 1.5, 1.75, 2, 2.625, 3, 3.5, 4]) {
    for (const slot of [32, 48, 96]) {
      const size = iconSize(slot, dpr);
      expect((size * dpr) / 32 % 1).toBeCloseTo(0, 6);
      expect(size / slot).toBeGreaterThan(0.7);
      expect(size / slot).toBeLessThan(1.4);
    }
  }
});

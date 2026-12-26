// @vitest-environment happy-dom
import { act } from 'preact/test-utils';
import { describe, expect, test, vi } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { EVENTS, HELP_SHARE, RUSH_BOOST } from '../content/events.ts';
import { t } from '../content/i18n.ts';
import { BOOST_FACTOR } from '../content/market.ts';
import { TEAM } from '../content/team.ts';
import { collect, computeFlow, costOf, countFor, createState, eventCash, gainOf, play, teamCost, teamGain } from '../sim/index.ts';
import type { ElementId, EventKind, GameState, TeamId } from '../sim/types.ts';
import type { DemoStore } from './demoStore.ts';
import { brief, rate } from './format.ts';
import { nextUp } from './gain.ts';
import { GUIDE, GUIDE_END, guideCue, guideStep } from './guide.ts';
import { levels, RICH, setup } from './harness.ts';
import { HOLD_EVERY_MS, HOLD_WAIT_MS } from './hold.ts';
import { iconSize } from './layout.ts';

const { mount, unmount, page, $, all, dialog, actions, news, buyButton, click, pointer, key, wait, patch } = setup();
const level = (store: DemoStore, id: ElementId) => store.get().state.levels[id] ?? 0;

/** un vrai goulot : les bagages traitent trois fois moins de monde que le reste */
const JAMMED: GameState['levels'] = { checkin: 4, baggage: 1, gate: 3, vending: 0, tourism: 3 };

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
  test('circuit équilibré : aucune alerte, et la phrase nomme ce qui fera gagner plus et y conduit', () => {
    const { store, onFocus } = mount();
    expect(store.get().flow.bottleneck).toBe('checkin');
    expect(all('.row[data-slow], .slow, .nav .dot')).toEqual([]);
    expect($('.hint').textContent).toMatch(/Pour gagner plus.*Accueil/);
    click($('.hint'));
    expect(onFocus).toHaveBeenCalledWith('checkin');
    expect($('[data-row=checkin]').dataset.open).toBe('true');
  });

  test('deux services à égalité : la phrase et les fiches disent d’améliorer les deux', () => {
    const { store } = mount();
    const capacity = (id: 'checkin' | 'gate', n: number) => computeFlow({ ...store.get().state, levels: { ...levels('aerodrome', 200), [id]: n } }).capacity[id]!;
    const tied = Array.from({ length: 60 * 60 }, (_, i) => [1 + (i % 60), 1 + Math.floor(i / 60)] as const).find(([a, b]) => capacity('checkin', a) === capacity('gate', b))!;
    patch(store, { levels: { ...levels('aerodrome', 200), checkin: tied[0], gate: tied[1] } });
    expect($('.hint').textContent).toMatch(/Accueil et Porte/);
    expect($('[data-row=checkin] .wait').textContent).toBe('À égalité avec Porte');
    expect($('[data-row=gate] .wait').textContent).toBe('À égalité avec Accueil');
    patch(store, { cash: RICH });
    click(buyButton('checkin'));
    expect($('[data-row=checkin] .wait').textContent).toMatch(/^Attend\s: Porte$/);
    expect($('.hint').textContent).toMatch(/plus.*Porte\.$/);
  });

  // la partie d'un testeur : Bagages s'allumait à 330 $ pour +0,6 $/s, Accueil et Porte restaient pâles à 45 $ les deux pour +0,8 $/s
  const TIED: GameState['levels'] = { checkin: 15, baggage: 25, gate: 10, vending: 1, tourism: 37 };
  const dim = () => all('.buy[data-idle]').map((b) => b.dataset.guide), gainText = (id: ElementId) => buyButton(id).querySelector('small')!.textContent;

  test('à égalité : les services à améliorer s’allument, et l’autre pâlit même s’il rapporte un peu', () => {
    const { store } = mount({ state: { cash: 1391, levels: TIED } });
    expect(dim()).toEqual(['buy-baggage']);
    expect(gainText('baggage')).toMatch(/^\+0,6\s\$\/s$/);
    click(buyButton('checkin'));
    expect(dim()).toEqual(['buy-checkin', 'buy-baggage']);
    click(buyButton('gate'));
    expect(store.get().flow.departures).toBe(192);
  });

  test('à égalité : le bouton annonce ce que les services rapportent ensemble', () => {
    const { store } = mount({ state: { cash: 1391, levels: TIED } }), before = store.get().flow.income;
    expect(gainText('checkin')).toMatch(/^\+0,8\s\$\/s à 2$/);
    expect(gainText('gate')).toBe(gainText('checkin'));
    click(buyButton('checkin'));
    expect(gainText('checkin')).toMatch(/^\+0\s\$\/s$/);
    expect(gainText('gate')).toMatch(/^\+0,8\s\$\/s$/);
    click(buyButton('gate'));
    expect(rate(store.get().flow.income - before, 'fr', true)).toMatch(/^\+0,8\s/);
  });

  test('à égalité avec les Bagages, qui rapportent aussi seuls : les deux s’allument et le disent', () => {
    mount({ state: { cash: 5000, levels: { checkin: 50, baggage: 36, gate: 32, vending: 1, tourism: 50 } } });
    expect(dim()).toEqual(['buy-checkin']);
    for (const id of ['baggage', 'gate'] as const) expect(gainText(id)).toMatch(/^\+2,8\s\$\/s à 2$/);
    expect($('[data-row=baggage] .wait').textContent).toBe('À égalité avec Porte');
    expect($('[data-row=gate] .wait').textContent).toBe('À égalité avec Bagages');
  });

  test('à égalité, par dix : le gain annoncé est celui de dix niveaux de chacun', () => {
    const { store } = mount({ state: { cash: RICH, levels: TIED } }), before = store.get().flow.income;
    click(all('.sheet-head .qty button')[1]!);
    const text = gainText('checkin');
    click(buyButton('checkin'));
    click(buyButton('gate'));
    expect(text).toBe(`${rate(store.get().flow.income - before, 'fr', true)} à 2`);
  });

  test('« Max » vide la caisse, même sur un service qui en attend un autre, et annonce avant ce qu’il rapporte', () => {
    // les Bagages ont de l'avance : au-delà de quelques niveaux, plus rien à gagner
    const { store } = mount({ state: { cash: 50_000, levels: TIED } }), before = store.get(), n = countFor(before.state, 'baggage', 'max');
    click(all('.sheet-head .qty button')[2]!);
    expect(n).toBeGreaterThan(10);
    expect(buyButton('baggage').textContent).toContain(`×${n}`);
    const text = gainText('baggage');
    click(buyButton('baggage'));
    const { state, flow } = store.get();
    expect(state.levels.baggage).toBe(25 + n);
    expect(state.cash).toBeLessThan(costOf(state, 'baggage', 1));
    expect(text).toContain(rate(flow.income - before.flow.income, 'fr', true));
  });

  test('à égalité, en « Max » : le gain annoncé est celui des deux boutons, au prix affiché', () => {
    const { store } = mount({ state: { cash: 50_000, levels: TIED } }), { state, flow } = store.get();
    click(all('.sheet-head .qty button')[2]!);
    const both = { ...state.levels };
    for (const id of ['checkin', 'gate'] as const) both[id]! += countFor(state, id, 'max');
    expect(gainText('checkin')).toBe(`${rate(computeFlow({ ...state, levels: both }).income - flow.income, 'fr', true)} à 2`);
    expect(gainText('gate')).toBe(gainText('checkin'));
    // le bouton n'a plus la place de dire combien de niveaux il achète : la fiche le dit
    const meta = (id: ElementId) => $(`[data-row=${id}] .meta`).textContent;
    expect(meta('checkin')).toMatch(new RegExp(`^Niv\\.\\s15\\s→\\s${both.checkin}$`));
    expect(meta('baggage')).toMatch(/^Niv\.\s25 · /);
    click(all('.sheet-head .qty button')[0]!);
    expect(meta('checkin')).toMatch(/^Niv\.\s15 · /);
  });

  test('à égalité, en anglais', () => {
    mount({ state: { cash: 1391, levels: TIED }, settings: { lang: 'en' } });
    expect(gainText('checkin')).toBe('+$0.8/s for 2');
  });

  test('partout, les services allumés sont ceux que nomme la phrase, et le goulot', () => {
    for (const { id: airport, elements } of Object.values(AIRPORTS)) {
      const services = elements.filter((e) => e.family === 'service').map((e) => e.id);
      for (const spread of [0, 1, 7, 23]) {
        const { store } = mount({ state: { airport, cash: RICH, levels: Object.fromEntries(elements.map((e, i) => [e.id, 5 + ((i * spread) % 31)])) } });
        const named = nextUp(store.get()), lit = services.filter((id) => !buyButton(id).hasAttribute('data-idle'));
        expect(lit, `${airport} ${spread}`).toEqual(services.filter((id) => named.includes(id) || store.get().alert === id));
        unmount();
      }
    }
  });

  test('à trois services à égalité ou plus : la phrase et les fiches disent de tous les améliorer', () => {
    // 5 040 partout : 72 × 70, 63 × 80, 84 × 60 et 56 × 90
    const { store } = mount({ state: { airport: 'regional', cash: 1e15, levels: { ...levels('regional', 90), checkin: 72, baggage: 63, security: 84, gate: 56 } } });
    const before = store.get().flow.income, wait = (id: string) => $(`[data-row=${id}] .wait`).textContent;
    expect($('.hint').textContent).toMatch(/les 4 services à égalité/);
    for (const id of ['checkin', 'baggage', 'security', 'gate']) expect(wait(id)).toBe('À égalité avec 3 autres');
    expect($('[data-row=checkin] .more, [data-row=checkin]').textContent).not.toContain('les deux');
    click(buyButton('checkin'));
    expect($('.hint').textContent).toMatch(/les 3 services à égalité/);
    expect(wait('checkin')).toMatch(/^Attend\s: Bagages$/);
    click(buyButton('baggage'));
    expect($('.hint').textContent).toMatch(/Sûreté et Embarquement/);
    click(buyButton('security'));
    expect(store.get().flow.income).toBe(before);
    click(buyButton('gate'));
    expect(store.get().flow.income).toBeGreaterThan(before);
  });

  test('la phrase nomme le service qui rapporte le plus pour son prix, pas seulement celui qui bloque les départs', () => {
    // arrivée au national : un niveau de Tapis rapporte plus que le Parking, et coûte moins cher
    const national = Object.fromEntries(AIRPORTS.national.elements.map((e) => [e.id, e.startLevel])), { store } = mount({ state: { airport: 'national', cash: 1e11, levels: national } });
    for (let i = 0; i < 40; i++) {
      const { state } = store.get(), worth = (id: ElementId) => gainOf(state, id, 1) / costOf(state, id, 1);
      const best = AIRPORTS.national.elements.filter((e) => e.family === 'service').map((e) => e.id).sort((a, b) => worth(b) - worth(a))[0]!;
      const [next, twin] = nextUp(store.get());
      if (twin || AIRPORTS.national.elements.find((e) => e.id === next)!.family === 'plane') { patch(store, { levels: { ...state.levels, [next!]: state.levels[next!]! + 1 } }); continue; }
      expect(next).toBe(best);
      click($('.hint'));
      expect($(`[data-row=${best}]`).dataset.open).toBe('true');
      patch(store, { levels: { ...state.levels, [best]: state.levels[best]! + 1 } });
    }
  });

  test('les avions à égalité avec les services : la phrase les nomme aussi', () => {
    // aérodrome : avions 10 par niveau, accueil 6, bagages 8, porte 12, tous sous le premier palier
    const { store } = mount({ state: { cash: RICH, levels: { checkin: 5, baggage: 9, gate: 9, vending: 0, tourism: 3 } } });
    expect($('.hint').textContent).toMatch(/Accueil et tes avions/);
    expect($('[data-row=checkin] .wait').textContent).toBe('À égalité avec tes avions');
    expect(store.get().alert).toBeNull();
  });

  test('régler le goulot : l’alerte disparaît partout et la fiche le fête', () => {
    const { store } = mount({ state: { cash: RICH, levels: JAMMED } });
    let clicks = 0;
    while (store.get().alert && clicks < 20) { click(buyButton('baggage')); clicks++; }
    expect(clicks).toBeGreaterThan(1);
    expect($('.cheer').textContent).toContain('Débloqué');
    expect(all('.row[data-slow], .slow')).toEqual([]);
    expect($('.hint').textContent).toContain('Pour gagner plus');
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

  test('chaque élément de chaque aéroport a sa fiche, dans les deux langues', () => {
    for (const { id: airport } of Object.values(AIRPORTS)) {
      for (const lang of ['fr', 'en'] as const) {
        mount({ state: { airport, levels: levels(airport, 12) }, settings: { lang } });
        const seen = (['services', 'shops', 'planes'] as const).flatMap((tab) => {
          click($(`#tab-${tab}`));
          return all('.row').map((r) => r.dataset.row);
        });
        expect(seen.sort()).toEqual(AIRPORTS[airport].elements.map((e) => e.id).sort());
        expect(page().textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
        unmount();
      }
    }
  });

  test('Équipe et Envol expliquent ce qu’ils apporteront', () => {
    mount();
    click($('#tab-team'));
    expect($('.sheet').textContent).toContain(t('fr', 'team.text'));
    expect($('.tag').textContent).toContain('l’aéroport régional');
    click($('.wings-pill'));
    expect($('.sheet').textContent).toContain('repartir de l’aérodrome avec des Ailes');
    expect($('.tag').textContent).toContain('l’aéroport international');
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
  test('retour après absence : le bilan se ferme par le bouton ou Échap', () => {
    const { store } = mount({ offline: { awaySec: 99_999, countedSec: 28_800, cash: 1.24e6, pax: 12_000.7, flights: 31.9, capped: true, bought: 0, moves: 0, wings: 0, miles: 0, double: 0 } });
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
    click($('.card button.link'));
    key(dialog()!, 'Escape');
    key(dialog()!, 'Escape');
    expect(document.activeElement).toBe($('.gear'));
  });

  test('déménager : avant, l’action, puis l’accueil dans le nouvel aéroport', () => {
    const { store } = mount({ state: { earnedHere: AIRPORTS.aerodrome.goal, levels: levels('aerodrome', AIRPORTS.aerodrome.goalServiceLevel) } });
    expect($('.goal').textContent).toContain('Déménager');
    click($('.goal'));
    expect(dialog()!.textContent).toContain('Turbopropulseur');
    expect(dialog()!.textContent).toContain('Ton équipe');
    click(actions()[1]!);
    expect(store.get().state.airport).toBe('regional');
    expect(dialog()!.textContent).toContain('Bienvenue');
    expect(dialog()!.textContent).toContain('une équipe à recruter');
    click(actions()[0]!);
    expect(dialog()).toBeNull();
    expect(all('.row')).toHaveLength(5);
  });

  test('du régional au national : ses nouveautés, son accueil, et l’équipe qui suit', () => {
    const { goal, goalServiceLevel } = AIRPORTS.regional;
    const state = { airport: 'regional' as const, levels: levels('regional', goalServiceLevel), earnedHere: goal, team: { services: 2, shops: 0, runway: 0 } };
    const { store } = mount({ state });
    expect($('.goal').textContent).toContain('Aéroport national');
    click($('.goal'));
    for (const id of ['parking', 'cafe', 'souvenirs', 'jet'] as const) expect(dialog()!.textContent).toContain(t('fr', `name.${id}`));
    expect(dialog()!.textContent).toContain('Ton équipe te suit');
    // elle est déjà ouverte ici : ce n'est plus une nouveauté
    expect(dialog()!.querySelector('.news')!.textContent).not.toContain('Ton équipe');
    click(actions()[1]!);
    expect(store.get().state).toMatchObject({ airport: 'national', team: { services: 2 } });
    expect(dialog()!.textContent).toContain('Voici ton aéroport national');
    click(actions()[0]!);
    expect(all('.row')).toHaveLength(6);
    expect($('.goal').textContent).toContain('Aéroport international');
  });

  test('objectif en cours : la barre explique ce qui manque', () => {
    mount({ state: { earnedHere: AIRPORTS.aerodrome.goal } });
    expect($('.goal').textContent).toContain('0/3');
    click($('.goal'));
    expect(dialog()!.textContent).toContain('Services au niveau');
    expect(actions()).toHaveLength(1);
  });

  test('du national à l’international : ses nouveautés, dont l’Envol, et son accueil', () => {
    const { goal, goalServiceLevel } = AIRPORTS.national;
    const { store } = mount({ state: { airport: 'national', levels: levels('national', goalServiceLevel), earnedHere: goal } });
    expect($('.goal').textContent).toContain('Aéroport international');
    click($('.goal'));
    for (const id of ['customs', 'dutyfree', 'restaurant', 'widebody'] as const) expect($('.news').textContent).toContain(t('fr', `name.${id}`));
    expect($('.news').textContent).toContain(t('fr', 'flight.title'));
    click(actions()[1]!);
    expect(store.get().state.airport).toBe('international');
    expect(dialog()!.textContent).toContain('Voici ton aéroport international');
    click(actions()[0]!);
    expect($('.goal').textContent).toContain('Grand hub');
    expect($('#tab-flight').dataset.locked).toBeUndefined();
  });

  test.each([['international', 'hub', ['train', 'gourmet', 'hotel', 'superjumbo'], 'Voici ton grand hub'], ['hub', 'megahub', ['robots', 'mall', 'panorama', 'supersonic'], 'Voici ton mégahub']] as const)(
    'de %s à %s : une partie dont l’objectif était déjà rempli voit simplement qu’elle peut déménager', (from, to, fresh, hello) => {
      const { goal, goalServiceLevel } = AIRPORTS[from], { store } = mount({ state: { airport: from, levels: levels(from, goalServiceLevel), earnedHere: goal * 3 } });
      expect(dialog()).toBeNull();
      expect($('.goal').textContent).toMatch(new RegExp(`Déménager.*${t('fr', `airport.${to}`)}`));
      click($('.goal'));
      for (const id of fresh) expect($('.news').textContent).toContain(t('fr', `name.${id}`));
      expect(dialog()!.textContent).not.toContain('bientôt');
      click(actions()[1]!);
      expect(store.get().state.airport).toBe(to);
      expect(dialog()!.textContent).toContain(hello);
      click(actions()[0]!);
      expect($('.goal').textContent).toContain(to === 'hub' ? 'Mégahub' : 'Dernier objectif');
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
    expect(buyButton('gate').hasAttribute('data-idle')).toBe(true);
    expect($('[data-row=gate] .meta').textContent).toMatch(/3\s672 pass\.\/min/);
    // la raison se lit sans rien toucher ; déplier la fiche donne la phrase entière
    expect(all('.wait').map((w) => w.textContent)).toEqual([expect.stringMatching(/^Attend\s: Accueil$/)]);
    expect($('[data-row=gate] .row-main').contains($('.wait'))).toBe(true);
    expect($('[data-row=gate] .more').textContent).toMatch(/ne rapporte rien.*Accueil/);
    expect($('[data-row=checkin] .more').textContent).not.toContain('ne rapporte rien');
    // l'Accueil dépasse la Porte : elle rapporte de nouveau
    patch(store, { levels: { ...store.get().state.levels, checkin: 100, baggage: 100, tourism: 100 } });
    expect(buyButton('gate').hasAttribute('data-idle')).toBe(false);
  });

  test('partout, un « +0 $/s » dit pourquoi sans qu’on touche la fiche, et lui seul', () => {
    for (const { id: airport, elements } of Object.values(AIRPORTS)) {
      for (const spread of [1, 7, 23]) {
        const mixed = Object.fromEntries(elements.map((e, i) => [e.id, 5 + ((i * spread) % 31)]));
        const { store } = mount({ state: { airport, cash: RICH, levels: mixed } });
        for (const row of all('.row')) {
          const gain = row.querySelector('.buy small')!.textContent!;
          expect(!!row.querySelector('.row-main .wait'), `${airport} ${spread} ${row.dataset.row}`).toBe(/\+0\s\$\/s$| à \d$/.test(gain));
        }
        // un seul nom dans la phrase du haut : son bouton annonce un gain. Plusieurs : chacun dit qu'il est à égalité.
        const steps = nextUp(store.get()), rows = steps.map((id) => page().querySelector(`[data-row="${id}"]`)).filter((r) => r !== null);
        for (const r of rows) {
          if (steps.length === 1) expect(r.querySelector('.buy[data-idle]')).toBeNull();
          else expect(r.querySelector('.wait')!.textContent).toMatch(/^À égalité/);
        }
        unmount();
      }
    }
  });

  test('avions pleins : aucun service ne rapporte, la phrase envoie vers les avions sans alerte', () => {
    const { store, onFocus } = mount({ state: { levels: { checkin: 9, baggage: 9, gate: 9, vending: 0, tourism: 4 } } });
    expect(store.get().alert).toBeNull();
    expect(all('.buy[data-idle]')).toHaveLength(3);
    expect(all('.wait').map((w) => w.textContent)).toEqual(Array(3).fill('Attend tes avions'));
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

  test('réglages : musique et effets se règlent à part, de « Silence » à 100 %, avec un essai pour les effets', () => {
    const { store, heard } = mount({ settings: { music: 0.5, sound: 0.7 } });
    click($('.gear'));
    heard();
    const [music, sound] = all('input[type=range]') as HTMLInputElement[];
    const slide = (el: HTMLInputElement, value: number) => act(() => { el.value = String(value); el.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(music!.closest('label')!.textContent).toContain('Musique');
    expect(sound!.closest('label')!.textContent).toContain('Effets');
    expect(sound!.getAttribute('aria-valuetext')).toMatch(/^70\s%$/);
    slide(music!, 0);
    expect(store.get().settings).toMatchObject({ music: 0, sound: 0.7 });
    expect(music!.getAttribute('aria-valuetext')).toBe('Silence');
    expect(music!.closest('label')!.textContent).toContain('Silence');
    expect(heard()).toEqual([]);
    slide(sound!, 10);
    expect(store.get().settings).toMatchObject({ music: 0, sound: 1 });
    expect(heard()).toHaveLength(1);
    slide(sound!, 10);
    expect(heard()).toEqual([]);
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
    click($('.card button.link'));
    for (const lost of ['Ailes', 'Miles', 'succès', 'décorations']) expect(dialog()!.textContent).toContain(lost);
    click($('.actions .danger'));
    expect(spy).not.toHaveBeenCalled();
    click($('.actions .danger'));
    expect(spy).toHaveBeenCalledOnce();
    expect(dialog()).toBeNull();
  });
});

describe('équipe', () => {
  const TEAMS = Object.keys(TEAM) as TeamId[];
  const team = (n: number) => ({ services: n, shops: n, runway: n });
  /** services en retard sur les avions et une boutique ouverte : chaque responsable rapporte */
  const BUSY: GameState['levels'] = { ...levels('regional', 5), tourism: 40, turboprop: 40 };
  const open = (s: Partial<GameState> = {}) => {
    const all = mount({ state: { airport: 'regional', levels: BUSY, cash: RICH, ...s } });
    click($('#tab-team'));
    return all;
  };

  test('trois fiches, un bouton « Recruter » avec son prix, et le gain en $/s', () => {
    const { store } = open();
    expect($('#tab-team').textContent).not.toContain('verrouillé');
    expect(all('.row').map((r) => r.dataset.row)).toEqual(TEAMS);
    for (const id of TEAMS) {
      const row = $(`[data-row=${id}]`), { state } = store.get();
      expect(row.querySelector('.buy')!.textContent).toMatch(/Recruter.*\$/);
      expect(row.querySelector('.gain')!.textContent).toBe(rate(teamGain(state, id), 'fr'));
      // ce qu'il rattrape se lit sans déplier la fiche, avec la vraie part : il ne fait pas tout à la place du joueur
      expect(row.querySelector('.about')!.textContent).toMatch(new RegExp(`raté.*${HELP_SHARE * 100}\\s%`));
      expect(row.querySelector('.more')!.textContent).toMatch(/toi-même, tu touches 100\s%/);
      // le repère des nouveautés reste réservé à ce qui ne l'est pas encore
      expect(teamCost(state, id)).toBeLessThan(state.cash);
    }
  });

  test('recruter puis faire progresser : l’effet, le niveau et le gain suivent', () => {
    const { store } = open();
    click(buy('services'));
    expect(store.get().state.team).toEqual({ services: 1, shops: 0, runway: 0 });
    expect($('.cheer').textContent).toContain('Bienvenue');
    expect(news()).toContain(t('fr', 'team.services'));
    click(buy('services'));
    click(buy('services'));
    const row = $('[data-row=services]').textContent;
    expect(row).toContain('Niv. 3');
    expect(row).toMatch(new RegExp(`Services \\+${Math.round(TEAM.services.perLevel * 300)}\\s%`));
    expect(buy('services').textContent).toContain(rate(teamGain(store.get().state, 'services'), 'fr', true));
  });
  const buy = (id: TeamId) => $(`[data-guide="buy-${id}"]`);

  test('garder appuyé répète comme ailleurs, mais ne recrute pas tout seul', () => {
    const { store } = open();
    pointer(buy('runway'), 'pointerdown');
    wait(2000);
    pointer(buy('runway'), 'pointerup');
    expect(store.get().state.team.runway).toBe(0);
    click(buy('runway'));
    pointer(buy('runway'), 'pointerdown');
    wait(HOLD_WAIT_MS + HOLD_EVERY_MS * 2);
    expect(store.get().state.team.runway).toBe(4);
  });

  test('sans argent : prix lisible, et ce qui manque est dit', () => {
    const { store } = open({ cash: 0 });
    expect(buy('shops').getAttribute('aria-disabled')).toBe('true');
    click(buy('shops'));
    expect(store.get().state.team.shops).toBe(0);
    expect(news()).toMatch(/Il te manque .*\$/);
  });

  test.each([0, 3])('niveau %i : un gain nul se voit et s’explique', (n) => {
    // avions pleins et aucune boutique : seule la piste rapporte
    open({ team: team(n), levels: { ...levels('regional', 30), vending: 0, coffee: 0, press: 0, tourism: 1, turboprop: 0 } });
    expect(all('.buy[data-idle]').map((b) => b.dataset.guide)).toEqual(['buy-services', 'buy-shops']);
    for (const id of ['services', 'shops'] as const) expect($(`[data-row=${id}]`).textContent).toMatch(/\+0\s\$\/s/);
    expect(all('.wait').map((w) => w.textContent)).toEqual(['Attend tes avions', 'Attend une boutique']);
    expect($('[data-row=services] .more').textContent).toContain('avions sont pleins');
    expect($('[data-row=shops] .more').textContent).toContain('ouvre d’abord une boutique');
    expect($('[data-row=runway] .more').textContent).not.toContain('ne rapporte rien');
  });

  test('chaque bouton annonce un gain en $/s, jamais une autre unité', () => {
    open({ team: team(12) });
    for (const b of all('.buy small')) expect(b.textContent).toMatch(/^\+.*\$\/s$/);
  });

  test('déplier une fiche n’en laisse qu’une ouverte', () => {
    open();
    const main = (id: TeamId) => $(`[data-row=${id}] .row-main`);
    click(main('services'));
    click(main('shops'));
    expect(all('.row[data-open]').map((r) => r.dataset.row)).toEqual(['shops']);
    click(main('shops'));
    expect(all('.row[data-open]')).toEqual([]);
  });

  test('l’onglet signale un responsable à portée, puis se tait', () => {
    const { store } = mount({ state: { airport: 'regional', levels: BUSY, cash: 0 } });
    const dot = () => $('#tab-team .dot');
    expect(dot()).toBeNull();
    patch(store, { cash: RICH });
    expect(dot()).not.toBeNull();
    expect($('#tab-team').textContent).toContain('à recruter');
    patch(store, { team: team(1) });
    expect(dot()).toBeNull();
  });
});

describe('petites actions', () => {
  const action = () => page().querySelector<HTMLElement>('button.act');
  const won = () => page().querySelector<HTMLElement>('.act.won');
  const event = (kind: EventKind, left = EVENTS[kind].stays) => ({ kind, left });

  test('rien sans action ; sinon un bouton avec son nom et sa récompense', () => {
    const { store } = mount();
    expect(action()).toBeNull();
    for (const kind of ['vip', 'bag'] as const) {
      patch(store, { event: event(kind) });
      expect(action()!.textContent).toContain(t('fr', `event.${kind}`));
      expect(action()!.textContent).toContain(`+${brief(eventCash(store.get().state, kind), 'fr')}`);
    }
    patch(store, { event: event('rush') });
    expect(action()!.textContent).toMatch(new RegExp(`Revenus ×${RUSH_BOOST} · ${EVENTS.rush.rush}\\ss`));
  });

  test('la toucher donne la récompense une fois, la confirme, puis tout redevient calme', () => {
    const { store } = mount({ state: { event: event('bag'), cash: 0 } });
    const cash = eventCash(store.get().state, 'bag');
    click(action()!);
    expect(store.get().state.cash).toBe(cash);
    expect(action()).toBeNull();
    expect(won()!.textContent).toContain(`+${brief(cash, 'fr')}`);
    expect(news()).toContain(`+${brief(cash, 'fr')}`);
    wait(3000);
    expect(page().querySelector('.act')).toBeNull();
  });

  test('touchée sur la carte : la même confirmation', () => {
    const { store, ui } = mount({ state: { event: event('vip') } });
    act(() => ui.collect());
    expect(store.get().state.event).toBeNull();
    expect(won()!.textContent).toContain(t('fr', 'event.done.vip'));
  });

  test('trop tard : rien ne s’affiche, et rien n’est reproché', () => {
    const { store, ui } = mount({ state: { event: event('vip', 0.1), cash: 0 } });
    const said = news();
    patch(store, { event: null });
    act(() => ui.collect());
    expect(action()).toBeNull();
    expect(won()).toBeNull();
    expect(store.get().state.cash).toBe(0);
    expect(news()).toBe(said);
    wait(1000);
    expect(page().querySelector('.act')).toBeNull();
  });

  const staffed = (kind: EventKind, left: number): Partial<GameState> => ({ airport: 'regional', levels: levels('regional', 5), team: { services: 1, shops: 1, runway: 1 }, event: event(kind, left) });
  test.each(['bag', 'rush', 'vip'] as const)('%s laissé passer : son responsable le dit, avec ce qu’il a rattrapé', (kind) => {
    const { store } = mount({ state: staffed(kind, 0.5) }), before = store.get().state;
    patch(store, play(before, 1));
    const gift = kind === 'rush' ? `${Math.round(EVENTS.rush.rush * HELP_SHARE)}` : `+${brief(eventCash(before, kind) * HELP_SHARE, 'fr')}`;
    for (const text of [won()!.textContent, news()]) {
      expect(text).toContain(t('fr', `event.help.${kind}`));
      expect(text).toContain(gift);
    }
    wait(5000);
    expect(page().querySelector('.act')).toBeNull();
  });

  test('faite par le pilote : le responsable n’y est pour rien', () => {
    const { store } = mount({ state: staffed('bag', 0.5) }), before = store.get().state;
    patch(store, collect(before)!.state);
    expect(won()).toBeNull();
  });

  test('aucun bouton pendant une fenêtre ; il revient après', () => {
    const { store, ui } = mount({ state: { event: event('vip') } });
    click($('.gear'));
    expect(page().querySelector('.act')).toBeNull();
    act(() => ui.collect());
    expect(store.get().state.event).not.toBeNull();
    key($('[role=dialog]'), 'Escape');
    expect(action()).not.toBeNull();
  });

  test('annoncée une seule fois au lecteur d’écran', () => {
    const { store } = mount();
    patch(store, { event: event('vip', 20) });
    expect(news()).toContain(t('fr', 'event.vip'));
    act(() => { all('[aria-live]').at(-1)!.textContent = ''; });
    for (let left = 19.9; left > 15; left -= 0.1) patch(store, { event: event('vip', left) });
    click($('.gear'));
    key($('[role=dialog]'), 'Escape');
    expect(news()).toBe('');
  });

  test('le temps qui reste s’écrit une fois par seconde, pas à chaque battement', () => {
    const { store } = mount({ state: { event: event('vip', 20), rush: 20 } });
    const watch = new MutationObserver(() => {});
    watch.observe(page(), { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 1; i <= 30; i++) patch(store, { event: event('vip', 20 - i / 10), rush: 20 - i / 10 });
    // trois secondes, deux écritures par seconde : la barre et le compte à rebours
    expect(watch.takeRecords().length).toBeLessThanOrEqual(8);
  });

  test('pendant la prise en main, le bouton et la bulle sont là tous les deux', () => {
    mount({ state: { tutorialStep: 0, event: event('bag') } });
    expect($('.bubble')).not.toBeNull();
    expect(action()).not.toBeNull();
  });

  test('rush : le revenu du haut double, écrit « ×2 » avec le temps qui reste', () => {
    const { store } = mount({ state: { event: event('rush') } });
    const { income } = computeFlow(store.get().state), cash = () => $('.cash .purse').textContent!;
    expect(cash()).toContain(rate(income, 'fr'));
    click(action()!);
    expect(won()!.textContent).toContain(`Revenus ×${RUSH_BOOST}`);
    expect(cash()).toContain(rate(income * RUSH_BOOST, 'fr'));
    expect($('.cash .rush').textContent).toMatch(new RegExp(`^×${RUSH_BOOST}\\s*${EVENTS.rush.rush}\\ss$`));
    patch(store, { rush: 23.4 });
    expect($('.cash .rush').textContent).toMatch(/24\ss$/);
    patch(store, { rush: 0 });
    expect(page().querySelector('.cash .rush')).toBeNull();
    expect(cash()).toContain(rate(income, 'fr'));
  });
});

describe('boost', () => {
  const cash = () => $('.cash .purse').textContent!, badge = () => page().querySelector('.cash .rush')?.textContent ?? null;
  test('le revenu du haut est multiplié, avec le temps qui reste en heures, minutes ou secondes', () => {
    const { store } = mount({ state: { boost: 7200 } }), { income } = store.get().flow;
    expect(cash()).toContain(rate(income * BOOST_FACTOR, 'fr'));
    expect(badge()).toMatch(new RegExp(`^×${BOOST_FACTOR}\\s*2\\sh$`));
    for (const [boost, text] of [[7140, /1\sh\s59$/], [3660, /1\sh\s01$/], [2700, /45\smin$/], [60, /60\ss$/], [9.2, /10\ss$/]] as const) {
      patch(store, { boost });
      expect(badge(), String(boost)).toMatch(text);
    }
    patch(store, { boost: 0 });
    expect(badge()).toBeNull();
    expect(cash()).toContain(rate(income, 'fr'));
  });

  test('avec un rush en plus : les deux se multiplient, et le temps est celui du premier qui s’arrête', () => {
    const { store } = mount({ state: { boost: 3600 * 5, rush: 24 } }), { income } = store.get().flow, both = BOOST_FACTOR * RUSH_BOOST;
    expect(cash()).toContain(rate(income * both, 'fr'));
    expect(badge()).toMatch(new RegExp(`^×${both}\\s*24\\ss$`));
    patch(store, { rush: 0 });
    expect(badge()).toMatch(new RegExp(`^×${BOOST_FACTOR}\\s*5\\sh$`));
    patch(store, { rush: 30, boost: 12 });
    expect(badge()).toMatch(new RegExp(`^×${both}\\s*12\\ss$`));
  });

  test('un long boost ne se réécrit qu’une fois par minute', () => {
    const { store } = mount({ state: { boost: 7000 } }), watch = new MutationObserver(() => {});
    watch.observe(page(), { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 1; i <= 100; i++) patch(store, { boost: 7000 - i / 10 });
    expect(watch.takeRecords().length).toBeLessThanOrEqual(1);
  });
});

describe('prise en main', () => {
  const start = (s: Partial<GameState> = {}) => mount({ state: { tutorialStep: 0, ...s } });
  const bubble = () => page().querySelector<HTMLElement>('.bubble');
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
    expect(bubble()?.textContent ?? '').not.toContain('goulot');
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

  test('premier « +0 $/s » sans goulot : la règle du plus lent, une seule fois, et sans changer d’onglet', () => {
    const { store } = start({ tutorialStep: GUIDE.slow, cash: 0 });
    expect(all('.buy[data-idle]').length).toBeGreaterThan(0);
    expect(bubble()!.textContent).toContain('le plus lent');
    click($('#tab-planes'));
    expect(bubble()).toBeNull();
    click($('#tab-services'));
    click($('.bubble .btn'));
    expect(step(store)).toBe(GUIDE.vending);
    expect(bubble()).toBeNull();
  });

  test('améliorer ce que la phrase désigne vaut « Compris ! »', () => {
    const { store } = start({ tutorialStep: GUIDE.slow, cash: costOf({ ...createState(0) }, 'checkin', 1) });
    click(buyButton('checkin'));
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
    unmount();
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
      unmount();
    }
  });
});

describe('fluidité', () => {
  test('un battement de la partie ne touche qu’au compteur, pas aux fiches', () => {
    const { store } = mount({ state: { cash: 5e8, earnedHere: 10 } });
    const touched = new Set<string>(), watch = new MutationObserver(() => {});
    watch.observe(page(), { subtree: true, childList: true, attributes: true, characterData: true });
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
    watch.observe(page(), { subtree: true, childList: true, attributes: true, characterData: true });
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

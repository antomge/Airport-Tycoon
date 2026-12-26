// @vitest-environment happy-dom
import { act } from 'preact/test-utils';
import { describe, expect, test, vi } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { WING_UNIT } from '../content/envol.ts';
import { t } from '../content/i18n.ts';
import { AUTOS, perk } from '../sim/index.ts';
import type { AirportId, AutoId, GameState, OfflineReport } from '../sim/types.ts';
import type { DemoStore } from './demoStore.ts';
import { GUIDE, GUIDE_DONE } from './guide.ts';
import { tally } from './format.ts';
import { levels, RICH, setup } from './harness.ts';
import { HOLD_EVERY_MS, HOLD_WAIT_MS } from './hold.ts';
import { autoWings, CALM_MS } from './pilot.ts';

const { mount, unmount, page, $, all, dialog, actions, news, buyButton, click, clickLate, pointer, key, wait, patch } = setup();
const ALL = autoWings('fly'), NONE = { build: false, grow: false, chores: false, move: false, fly: false };
const on = (...ids: AutoId[]): GameState['auto'] => ({ ...NONE, ...Object.fromEntries(ids.map((id) => [id, true])) });
/** une partie avancée, dont toutes les tâches sont débloquées */
const at = (airport: AirportId, more: Partial<GameState> = {}): Partial<GameState> => ({
  airport, levels: levels(airport, 20), cash: 1000, wings: ALL, earnedTotal: ALL ** 2 * WING_UNIT * (1 + 1e-9), tutorialStep: GUIDE_DONE, daily: { day: 20_000, count: 1 }, missions: [], ...more,
});
const mark = () => page().querySelector<HTMLElement>('.auto-mark');
const notice = () => page().querySelector<HTMLElement>('.auto-news');
const job = (id: AutoId) => $(`[data-auto=${id}]`);
const lever = (id: AutoId) => job(id).querySelector<HTMLElement>('[role=switch]');
const openPilot = (s: Partial<GameState>) => { const all = mount({ state: s }); click($('#tab-flight')); click($('[data-guide=auto]')); wait(600); return all; };
/** ce que fait le pilote entre deux battements */
const pilotMoves = (store: DemoStore, to: AirportId, more: Partial<GameState> = {}) => patch(store, { airport: to, levels: levels(to, 1), earnedHere: 0, event: null, ...more });
const pilotFlies = (store: DemoStore, gain = 40) => {
  const { wings, stats } = store.get().state;
  pilotMoves(store, 'aerodrome', { wings: wings + gain, stats: { ...stats, takeoffs: stats.takeoffs + 1 } });
};

describe('régler le pilote', () => {
  test('sa carte est dans l’onglet Envol dès qu’il s’ouvre, et dit ce qui le débloque', () => {
    mount({ state: { airport: 'national', levels: levels('national', 5), tutorialStep: GUIDE_DONE } });
    click($('#tab-flight'));
    expect($('[data-guide=auto]')).toBeNull();
    unmount();
    mount({ state: at('international', { wings: 0 }) });
    click($('#tab-flight'));
    expect($('[data-guide=auto]').textContent).toMatch(new RegExp(`Pilote automatique.*${autoWings('build')}\\sAiles`));
    unmount();
    mount({ state: at('aerodrome', { auto: on('build', 'grow') }) });
    click($('#tab-flight'));
    expect($('[data-guide=auto]').textContent).toMatch(/En marche\s: 2 tâches sur 5/);
  });

  test('cinq tâches ; celles qui restent à débloquer disent combien d’Ailes et où on en est, sans interrupteur', () => {
    for (const [i, id] of AUTOS.entries()) {
      const wings = autoWings(id), { store } = openPilot(at('international', { wings }));
      expect(perk(store.get().state, 'auto')).toBeGreaterThan(i);
      expect(AUTOS.map((a) => !!lever(a))).toEqual(AUTOS.map((a) => autoWings(a) <= wings));
      for (const a of AUTOS) {
        expect(job(a).textContent).toContain(t('fr', `auto.${a}`));
        expect(job(a).querySelector('img')!.getAttribute('src')).toContain(`auto-${a}`);
        if (lever(a)) continue;
        expect(job(a).textContent!.replace(/\s/g, '')).toContain(`${tally(wings, 'fr')}/${tally(autoWings(a), 'fr')}Ailes`.replace(/\s/g, ''));
        expect(job(a).querySelector('.bar')).not.toBeNull();
      }
      unmount();
    }
  });

  test('un interrupteur s’allume et s’éteint, avec son bruit ; un double toucher n’agit qu’une fois', () => {
    const { store, heard } = openPilot(at('aerodrome')), spy = vi.spyOn(store, 'setAuto');
    heard();
    for (const id of AUTOS) expect(lever(id)!.getAttribute('aria-checked')).toBe('false');
    click(lever('grow')!);
    click(lever('grow')!);
    expect(spy.mock.calls).toEqual([['grow', true]]);
    expect(lever('grow')!.getAttribute('aria-checked')).toBe('true');
    expect(store.get().state.auto).toEqual(on('grow'));
    expect(heard()).toEqual(['switch']);
    wait(500);
    click(lever('grow')!);
    expect(store.get().state.auto).toEqual(on());
  });

  test('allumer ce qui agira aussitôt le dit avant : déménager objectif atteint, s’envoler au bon moment', () => {
    const { goal, goalServiceLevel } = AIRPORTS.regional;
    openPilot(at('regional', { earnedHere: goal, levels: levels('regional', goalServiceLevel) }));
    expect(job('move').textContent).toContain(t('fr', 'auto.now.move'));
    expect(job('fly').textContent).toContain(t('fr', 'auto.do.fly'));
    unmount();
    openPilot(at('international', { earnedTotal: (ALL * 4) ** 2 * WING_UNIT }));
    expect(job('fly').textContent).toContain(t('fr', 'auto.now.fly'));
    expect(job('move').textContent).toContain(t('fr', 'auto.do.move'));
    unmount();
    // tout proche du mégahub, mais « Services et avions » est éteint : il ne pourrait pas finir l'objectif, donc il s'envolerait
    const close = { levels: levels('hub', 150), earnedHere: AIRPORTS.hub.goal, earnedTotal: (ALL * 4) ** 2 * WING_UNIT, cash: 0 };
    openPilot(at('hub', { ...close, auto: on('move') }));
    expect(job('fly').textContent).toContain(t('fr', 'auto.now.fly'));
    unmount();
    openPilot(at('hub', { ...close, auto: on('move', 'build') }));
    expect(job('fly').textContent).toContain(t('fr', 'auto.do.fly'));
  });

  test('le repère n’existe que quand il travaille, et mène à ses réglages', () => {
    const { store } = mount({ state: at('regional') });
    expect(mark()).toBeNull();
    patch(store, { auto: on('build') });
    expect(mark()!.getAttribute('aria-label')).toContain('en marche');
    click(mark()!);
    expect(dialog()!.textContent).toContain(t('fr', 'auto.text'));
    key(dialog()!, 'Escape');
    // une tâche allumée mais plus débloquée ne travaille pas
    patch(store, { wings: 0 });
    expect(mark()).toBeNull();
  });

  test('la première fois, une phrase le présente ; ouvrir sa fenêtre la termine', () => {
    const { store } = mount({ state: at('aerodrome', { tutorialStep: GUIDE.flight, wings: autoWings('build') }) });
    expect($('.bubble').textContent).toContain(t('fr', 'tuto.auto'));
    click($('#tab-flight'));
    expect($('.bubble').textContent).toContain(t('fr', 'tuto.auto'));
    click($('[data-guide=auto]'));
    key(dialog()!, 'Escape');
    expect($('.bubble')).toBeNull();
    expect(store.get().state.tutorialStep).toBe(GUIDE.end);
  });
});

describe('le pilote déménage ou s’envole pendant qu’on regarde', () => {
  test('une petite annonce, aucune fenêtre, puis tout redevient calme', () => {
    const { store, heard } = mount({ state: at('regional', { auto: on('move') }) });
    heard();
    pilotMoves(store, 'national');
    expect(dialog()).toBeNull();
    expect(notice()!.textContent).toContain('Ton pilote a déménagé');
    expect(notice()!.textContent).toContain('Aéroport national');
    expect(news()).toMatch(/Ton pilote a déménagé.*Aéroport national/);
    expect(heard()).toEqual(['move']);
    wait(10_000);
    expect(notice()).toBeNull();
    expect(mark()).not.toBeNull();
  });

  test('un déménagement fait pendant l’ouverture du jeu, avant que les menus existent, est annoncé aussi', () => {
    const { store } = mount({ state: at('regional', { auto: on('move') }), opened: { airport: 'aerodrome' } });
    patch(store, { cash: 1001 });
    expect(notice()!.textContent).toContain(t('fr', 'auto.moved'));
    expect(notice()!.textContent).toContain(t('fr', 'airport.regional'));
    wait(CALM_MS + 7000);
    expect(notice()).toBeNull();
  });

  test('un Envol annonce les Ailes gagnées', () => {
    const { store, heard } = mount({ state: at('international', { auto: on('fly') }) });
    heard();
    pilotFlies(store, 40);
    expect(dialog()).toBeNull();
    expect(notice()!.textContent).toMatch(/s’est envolé.*\+40\sAiles/);
    expect(heard()).toEqual(['fly']);
  });

  test('un pilote pressé : une seule annonce à voix haute, et la dernière étape à l’écran', () => {
    const { store, heard } = mount({ state: at('aerodrome', { auto: on('move') }) });
    heard();
    for (const to of ['regional', 'national', 'international'] as const) { pilotMoves(store, to); wait(500); }
    expect(all('.auto-news')).toHaveLength(1);
    expect(notice()!.textContent).toContain('Aéroport international');
    expect(news()).toContain('Aéroport régional');
    expect(heard()).toEqual(['move']);
  });

  test.each([['déménagement', '.goal'], ['Envol', '[data-guide=fly]']])('la fenêtre « %s » se ferme, sans rien faire', (_, opener) => {
    const { goal, goalServiceLevel } = AIRPORTS.international;
    const { store } = mount({ state: at('international', { auto: on('move', 'fly'), earnedHere: goal, levels: levels('international', goalServiceLevel), earnedTotal: (ALL * 4) ** 2 * WING_UNIT }) });
    const moved = vi.spyOn(store, 'move'), flew = vi.spyOn(store, 'takeOff');
    click($('#tab-flight'));
    $(opener).focus();
    click($(opener));
    expect(dialog()).not.toBeNull();
    pilotFlies(store);
    expect(dialog()).toBeNull();
    expect($('.stage').inert).toBe(false);
    expect(moved).not.toHaveBeenCalled();
    expect(flew).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(document.body);
  });

  test('les réglages et les Objectifs restent ouverts ; la nouvelle attend qu’on les ferme', () => {
    const { store } = mount({ state: at('regional', { auto: on('move') }) });
    for (const opener of ['.gear', '.miles-pill']) {
      click($(opener));
      pilotMoves(store, 'national');
      expect(dialog()).not.toBeNull();
      wait(20_000);
      key(dialog()!, 'Escape');
      expect(notice()).not.toBeNull();
      wait(10_000);
      expect(notice()).toBeNull();
      pilotMoves(store, 'regional');
      wait(10_000);
    }
  });

  test('la fiche dépliée se replie, et le clavier garde sa place dans les menus', () => {
    const { store } = mount({ state: at('regional', { auto: on('move') }) }), main = $('[data-row=checkin] .row-main');
    main.focus();
    click(main);
    expect(all('.row[data-open]')).toHaveLength(1);
    pilotMoves(store, 'national');
    expect(all('.row[data-open]')).toEqual([]);
    expect(document.activeElement).toBe($('#tab-services'));
  });

  test('un toucher commencé avant et fini après n’achète rien, même traité en retard ; le suivant achète', () => {
    const { store } = mount({ state: at('regional', { auto: on('move'), cash: RICH }) }), spy = vi.spyOn(store, 'buy');
    wait(5000);
    pointer(buyButton('checkin'), 'pointerdown');
    wait(80);
    pilotMoves(store, 'national', { cash: RICH });
    pointer(buyButton('checkin'), 'pointerup');
    click(buyButton('checkin'));
    // le doigt était déjà en route : 100 ms ne suffisent pas pour voir que tout a changé
    wait(100);
    pointer(buyButton('checkin'), 'pointerdown');
    click(buyButton('checkin'));
    const late = performance.now();
    wait(3000);
    clickLate(buyButton('checkin'), late);
    expect(spy).not.toHaveBeenCalled();
    pointer(buyButton('checkin'), 'pointerdown');
    click(buyButton('checkin'));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('une main posée sur un bouton n’achète plus rien après le déménagement', () => {
    const { store } = mount({ state: at('regional', { auto: on('move'), cash: RICH }) }), spy = vi.spyOn(store, 'buy');
    pointer(buyButton('checkin'), 'pointerdown');
    wait(HOLD_WAIT_MS + HOLD_EVERY_MS);
    expect(spy).toHaveBeenCalledTimes(2);
    pilotMoves(store, 'national', { cash: RICH });
    wait(3000);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  test('un toucher sur la carte juste après n’ouvre pas une fiche au hasard', () => {
    const { store, ui } = mount({ state: at('regional', { auto: on('move') }) });
    wait(5000);
    pilotMoves(store, 'national');
    act(() => ui.select('gate'));
    expect(all('.row[data-open]')).toEqual([]);
    wait(500);
    act(() => ui.select('gate'));
    expect(all('.row[data-open]')).toHaveLength(1);
  });

  test('le joueur confirme au moment où le pilote déménage : un seul déménagement, une seule annonce', () => {
    const { goal, goalServiceLevel } = AIRPORTS.regional;
    const { store } = mount({ state: at('regional', { auto: on('move'), earnedHere: goal, levels: levels('regional', goalServiceLevel) }) });
    click($('.goal'));
    vi.spyOn(store, 'move').mockImplementation(() => { store.patch({ airport: 'national', levels: levels('national', 1), earnedHere: 0 }); return false; });
    click(actions()[1]!);
    expect(dialog()).toBeNull();
    expect(notice()!.textContent).toContain('Aéroport national');
  });

  test('le joueur déménage lui-même : son accueil habituel, sans annonce du pilote', () => {
    const { goal, goalServiceLevel } = AIRPORTS.regional;
    mount({ state: at('regional', { auto: on('build', 'move'), earnedHere: goal, levels: levels('regional', goalServiceLevel) }) });
    click($('.goal'));
    click(actions()[1]!);
    expect(dialog()!.textContent).toContain('Bienvenue');
    expect(notice()).toBeNull();
  });

  test('objectif atteint : la barre le dit sans agiter un gros bouton, puisqu’il va déménager', () => {
    const { goal, goalServiceLevel } = AIRPORTS.regional;
    const { store } = mount({ state: at('regional', { auto: on('move'), earnedHere: goal, levels: levels('regional', goalServiceLevel) }) });
    expect($('.goal').textContent).toContain('Objectif atteint');
    expect($('.goal.go')).toBeNull();
    patch(store, { auto: on() });
    expect($('.goal.go')).not.toBeNull();
  });

  test('une partie chargée ou effacée n’est pas l’œuvre du pilote', () => {
    const { store } = mount({ state: at('regional', { auto: on('move') }) });
    pilotMoves(store, 'national', { playedSec: 90_000 });
    expect(notice()).toBeNull();
    act(() => { void store.reset(); });
    expect(notice()).toBeNull();
  });
});

describe('quand il achète sans arrêt', () => {
  /** trois secondes de pilote : dix achats par seconde, et une caisse qui se vide à chaque fois */
  const work = (store: DemoStore) => {
    for (let i = 1; i <= 30; i++) {
      wait(100);
      const { state } = store.get();
      patch(store, { cash: (i % 3) * 5e3, levels: { ...state.levels, checkin: 20 + i, gate: 20 + i, baggage: 30 - (i % 2) * 29 }, playedSec: i / 10 });
    }
  };

  test('ni alerte, ni conseil qui change, ni fête, ni annonce : les fiches bougent deux fois par seconde au plus', () => {
    const { store, heard } = mount({ state: at('regional', { auto: on('build', 'grow') }) });
    expect($('.hint').textContent).toBe(t('fr', 'hint.auto'));
    const said = news(), seen = new Map<string, number>(), watch = new MutationObserver(() => {}), calls = heard();
    watch.observe($('.sheet'), { subtree: true, childList: true, attributes: true, characterData: true });
    expect(calls).toEqual([]);
    work(store);
    for (const m of watch.takeRecords()) {
      const row = (m.target instanceof Element ? m.target : m.target.parentElement!).closest<HTMLElement>('[data-row]')?.dataset.row ?? 'ailleurs';
      seen.set(row, (seen.get(row) ?? 0) + 1);
    }
    expect(seen.get('ailleurs')).toBeUndefined();
    // une fiche écrit au plus une dizaine de valeurs à chaque fois
    expect(seen.get('checkin')).toBeLessThanOrEqual(Math.ceil(3000 / CALM_MS) * 10);
    expect(all('.cheer, .slow, .row[data-slow], .nav .dot')).toEqual([]);
    expect(news()).toBe(said);
    expect(heard()).toEqual([]);
  });

  test('un bouton hors de portée reste d’un gris uni : la caisse qui monte et descend ne le fait pas clignoter', () => {
    const { store } = mount({ state: at('national', { auto: on('build') }) }), part = () => buyButton('gate').style.getPropertyValue('--part');
    patch(store, { levels: levels('national', 60), cash: 1e12 });
    wait(CALM_MS);
    patch(store, { playedSec: 1 });
    expect(buyButton('gate').getAttribute('aria-disabled')).toBe('true');
    expect(part()).toBe('0%');
  });

  test('le joueur garde la main : son achat et sa quantité se voient aussitôt', () => {
    const { store, heard } = mount({ state: at('regional', { auto: on('build'), cash: RICH }) });
    click(buyButton('checkin'));
    expect($('[data-row=checkin]').textContent).toContain('Niv. 21');
    heard();
    click(all('.sheet-head .qty button')[1]!);
    expect(buyButton('checkin').textContent).toContain('×10');
    click(buyButton('checkin'));
    expect(store.get().state.levels.checkin).toBe(31);
    expect(heard()).toEqual(['tap', 'milestone']);
  });

  test('la phrase du pilote mène à ses réglages ; les onglets qu’il ne gère pas gardent la leur', () => {
    mount({ state: at('regional', { auto: on('grow') }) });
    expect($('.hint').textContent).not.toBe(t('fr', 'hint.auto'));
    for (const tab of ['shops', 'team']) {
      click($(`#tab-${tab}`));
      expect($('.hint').textContent).toBe(t('fr', 'hint.auto'));
    }
    click($('.hint'));
    expect(dialog()!.textContent).toContain(t('fr', 'auto.text'));
  });

  test('l’argent se dit à voix haute une fois par minute, pas toutes les dix secondes', () => {
    const { store } = mount({ state: at('regional', { auto: on('build') }) }), live = $('.cash [aria-live]'), first = live.textContent;
    for (let i = 1; i <= 55; i++) { wait(1000); patch(store, { cash: i * 5000, playedSec: i }); }
    expect(live.textContent).toBe(first);
    wait(6000);
    patch(store, { cash: 9e6 });
    expect(live.textContent).not.toBe(first);
  });

  test('les petites actions et les récompenses dont il se charge ne réclament plus rien, mais restent à prendre', () => {
    const { store } = mount({ state: at('regional', { auto: on('chores'), missions: [{ kind: 'pax', from: 0, target: 1, miles: 3 }], pax: 5 }) }), said = news();
    patch(store, { event: { kind: 'vip', left: 20 } });
    expect(news()).toBe(said);
    expect($('.miles-pill .dot')).toBeNull();
    click($('button.act'));
    expect(store.get().state.event).toBeNull();
    expect($('.act.won')).not.toBeNull();
    // le cadeau du jour, lui, attend toujours le joueur
    patch(store, { daily: { day: 0, count: 0 } });
    expect($('.miles-pill .dot')).not.toBeNull();
  });
});

describe('retour d’absence', () => {
  const report = (more: Partial<OfflineReport> = {}): OfflineReport => ({ awaySec: 9000, countedSec: 9000, cash: 1e9, pax: 1e4, flights: 100, capped: false, bought: 0, moves: 0, wings: 0, miles: 0, double: 0, ...more });
  test('sans pilote, rien n’en parle', () => {
    mount({ state: at('regional'), offline: report() });
    expect(dialog()!.textContent).not.toMatch(/pilote|déménagement|Amélioration/);
  });
  test('ce qu’il a fait, et où l’on se retrouve', () => {
    mount({ state: at('hub', { auto: on('build') }), offline: report({ bought: 1284, moves: 1, wings: 40 }) });
    const text = dialog()!.textContent!;
    expect(text).toContain(t('fr', 'offline.auto'));
    expect(text).toMatch(/1\s284Améliorations/);
    expect(text).toMatch(/Grand hub.*après 1 déménagement(?!s)/);
    expect(text).toMatch(/\+40Ailes gagnées/);
    expect(text).not.toContain('Miles');
  });
  test('des missions et des succès pris en ton absence : les Miles reçus se voient, même sans autre achat', () => {
    mount({ state: at('hub', { auto: on('chores') }), offline: report({ miles: 35 }) });
    expect(dialog()!.textContent).toContain(t('fr', 'offline.auto'));
    expect(dialog()!.textContent).toContain(`+35${t('fr', 'offline.miles')}`);
  });
  test('seulement des améliorations : pas de déménagement ni d’Ailes à zéro', () => {
    mount({ state: at('hub', { auto: on('build') }), offline: report({ bought: 1 }) });
    expect(dialog()!.textContent).toMatch(/1Amélioration(?!s)/);
    expect(dialog()!.textContent).not.toMatch(/déménagement|Ailes|Grand hub/);
  });
  test('un déménagement pendant l’absence n’ajoute pas d’annonce par-dessus le bilan', () => {
    const { store } = mount({ state: at('regional', { auto: on('move') }), offline: report({ moves: 1 }) });
    pilotMoves(store, 'national');
    click(actions()[0]!);
    expect(notice()).toBeNull();
  });
});

describe('quand il économise', () => {
  /** la partie d'un testeur : il lui faut 15,5 aa pour monter Bagages et Embarquement à 100 ensemble */
  const saving = (more: Partial<GameState> = {}): Partial<GameState> => at('national', {
    wings: 15, cash: 6.97e15, boost: 25_440, auto: on('build'), team: { services: 17, shops: 15, runway: 17 },
    levels: { parking: 112, checkin: 110, baggage: 87, security: 100, gate: 90, carousel: 108, tourism: 66, turboprop: 70, jet: 50, vending: 41, coffee: 11, press: 13, cafe: 0, souvenirs: 0 }, ...more,
  });
  const part = () => Number($('.hint .bar i').style.transform.match(/scaleX\((.*)\)/)![1]);
  const text = () => $('.hint').textContent!.replace(/\s/g, ' ');
  /** la prochaine lecture du bandeau, deux fois par seconde au plus */
  const later = (store: DemoStore, p: Partial<GameState>) => { wait(CALM_MS); patch(store, p); };

  test('le bandeau dit quoi, encore combien de temps, et la barre monte jusqu’à l’achat', () => {
    const { store } = mount({ state: saving() });
    expect(text()).toContain('Bagages et Embarquement');
    expect(text()).toMatch(/encore 6 min/);
    expect(part()).toBeCloseTo(0.44, 2);
    later(store, { cash: 14e15 });
    expect(part()).toBeCloseTo(0.9, 2);
    expect(text()).toMatch(/encore \d+ s/);
    // une fois l'achat fait, la phrase habituelle revient
    later(store, { cash: 1e30 });
    expect(text()).toBe(t('fr', 'hint.auto').replace(/\s/g, ' '));
    expect($('.hint .bar')).toBeNull();
  });

  test('un achat à la main fait redescendre la barre : on voit ce qu’il coûte au pilote', () => {
    const { store } = mount({ state: saving({ cash: 12e15 }) }), before = part();
    click(buyButton('carousel'));
    later(store, {});
    expect(part()).toBeLessThan(before);
    expect(text()).toContain('Bagages et Embarquement');
  });

  test('une attente de quelques secondes ne se dit pas : le bandeau changerait sans arrêt', () => {
    const cost = 15.5e15;
    mount({ state: saving({ cash: cost - 5 * 27.8e12 }) });
    expect(text()).toBe(t('fr', 'hint.auto').replace(/\s/g, ' '));
  });

  test('mais une attente déjà annoncée le reste jusqu’au bout', () => {
    const { store } = mount({ state: saving() });
    later(store, { cash: 15.5e15 - 3 * 27.8e12 });
    expect($('.hint .bar')).not.toBeNull();
  });

  test('un seul élément : son nom et le niveau visé ; le toucher mène aux réglages', () => {
    mount({ state: saving({ cash: 1.2e15, levels: { ...saving().levels, parking: 82, checkin: 79, baggage: 57, security: 74, gate: 59, carousel: 100, jet: 36, vending: 46, coffee: 11, press: 0 }, team: { services: 15, shops: 15, runway: 14 } }) });
    expect(text()).toContain('Jet niv. 50');
    click($('.hint'));
    expect(dialog()!.textContent).toContain(t('fr', 'auto.text'));
  });

  test('les onglets qu’il ne gère pas gardent leur phrase', () => {
    mount({ state: saving() });
    click($('#tab-shops'));
    expect(text()).toBe(t('fr', 'hint.shops').replace(/\s/g, ' '));
    click($('#tab-planes'));
    expect($('.hint .bar')).not.toBeNull();
  });
});

// @vitest-environment happy-dom
import { act } from 'preact/test-utils';
import { describe, expect, test, vi } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { AWARDS, GOALS_FROM, MISSIONS } from '../content/goals.ts';
import { TEXTS, t } from '../content/i18n.ts';
import { BOOST_FACTOR, BOOST_MAX_SEC, BOOSTS, DECORS } from '../content/market.ts';
import { eventCash, awardOf, completion, createState, dailyMiles } from '../sim/index.ts';
import type { AwardId, BoostId, DecorId, GameState, Mission, MissionKind } from '../sim/types.ts';
import type { DemoOptions } from './demoStore.ts';
import { shares } from './End.tsx';
import { money, percent } from './format.ts';
import { GUIDE, GUIDE_DONE } from './guide.ts';
import { levels, setup } from './harness.ts';
import { AGAIN_MS } from './reward.tsx';

const { mount, unmount, page, $, all, dialog, news, click, key, wait, patch, clickLate } = setup();
const TODAY = 20_000, AWARD_IDS = Object.keys(AWARDS) as AwardId[];
const mission = (kind: MissionKind, target: number, miles = 3, from = 0): Mission => ({ kind, from, target, miles });
/** trois missions connues : 12 passagers sur 20, un vol sur dix, aucun palier sur deux */
const OPEN: Partial<GameState> = {
  tutorialStep: GUIDE_DONE, earnedTotal: GOALS_FROM, pax: 12, flights: 1, daily: { day: TODAY, count: 1 },
  missions: [mission('pax', 20), mission('flights', 10), mission('milestones', 2, 4)],
};
const pill = () => page().querySelector<HTMLElement>('.miles-pill');
const card = (id: string) => page().querySelector<HTMLElement>(`[data-card="${id}"]`)!;
const claim = (id: string) => page().querySelector<HTMLElement>(`[data-claim="${id}"]`);
const buy = (id: string) => page().querySelector<HTMLElement>(`[data-buy="${id}"]`);
const wear = (id: string) => page().querySelector<HTMLElement>(`[data-wear="${id}"]`);
const tab = (id: string) => $(`#page-${id}`);
const balance = () => $('.balance').textContent!;
function open(s: Partial<GameState> = {}, to?: 'missions' | 'awards' | 'market', o: DemoOptions = {}) {
  const all = mount({ today: TODAY, ...o, state: { ...OPEN, ...s } });
  click(pill()!);
  wait(550);
  if (to) click(tab(to));
  return all;
}

describe('le bouton des Objectifs', () => {
  test('apparaît une fois les objectifs ouverts, et porte les Miles', () => {
    const { store } = mount({ today: TODAY, state: { ...OPEN, missions: [], earnedTotal: 0 } });
    expect(pill()).toBeNull();
    patch(store, { ...OPEN, miles: 12_345 });
    expect(pill()!.textContent).toMatch(/12\s345/);
    expect(pill()!.getAttribute('aria-label')).toMatch(/Objectifs.*12\s345/);
  });

  test('un repère quand une récompense attend ; il disparaît une fois tout pris', () => {
    const { store } = mount({ today: TODAY, state: OPEN }), dot = () => pill()!.querySelector('.dot');
    expect(dot()).toBeNull();
    expect(pill()!.getAttribute('aria-label')).not.toContain('récompense');
    patch(store, { pax: 20 });
    expect(dot()).not.toBeNull();
    expect(pill()!.getAttribute('aria-label')).toContain('une récompense t’attend');
    click(pill()!);
    wait(550);
    click(claim('mission-0')!);
    key(dialog()!, 'Escape');
    expect(dot()).toBeNull();
  });

  test('deux touchers rapides ouvrent la fenêtre et la laissent ouverte', () => {
    mount({ today: TODAY, state: OPEN });
    click(pill()!);
    click($('.cross'));
    click($('.modal'));
    expect(dialog()).not.toBeNull();
    wait(550);
    click($('.cross'));
    expect(dialog()).toBeNull();
  });

  test('ouvre la page où une récompense attend, sinon les missions', () => {
    const on = () => $('[role=dialog] [role=tab][aria-selected=true]').id;
    open();
    expect(on()).toBe('page-missions');
    unmount();
    open({ flights: AWARDS.flights.steps[0], missions: [mission('pax', 20)] });
    expect(on()).toBe('page-awards');
    expect(tab('awards').querySelector('.dot')).not.toBeNull();
    expect(tab('missions').querySelector('.dot')).toBeNull();
    unmount();
    open({ flights: AWARDS.flights.steps[0], daily: { day: 0, count: 0 } });
    expect(on()).toBe('page-missions');
  });

  test('pages au clavier, et le focus reste dans la fenêtre', () => {
    open();
    key(tab('missions'), 'ArrowRight');
    expect(document.activeElement).toBe(tab('awards'));
    key(tab('awards'), 'End');
    expect(document.activeElement).toBe(tab('market'));
    expect(all('[role=dialog] [role=tab][tabindex="0"]')).toHaveLength(1);
    expect(all('[role=dialog] [role=tabpanel]')).toHaveLength(1);
  });
});

describe('missions', () => {
  test('chacune dit quoi faire, où on en est, et ce qu’elle rapporte', () => {
    open();
    expect(card('mission-0').textContent).toMatch(/Accueille 20 passagers/);
    expect(card('mission-0').textContent).toMatch(/12 \/ 20/);
    expect(card('mission-0').textContent).toMatch(/\+3\sMiles/);
    expect(card('mission-0').querySelector<HTMLElement>('.bar i')!.style.transform).toBe('scaleX(0.6)');
    // ce qu'est un palier se lit sans rien ouvrir
    expect(card('mission-2').textContent).toContain('10, 25, 50, 100');
    expect(all('[data-claim]')).toEqual([]);
  });

  test('une mission d’argent parle en dollars', () => {
    open({ missions: [mission('earn', 1.5e9)], earnedRun: 3e8 });
    expect(card('mission-0').textContent).toMatch(/Gagne 1,5\sMd\$/);
    expect(card('mission-0').textContent).toMatch(/300\sM\$ \/ 1,5\sMd\$/);
  });

  test('chaque sorte de mission a sa phrase, dans les deux langues et au singulier', () => {
    for (const lang of ['fr', 'en'] as const) for (const kind of Object.keys(MISSIONS) as MissionKind[]) for (const n of [1, 40]) {
      open({ missions: [mission(kind, n)] }, 'missions', { settings: { lang } });
      expect(card('mission-0').textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
      if (n === 1 && lang === 'fr' && kind !== 'earn') expect(card('mission-0').querySelector('.what')!.textContent).not.toMatch(/s$/);
      unmount();
    }
  });

  test('récupérer : les Miles, une fête brève, une annonce, et la mission suivante au même endroit', () => {
    const { store } = open({ pax: 20, miles: 10 });
    const button = claim('mission-0')!;
    expect(button.textContent).toMatch(/Récupérer.*\+3\sMiles/);
    expect(card('mission-0').textContent).toMatch(/20 \/ 20/);
    click(button);
    expect(store.get().state.miles).toBe(13);
    expect(balance()).toContain('13');
    expect(news()).toMatch(/Mission réussie.*\+3\sMiles/);
    expect(card('mission-0').querySelector('.cheer')!.textContent).toMatch(/\+3\sMiles/);
    expect(claim('mission-0')).toBeNull();
    expect(all('[data-card^=mission]')).toHaveLength(3);
    wait(3000);
    expect(card('mission-0').querySelector('.cheer')).toBeNull();
  });

  test('au clavier : le bouton pris disparaît, mais le focus reste sur sa fiche', () => {
    open({ pax: 20 });
    claim('mission-0')!.focus();
    click(claim('mission-0')!, 0);
    wait(1);
    expect(document.activeElement).toBe(card('mission-0'));
    key(document.activeElement!, 'Escape');
    expect(dialog()).toBeNull();
  });

  test('un double toucher n’agit qu’une fois ; la mission d’à côté se prend aussitôt', () => {
    const { store } = open({ pax: 20, flights: 10 }), spy = vi.spyOn(store, 'claimMission');
    const button = claim('mission-0')!;
    click(button);
    if (button.isConnected) click(button);
    click(claim('mission-1')!);
    expect(spy.mock.calls).toEqual([[0], [1]]);
    expect(store.get().state.miles).toBe(6);
  });

  test('un refus ne montre rien de faux', () => {
    const { store } = open({ pax: 20 });
    vi.spyOn(store, 'claimMission').mockReturnValue(null);
    const said = news();
    click(claim('mission-0')!);
    expect(page().querySelector('.cheer')).toBeNull();
    expect(news()).toBe(said);
    expect(balance()).toContain('0');
  });
});

describe('cadeau du jour', () => {
  test('se prend une fois, puis annonce celui de demain sans rien reprocher', () => {
    const { store } = open({ daily: { day: TODAY - 9, count: 2 } }), miles = dailyMiles(store.get().state);
    expect(claim('daily')!.textContent).toContain(`+${miles}`);
    click(claim('daily')!);
    expect(store.get().state.miles).toBe(miles);
    expect(claim('daily')).toBeNull();
    expect(card('daily').textContent).toContain('demain');
    expect(card('daily').textContent).toContain(`+${dailyMiles(store.get().state)}`);
    expect(news()).toContain(`+${miles}`);
  });
});

describe('succès', () => {
  test('onze fiches, chacune avec ses étoiles, ce qu’il faut faire, sa barre et ses Miles', () => {
    for (const lang of ['fr', 'en'] as const) {
      const { store } = open({}, 'awards', { settings: { lang } });
      expect(all('[data-card^=award]')).toHaveLength(AWARD_IDS.length);
      for (const id of AWARD_IDS) {
        const c = card(`award-${id}`), { next } = awardOf(store.get().state, id);
        expect(c.textContent).toContain(t(lang, `award.${id}`));
        expect(c.querySelectorAll('.medal')).toHaveLength(3);
        expect(c.querySelector('.bar')).not.toBeNull();
        expect(c.textContent).toMatch(new RegExp(`\\+${AWARDS[id].miles[0]}\\sMiles`));
        expect(c.textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
        expect(next).not.toBeNull();
      }
      unmount();
    }
  });

  test('les récompenses prêtes en premier, et l’ordre ne bouge plus sous le doigt', () => {
    const { store } = open({ stats: { ...createState(0).stats, takeoffs: AWARDS.takeoffs.steps[0], bag: AWARDS.bag.steps[0] } }, 'awards');
    const order = () => all('[data-card^=award]').map((c) => c.dataset.card);
    const before = order();
    expect(before.slice(0, 2).sort()).toEqual(['award-bag', 'award-takeoffs']);
    click(claim(before[0]!.slice(6))!);
    patch(store, { flights: AWARDS.flights.steps[0] });
    expect(order()).toEqual(before);
    expect(claim('flights')).not.toBeNull();
    // la fois suivante, ce qui est prêt remonte
    click(tab('missions'));
    click(tab('awards'));
    expect(order().slice(0, 2)).toContain('award-flights');
  });

  test('prendre une étoile : elle s’allume, les Miles arrivent, et la suivante se présente', () => {
    const [first, second] = AWARDS.flights.steps, { store } = open({ flights: first }, 'awards');
    const lit = () => card('award-flights').querySelectorAll('.medal[data-on]').length;
    expect(lit()).toBe(0);
    click(claim('flights')!);
    expect(lit()).toBe(1);
    expect(store.get().state.miles).toBe(AWARDS.flights.miles[0]);
    expect(news()).toMatch(new RegExp(`${t('fr', 'award.flights')}.*1 étoile sur 3.*\\+${AWARDS.flights.miles[0]}`));
    expect(card('award-flights').querySelector('.what')!.textContent).toContain(second >= 1e6 ? 'M' : String(second).slice(0, 2));
  });

  test('plusieurs étoiles d’un coup : un double toucher n’en prend qu’une, un vrai second toucher prend la suivante', () => {
    const { store } = open({ flights: AWARDS.flights.steps[1] }, 'awards');
    click(claim('flights')!);
    click(claim('flights')!);
    expect(store.get().state.stars.flights).toBe(1);
    wait(AGAIN_MS + 1);
    click(claim('flights')!);
    expect(store.get().state.stars.flights).toBe(2);
  });

  test('tout est fait : la fiche le dit et ne demande plus rien', () => {
    open({ flights: AWARDS.flights.steps[2], stars: { ...createState(0).stars, flights: 3 } }, 'awards');
    expect(card('award-flights').textContent).toContain(t('fr', 'award.done'));
    expect(card('award-flights').textContent).not.toMatch(/\+\d/);
  });

  test('chaque étoile demande un aéroport qui existe', () => {
    expect(Math.max(...AWARDS.airports.steps)).toBeLessThanOrEqual(Object.keys(AIRPORTS).length);
  });
});

describe('jeu terminé', () => {
  const PAID = (Object.keys(DECORS) as DecorId[]).filter((id) => DECORS[id].miles > 0);
  const whole = () => page().querySelector<HTMLElement>('.whole')!, zero = createState(0);
  /** il ne manque qu'une étoile, déjà méritée */
  const ALMOST: Partial<GameState> = {
    airport: 'megahub', levels: levels('megahub', 20), flights: AWARDS.flights.steps[2], tutorialStep: GUIDE.full,
    stars: { ...Object.fromEntries(AWARD_IDS.map((id) => [id, 3])) as GameState['stars'], flights: 2 },
    stats: { ...zero.stats, airports: 6 }, decor: { ...zero.decor, owned: PAID },
  };
  const finish = () => { const all = open(ALMOST, 'awards'); click(claim('flights')!); return all; };

  test('le pourcentage et ce qui compte dedans ne se contredisent jamais', () => {
    for (const [n, own, places] of [[0, 0, 1], [1, 3, 2], [2, 9, 5], [3, 10, 6]] as const) {
      const some = { stars: Object.fromEntries(AWARD_IDS.map((id) => [id, n])) as GameState['stars'], decor: { ...zero.decor, owned: PAID.slice(0, own) }, stats: { ...zero.stats, airports: places } }, state = { ...zero, ...some };
      const { stars, decor, airports } = shares(state), { done, all: every } = completion(state);
      expect(stars[0] + decor[0] + airports[0] - 1).toBe(done);
      expect(stars[1] + decor[1] + airports[1] - 1).toBe(every);
      open(some, 'awards');
      expect(whole().textContent).toContain(percent(done / every, 'fr'));
      expect(whole().textContent).toContain(stars.join(' / '));
      expect(whole().textContent).toContain(decor.join(' / '));
      expect(whole().textContent).toContain(airports.join(' / '));
      unmount();
    }
  });

  test('la dernière étoile : d’abord la sienne, puis une fête, une seule fois, et un repère qui reste', () => {
    const { store } = finish();
    expect(dialog()!.textContent).toContain('Objectifs');
    wait(1000);
    expect(dialog()!.textContent).toContain(t('fr', 'full.text'));
    // le second toucher d'un double toucher ne la referme pas
    click($('.actions .btn'));
    expect(dialog()!.textContent).toContain(t('fr', 'full.text'));
    wait(1000);
    click($('.actions .btn'));
    // on revient là où on était
    expect(dialog()!.textContent).toContain('Objectifs');
    wait(600);
    key(dialog()!, 'Escape');
    patch(store, { playedSec: 1 });
    wait(3000);
    expect(dialog()).toBeNull();
    // une récompense à prendre ne cache pas l'étoile
    expect(pill()!.querySelector('.medal')).not.toBeNull();
    expect(pill()!.querySelector('.dot')).not.toBeNull();
    patch(store, { missions: [mission('pax', 1e18)] });
    expect(pill()!.getAttribute('aria-label')).toMatch(/terminé à 100/);
  });

  test('terminée pendant l’absence : le bilan d’abord, puis la fête, une seule fois', () => {
    const { store } = mount({ today: TODAY, state: { ...OPEN, ...ALMOST, stars: { ...ALMOST.stars!, flights: 3 } }, offline: { awaySec: 9000, countedSec: 9000, cash: 1e6, pax: 10, flights: 1, capped: false, bought: 0, moves: 0, wings: 0, miles: 60, double: 0 } });
    wait(3000);
    expect(dialog()!.textContent).toContain(t('fr', 'offline.title'));
    click($('.actions .btn'));
    expect(dialog()!.textContent).toContain(t('fr', 'full.text'));
    expect(store.get().state.tutorialStep).toBe(GUIDE_DONE);
    wait(1000);
    click($('.actions .btn'));
    wait(3000);
    expect(dialog()).toBeNull();
  });

  test('une partie déjà terminée et fêtée s’ouvre sans fête, avec son repère', () => {
    mount({ today: TODAY, state: { ...OPEN, ...ALMOST, tutorialStep: GUIDE_DONE, stars: { ...ALMOST.stars!, flights: 3 } } });
    wait(3000);
    expect(dialog()).toBeNull();
    expect(pill()!.querySelector('.medal')).not.toBeNull();
    click(pill()!);
    wait(600);
    click(tab('awards'));
    expect(whole().textContent).toMatch(/100\s%/);
  });

  test('avant 100 %, aucun repère', () => {
    mount({ today: TODAY, state: { ...OPEN, ...ALMOST, flights: 0 } });
    expect(pill()!.querySelector('.medal')).toBeNull();
  });
});

describe('le dernier objectif', () => {
  const { goal, goalServiceLevel } = AIRPORTS.megahub;
  const LAST: Partial<GameState> = { airport: 'megahub', levels: levels('megahub', goalServiceLevel), playedSec: 5000, tutorialStep: GUIDE.end, stats: { ...createState(0).stats, airports: 6 } };
  const reach = (s: Partial<GameState> = {}) => { const all = mount({ state: { ...LAST, earnedHere: goal * 0.999, ...s } }); patch(all.store, { earnedHere: goal, playedSec: 5000.1 }); wait(1000); return all; };
  const title = t('fr', 'end.title'), button = (name: 'end.go' | 'end.fly') => [...page().querySelectorAll<HTMLElement>('.actions .btn')].find((b) => b.textContent === t('fr', name))!;

  test('atteint en jouant : une vraie fin, ce qu’il reste pour les 100 %, et le jeu continue', () => {
    const { store } = reach();
    expect(dialog()!.textContent).toContain(title);
    expect(dialog()!.querySelector('.whole')!.textContent).toMatch(/Jeu terminé à \d+\s%/);
    click(button('end.go'));
    expect(dialog()).not.toBeNull();
    wait(1000);
    click(button('end.go'));
    expect(dialog()).toBeNull();
    patch(store, { playedSec: 5001 });
    wait(3000);
    expect(dialog()).toBeNull();
    expect($('.goal').textContent).toContain('Objectif atteint');
  });

  test('une seule fois dans toute la partie, même après un autre Envol', () => {
    const { store } = reach();
    wait(1000);
    click(button('end.go'));
    patch(store, { earnedHere: 0 });
    patch(store, { earnedHere: goal, playedSec: 5002 });
    wait(3000);
    expect(dialog()).toBeNull();
    // mais on peut la revoir quand on veut
    click($('.goal'));
    expect(dialog()!.textContent).toContain(title);
  });

  test('en ouvrant le jeu : seulement si l’objectif est tombé pendant l’absence, donc sans avoir été fêté', () => {
    mount({ state: { ...LAST, earnedHere: goal, tutorialStep: GUIDE.full } });
    wait(3000);
    expect(dialog()).toBeNull();
    unmount();
    const { store } = mount({ state: { ...LAST, earnedHere: goal } });
    wait(1000);
    expect(dialog()!.textContent).toContain(title);
    expect(store.get().state.tutorialStep).toBe(GUIDE.full);
  });

  test('partie effacée juste avant la fête : la nouvelle partie n’en hérite pas', () => {
    const { store } = mount({ state: { ...LAST, earnedHere: goal * 0.999 } });
    patch(store, { earnedHere: goal, playedSec: 5000.1 });
    act(() => { void store.reset(); });
    wait(3000);
    expect(dialog()).toBeNull();
  });

  test('la revoir une fois tout fêté n’efface pas que les 100 % l’ont été', () => {
    const { store } = mount({ state: { ...LAST, earnedHere: goal, tutorialStep: GUIDE_DONE } });
    click($('.goal'));
    expect(dialog()!.textContent).toContain(title);
    expect(store.get().state.tutorialStep).toBe(GUIDE_DONE);
  });

  test('une fenêtre est ouverte : la fête attend qu’on la ferme', () => {
    const { store } = mount({ state: { ...LAST, earnedHere: goal * 0.999 } });
    click($('.gear'));
    patch(store, { earnedHere: goal, playedSec: 5000.1 });
    wait(3000);
    expect(dialog()!.textContent).toContain('Réglages');
    key(dialog()!, 'Escape');
    expect(dialog()!.textContent).toContain(title);
  });

  test('le joueur regardait son objectif : la fin s’ouvre là, et pas deux fois', () => {
    const { store } = mount({ state: { ...LAST, earnedHere: goal * 0.999 } });
    click($('.goal'));
    expect(dialog()!.textContent).toContain(t('fr', 'end.textSoon'));
    patch(store, { earnedHere: goal, playedSec: 5000.1 });
    expect(dialog()!.textContent).toContain(title);
    wait(3000);
    click(button('end.go'));
    wait(3000);
    expect(dialog()).toBeNull();
  });

  test('le pilote s’envole pendant la fête : elle reste ouverte, sans erreur', () => {
    const { store } = reach({ wings: 1e6, auto: { build: false, grow: false, chores: false, move: false, fly: true } });
    const { stats } = store.get().state;
    patch(store, { airport: 'aerodrome', levels: levels('aerodrome', 1), earnedHere: 0, wings: 2e6, stats: { ...stats, takeoffs: 1 } });
    expect(dialog()!.textContent).toContain(title);
    wait(1000);
    click(button('end.fly'));
    expect(dialog()).toBeNull();
    expect($('#tab-flight').getAttribute('aria-selected')).toBe('true');
  });

  test('objectif en cours : dit ce qui manque, et propose l’Envol', () => {
    mount({ state: { ...LAST, earnedHere: goal / 2 } });
    expect($('.goal').textContent).toMatch(/Dernier objectif.*50/);
    click($('.goal'));
    expect(dialog()!.textContent).toContain(t('fr', 'end.textSoon'));
    click(button('end.fly'));
    expect($('#tab-flight').getAttribute('aria-selected')).toBe('true');
  });
});

describe('boutique', () => {
  const SHOP: Partial<GameState> = { miles: 10_000, airport: 'national', levels: levels('national', 20) };
  test('trois boosts : leur effet exact, et un prix en Miles sur le bouton, rien d’autre', () => {
    const { store } = open(SHOP, 'market');
    for (const id of Object.keys(BOOSTS) as BoostId[]) expect(buy(id)!.querySelector('.price')!.textContent).toBe(String(BOOSTS[id].miles));
    expect(card('boost-double').textContent).toMatch(new RegExp(`Revenus ×${BOOST_FACTOR} pendant`));
    // l'argent que donnerait l'avance de revenus, maintenant
    expect(card('boost-warp').textContent).toContain(money(store.get().flow.income * BOOSTS.warp.sec, 'fr'));
    expect(all('[data-buy]').map((b) => b.textContent).join()).not.toContain('$');
  });

  test('revenus doublés : le temps en réserve s’ajoute, et le plafond est dit', () => {
    const { store } = open({ ...SHOP, boost: 0 }, 'market'), hours = (sec: number) => new RegExp(`${sec / 3600}\\sh`);
    expect(card('boost-double').textContent).toMatch(hours(BOOST_MAX_SEC));
    click(buy('double')!);
    click(buy('double')!);
    expect(store.get().state.boost).toBe(BOOSTS.double.sec);
    expect(store.get().state.miles).toBe(10_000 - BOOSTS.double.miles);
    expect(card('boost-double').textContent).toMatch(/En réserve/);
    patch(store, { boost: BOOST_MAX_SEC - 60 });
    expect(card('boost-double').textContent).toMatch(/Réserve pleine/);
    expect(buy('double')!.getAttribute('aria-disabled')).toBe('true');
    const { miles } = store.get().state;
    wait(AGAIN_MS + 1);
    click(buy('double')!);
    expect(store.get().state.miles).toBe(miles);
    expect(news()).toMatch(/Réserve pleine/);
  });

  test('avance de revenus : l’argent annoncé est l’argent reçu', () => {
    const { store } = open({ ...SHOP, cash: 0 }, 'market'), promised = money(store.get().flow.income * BOOSTS.warp.sec, 'fr');
    click(buy('warp')!);
    expect(money(store.get().state.cash, 'fr')).toBe(promised);
    expect(card('boost-warp').querySelector('.cheer')!.textContent).toContain(promised);
    expect(news()).toContain(promised);
  });

  test('pendant un boost : les montants annoncés restent ceux qu’on reçoit, et l’avance de revenus le précise', () => {
    const { store } = open({ ...SHOP, cash: 0, boost: 3600 }, 'market'), promised = money(store.get().flow.income * BOOSTS.warp.sec, 'fr');
    expect(card('boost-warp').textContent).toContain(`${promised}, sans le boost en cours`);
    expect(card('boost-vip').textContent).toContain(money(eventCash(store.get().state, 'vip'), 'fr'));
    click(buy('warp')!);
    expect(money(store.get().state.cash, 'fr')).toBe(promised);
  });

  test('appeler un VIP : la fenêtre se ferme pour qu’on puisse l’accueillir', () => {
    const { store } = open(SHOP, 'market');
    click(buy('vip')!);
    click(buy('vip')!);
    expect(store.get().state.miles).toBe(10_000 - BOOSTS.vip.miles);
    wait(1000);
    expect(dialog()).toBeNull();
    expect(page().querySelector('.act[data-action=vip]')).not.toBeNull();
  });

  test('une action attend déjà : le VIP le dit, et ne coûte rien', () => {
    const { store } = open({ ...SHOP, event: { kind: 'bag', left: 12 } }, 'market');
    expect(buy('vip')!.getAttribute('aria-disabled')).toBe('true');
    expect(card('boost-vip').textContent).toContain(t('fr', 'boost.vip.busy'));
    click(buy('vip')!);
    expect(store.get().state.miles).toBe(10_000);
    expect(dialog()).not.toBeNull();
  });

  test('sans assez de Miles : ce qui manque se lit sur la fiche et s’entend, rien n’est pris', () => {
    const cost = BOOSTS.warp.miles, { store } = open({ ...SHOP, miles: cost - 1 }, 'market');
    expect(card('boost-warp').querySelector('.wait')!.textContent).toMatch(/^Il te manque 1\sMile$/);
    click(buy('warp')!);
    expect(store.get().state.miles).toBe(cost - 1);
    expect(news()).toMatch(/Il te manque 1\sMile/);
    expect(page().querySelector('.cheer')).toBeNull();
  });

  test('décorations : acheter, porter, changer, et la pastille de chacune', () => {
    const { store } = open(SHOP, 'market'), paid = (Object.keys(DECORS) as DecorId[]).filter((id) => DECORS[id].miles > 0);
    for (const id of Object.keys(DECORS) as DecorId[]) {
      expect(card(`decor-${id}`).textContent).toContain(TEXTS.fr[`decor.${id}`]);
      expect(card(`decor-${id}`).querySelector('img')!.getAttribute('src')).toContain(`decor-${id}`);
    }
    expect(card('decor-house').textContent).toContain('Porté');
    const id = paid.find((d) => DECORS[d].slot === 'livery')!;
    click(buy(id)!);
    expect(store.get().state.decor.livery).toBe(id);
    expect(store.get().state.miles).toBe(10_000 - DECORS[id].miles);
    expect(card(`decor-${id}`).textContent).toContain('Porté');
    expect(buy(id)).toBeNull();
    expect(news()).toContain(TEXTS.fr[`decor.${id}`]);
    click(wear('house')!);
    expect(store.get().state.decor.livery).toBe('house');
    expect(wear(id)!.textContent).toContain('Porter');
    expect(store.get().state.miles).toBe(10_000 - DECORS[id].miles);
  });
});

describe('découverte', () => {
  const bubble = () => page().querySelector<HTMLElement>('.bubble');
  test('la première fois que les Objectifs s’ouvrent : une phrase, qui part quand on y va', () => {
    const { store } = mount({ today: TODAY, state: { ...OPEN, tutorialStep: GUIDE.goals } });
    expect(bubble()!.textContent).toContain(t('fr', 'tuto.goals'));
    // rien à passer, pas d'étapes à compter : une seule phrase
    expect(bubble()!.querySelector('.link, .steps i')).toBeNull();
    click(pill()!);
    wait(550);
    key(dialog()!, 'Escape');
    expect(bubble()).toBeNull();
    expect(store.get().state.tutorialStep).toBe(GUIDE.flight);
  });

  test('« Compris ! » suffit, et elle ne revient pas', () => {
    const { store } = mount({ today: TODAY, state: { ...OPEN, tutorialStep: GUIDE.goals } });
    click($('.bubble .btn'));
    expect(bubble()).toBeNull();
    patch(store, { pax: 20 });
    expect(bubble()).toBeNull();
  });

  test('pas avant que les Objectifs soient ouverts', () => {
    mount({ today: TODAY, state: { tutorialStep: GUIDE.goals, earnedTotal: GOALS_FROM - 1 } });
    expect(bubble()).toBeNull();
  });
});

test('un battement de la partie ne réécrit que ce qui a changé dans la fenêtre', () => {
  const { store } = open({}, 'awards'), watch = new MutationObserver(() => {});
  watch.observe(dialog()!, { subtree: true, childList: true, attributes: true, characterData: true });
  for (let i = 1; i <= 20; i++) patch(store, { playedSec: i / 10, cash: i });
  expect(watch.takeRecords()).toHaveLength(0);
});

describe('téléphone occupé : le second toucher d’un double toucher est traité en retard', () => {
  test('il ne referme pas les Objectifs ; un vrai toucher à côté, si', () => {
    mount({ state: { earnedTotal: 1e6 } });
    const at = performance.now();
    click($('.miles-pill'));
    wait(900);
    clickLate($('.modal'), at + 130);
    expect(dialog()).not.toBeNull();
    clickLate($('.cross'), at + 130);
    expect(dialog()).not.toBeNull();
    click($('.modal'));
    expect(dialog()).toBeNull();
  });

  test('il n’achète pas une seconde fois', () => {
    const { store } = open({ miles: 1000, airport: 'national', levels: levels('national', 20) }, 'market'), at = performance.now();
    click(buy('warp')!);
    wait(900);
    clickLate(buy('warp')!, at + 130);
    expect(store.get().state.miles).toBe(1000 - BOOSTS.warp.miles);
    click(buy('warp')!);
    expect(store.get().state.miles).toBe(1000 - 2 * BOOSTS.warp.miles);
  });
});

test('un objectif encore immense dit que c’est normal, et comment y arriver ; tout proche, non', () => {
  for (const [part, far] of [[0.001, true], [0.5, false]] as const) {
    mount({ state: { airport: 'hub', levels: levels('hub', 20), earnedHere: AIRPORTS.hub.goal * part, tutorialStep: GUIDE_DONE } });
    click($('[data-guide="goal"]'));
    expect(dialog()!.textContent!.includes(t('fr', 'move.far'))).toBe(far);
    unmount();
  }
});

// @vitest-environment happy-dom
import { describe, expect, test, vi } from 'vitest';
import { ADVISED, PERKS, WING_BONUS, WING_UNIT } from '../content/envol.ts';
import { t, tn } from '../content/i18n.ts';
import { bonusOf, perk, takeOffAdvised } from '../sim/index.ts';
import type { GameState, PerkDef } from '../sim/types.ts';
import { perkText, wingsWanted } from './Flight.tsx';
import { count, money, price } from './format.ts';
import { GUIDE, GUIDE_DONE } from './guide.ts';
import { levels, setup } from './harness.ts';

const { mount, unmount, page, $, all, dialog, actions, news, click, key, wait, patch } = setup();
/** l'argent gagné en tout qui mérite `n` Ailes */
const worth = (n: number) => n ** 2 * WING_UNIT * (1 + 1e-9);
const at = (wings: number, earned: number, more: Partial<GameState> = {}): Partial<GameState> => ({
  airport: 'international', levels: levels('international', 20), tutorialStep: GUIDE_DONE, wings, earnedTotal: worth(earned), earnedRun: worth(earned),
  cash: 1e20, miles: 77, team: { services: 4, shops: 4, runway: 4 }, daily: { day: 20_000, count: 1 }, ...more,
});
const line = (p: PerkDef) => perkText(p, { lang: 'fr', trn: (key, n, vars) => tn('fr', key, n, { n, ...vars }) });
const bonus = (wings: number) => count(Math.round((bonusOf(wings) - 1) * 100), 'fr');
const open = (s: Partial<GameState>) => { const all = mount({ state: s }); click($('#tab-flight')); return all; };
const fly = () => page().querySelector<HTMLElement>('[data-guide="fly"]');
const confirm = () => page().querySelector<HTMLElement>('[data-fly="go"]');

describe('onglet Envol', () => {
  test('avant l’international : verrouillé, avec sa raison', () => {
    open({ airport: 'national', levels: levels('national', 5) });
    expect($('#tab-flight').textContent).toContain('verrouillé');
    expect($('.tag').textContent).toContain(t('fr', 'the.international'));
    expect($('.sheet').textContent).toMatch(new RegExp(`${Math.round(WING_BONUS * 100)}\\s%`));
    expect(fly()).toBeNull();
  });

  test('Ailes et bonus, maintenant et après', () => {
    const best = 12 + wingsWanted(12);
    open(at(12, best));
    const [now, after] = all('.wings-now, .wings-after').map((e) => e.textContent!);
    expect(now).toMatch(/12\sAiles/);
    expect(now).toContain(`+${bonus(12)}`);
    expect(after).toMatch(new RegExp(`${best}\\sAiles`));
    expect(after).toContain(`+${bonus(best)}`);
    expect(after).toContain('pour toujours');
    expect(fly()!.textContent).toMatch(new RegExp(`S’envoler.*\\+${best - 12}\\sAiles`));
    expect($('.sheet .hint').textContent).toContain('C’est le bon moment');
  });

  test('déménager avec des Ailes : la fenêtre annonce le niveau où l’on arrive vraiment', () => {
    const wings = PERKS.find((p) => p.kind === 'levels')!.wings, { store } = mount({ state: { airport: 'aerodrome', levels: levels('aerodrome', 60), earnedHere: 1e9, earnedTotal: 1e9, wings, tutorialStep: GUIDE_DONE } });
    const start = perk(store.get().state, 'levels');
    expect(start).toBeGreaterThan(1);
    click($('[data-guide="goal"]'));
    expect(dialog()!.textContent).toMatch(new RegExp(`niveaux reviennent à ${start}\\D`));
    expect(store.move()).toBe(true);
    expect(store.get().state.levels.checkin).toBe(start);
  });

  test('le bouton dit s’il se touche : vif au bon moment, pâle trop tôt, gris sans Aile à gagner', () => {
    const look = () => { const { idle } = fly()!.dataset, off = fly()!.getAttribute('aria-disabled') === 'true'; unmount(); return off ? 'gris' : idle ? 'pâle' : 'vif'; };
    const seen = [12 + wingsWanted(12), 13, 12].map((earned) => { open(at(12, earned)); return look(); });
    expect(seen).toEqual(['vif', 'pâle', 'gris']);
  });

  test('trop tôt : dit combien d’Ailes attendre, et ce nombre est le bon', () => {
    for (const wings of [0, 1, 7, 12, 99]) {
      const wanted = wingsWanted(wings);
      expect(bonusOf(wings + wanted)).toBeGreaterThanOrEqual(ADVISED * bonusOf(wings));
      expect(bonusOf(wings + wanted - 1)).toBeLessThan(ADVISED * bonusOf(wings));
      const { store } = open(at(wings, wings + wanted - 1));
      expect(takeOffAdvised(store.get().state)).toBe(false);
      expect($('.sheet .hint').textContent).toMatch(new RegExp(`Attends encore un peu.*\\+${wanted}\\sAiles`));
      unmount();
    }
  });

  test('aucune Aile à gagner : le bouton ne fait rien, et dit pourquoi', () => {
    const { store } = open(at(5, 5));
    expect(fly()!.getAttribute('aria-disabled')).toBe('true');
    // l'argent qui sépare 5 Ailes de 6
    expect($('.sheet .hint').textContent).toContain(`gagne ${price(WING_UNIT * 36 - store.get().state.earnedTotal, 'fr')} de plus pour ta prochaine Aile`);
    click(fly()!);
    expect(dialog()).toBeNull();
    expect(news()).toMatch(/prochaine Aile/);
    expect(store.get().state.wings).toBe(5);
  });

  test('avantages : ceux qu’on a, puis le prochain avec les Ailes qui manquent', () => {
    const [first, second] = PERKS as [typeof PERKS[0], typeof PERKS[0]];
    open(at(first.wings, first.wings));
    const text = $('.flight').textContent!;
    expect(text).toContain(t('fr', `perk.${first.kind}`, { n: first.value }));
    expect(text).toContain(t('fr', `perk.${second.kind}`, { n: second.value }));
    expect(text).toMatch(new RegExp(`Encore ${second.wings - first.wings}\\sAile`));
    unmount();
    open(at(0, second.wings));
    expect($('.flight').textContent).toContain(t('fr', 'flight.soon'));
    unmount();
    open(at(PERKS.at(-1)!.wings, PERKS.at(-1)!.wings));
    expect($('.flight').textContent).toContain(t('fr', 'flight.all'));
  });

  test('après un Envol, de retour à l’aérodrome : bonus et avantages restent lisibles, et le prochain départ est annoncé', () => {
    open({ wings: 12, tutorialStep: GUIDE_DONE });
    expect($('#tab-flight').textContent).not.toContain('verrouillé');
    expect($('.wings-now').textContent).toContain(`+${bonus(12)}`);
    expect($('.sheet .hint').textContent).toContain(t('fr', 'the.international'));
    expect(fly()).toBeNull();
  });

  test('le bandeau du haut affiche le vrai nombre d’Ailes', () => {
    const { store } = mount({ state: at(12_345, 12_345) });
    expect($('.wings-pill').textContent).toMatch(/12\s345/);
    expect($('.wings-pill').getAttribute('aria-label')).toMatch(/Ailes\s: 12\s345/);
    patch(store, { wings: 3 });
    expect($('.wings-pill').textContent).toContain('3');
    click($('.wings-pill'));
    expect($('#tab-flight').getAttribute('aria-selected')).toBe('true');
  });
});

describe('s’envoler', () => {
  test('la confirmation dit ce qui repart à zéro, ce qu’on garde, les Ailes et le nouveau bonus', () => {
    open(at(12, 34, { boost: 600 }));
    click(fly()!);
    const lists = all('[role=dialog] .fate ul').map((l) => l.textContent!);
    for (const id of ['airport', 'cash', 'levels', 'team'] as const) expect(lists[0]).toContain(t('fr', `fly.lose.${id}`));
    for (const id of ['wings', 'miles', 'awards', 'decor', 'boost'] as const) expect(lists[1]).toContain(t('fr', `fly.keep.${id}`));
    expect($('.prize b').textContent).toMatch(/\+22\sAiles/);
    expect(dialog()!.textContent).toMatch(new RegExp(`\\+${bonus(12).replace(/\s/g, '\\s')}\\s%.*\\+${bonus(34).replace(/\s/g, '\\s')}\\s%`));
  });

  test('sans boost, il n’est pas cité', () => {
    open(at(12, 34));
    click(fly()!);
    expect(dialog()!.textContent).not.toContain(t('fr', 'fly.keep.boost'));
  });

  test('deux touchers rapides ne partent pas ; « Pas encore » et Échap non plus', () => {
    const { store } = open(at(12, 34)), spy = vi.spyOn(store, 'takeOff');
    click(fly()!);
    click(confirm()!);
    wait(300);
    click(confirm()!);
    expect(spy).not.toHaveBeenCalled();
    wait(1000);
    click(actions().find((b) => b.textContent === t('fr', 'fly.no'))!);
    expect(dialog()).toBeNull();
    click(fly()!);
    key(dialog()!, 'Escape');
    expect(dialog()).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    expect(store.get().state.airport).toBe('international');
  });

  test('confirmer : l’aérodrome, une fête avec le nouveau bonus et de quoi repartir, qu’un double toucher ne ferme pas', () => {
    // sans mission en cours : celles que l'Envol retire sont payées en Miles
    const { store } = open(at(12, 34));
    patch(store, { missions: [] });
    fly()!.focus();
    click(fly()!);
    wait(1000);
    const go = confirm()!;
    click(go);
    if (go.isConnected) click(go);
    const { state } = store.get();
    expect(state).toMatchObject({ airport: 'aerodrome', wings: 34, miles: 77, stats: { takeoffs: 1 } });
    expect(dialog()!.textContent).toContain(t('fr', 'flown.title'));
    expect(dialog()!.textContent).toContain(`+${bonus(34)}`);
    expect(dialog()!.textContent).toMatch(/22\sAiles de plus/);
    expect(dialog()!.textContent).toContain(money(state.cash, 'fr'));
    // seuls les avantages déjà en vigueur, et le meilleur de chaque sorte
    for (const p of PERKS) {
      const mine = all('.gifts li').find((l) => l.textContent!.replace('Nouveau', '') === line(p));
      expect(!!mine, line(p)).toBe(p.wings <= 34 && perk(state, p.kind) === p.value);
      // ce que cet Envol vient d'apporter se repère
      if (mine) expect(mine.textContent!.includes('Nouveau'), line(p)).toBe(p.wings > 12);
    }
    click(actions()[0]!);
    expect(dialog()).not.toBeNull();
    wait(1000);
    click(actions()[0]!);
    expect(dialog()).toBeNull();
    expect($('#tab-services').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe($('#tab-services'));
    expect($('.wings-pill').textContent).toContain('34');
    expect(all('.row')).toHaveLength(3);
  });

  test('un refus ne fête rien', () => {
    const { store } = open(at(12, 34));
    vi.spyOn(store, 'takeOff').mockReturnValue(null);
    click(fly()!);
    wait(1000);
    click(confirm()!);
    expect(page().textContent).not.toContain(t('fr', 'flown.title'));
  });
});

test('un très grand nombre d’Ailes ne bloque pas le jeu et tient à l’écran', () => {
  for (const wings of [1e9, 1.234e15, 1e40]) {
    expect(wingsWanted(wings)).toBeGreaterThan(wings);
    open(at(wings, wings * 1.5));
    expect(page().textContent).not.toMatch(/NaN|undefined|e\+/);
    unmount();
  }
});

test('au bon moment sauf pour une raison : la phrase la dit au lieu de compter des Ailes', () => {
  // tout juste arrivé au grand hub avec beaucoup d'Ailes à gagner
  const { store } = open(at(12, 60, { airport: 'hub', levels: levels('hub', 20), earnedHere: 0 }));
  if (takeOffAdvised(store.get().state)) return;
  expect($('.sheet .hint').textContent).toBe(t('fr', 'flight.settle'));
  expect(fly()!.dataset.idle).toBe('true');
});

describe('le bon moment', () => {
  const dot = () => page().querySelector('#tab-flight .dot'), bubble = () => page().querySelector('.bubble');
  test('un repère calme sur l’onglet, qui part quand on y va', () => {
    const { store } = mount({ state: at(12, 13) });
    expect(dot()).toBeNull();
    patch(store, { earnedTotal: worth(12 + wingsWanted(12)) });
    expect(dot()).not.toBeNull();
    expect($('#tab-flight').textContent).toContain(t('fr', 'tab.fly'));
    click($('#tab-flight'));
    click($('#tab-services'));
    expect(dot()).toBeNull();
  });

  test('la toute première fois, une phrase l’explique ; elle ne revient pas', () => {
    const { store } = mount({ state: at(0, 1, { tutorialStep: GUIDE.flight }) });
    expect(bubble()).toBeNull();
    patch(store, { earnedTotal: worth(40) });
    expect(bubble()!.textContent).toContain(t('fr', 'tuto.flight'));
    click($('#tab-flight'));
    expect(bubble()).toBeNull();
    expect(store.get().state.tutorialStep).toBe(GUIDE.auto);
    click($('#tab-services'));
    expect(bubble()).toBeNull();
  });

  test('une vieille partie qui a tout vu ne revoit rien', () => {
    const { store } = mount({ state: at(0, 40, { tutorialStep: 99 }) });
    expect(bubble()).toBeNull();
    expect(store.get().state.tutorialStep).toBe(GUIDE_DONE);
  });
});

test('avec l’équipe offerte par les Ailes, l’onglet Équipe ne dit plus qu’elle reste à recruter', () => {
  mount({ state: { wings: 50, team: { services: 1, shops: 1, runway: 1 }, tutorialStep: GUIDE_DONE } });
  click($('#tab-team'));
  expect($('.sheet').textContent).toContain(t('fr', 'team.ready'));
  expect($('.sheet').textContent).not.toContain(t('fr', 'team.text'));
});

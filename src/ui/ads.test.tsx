// @vitest-environment happy-dom
import { act } from 'preact/test-utils';
import { expect, test } from 'vitest';
import { createAds, type End } from '../app/ads.ts';
import { AD_BOOSTS_A_DAY, BOOST_MAX_SEC } from '../content/market.ts';
import type { OfflineReport } from '../sim/types.ts';
import type { DemoOptions } from './demoStore.ts';
import { setup } from './harness.ts';

const { mount, dialog, $, all, click, wait, settle, news, page } = setup();
const plain = (el?: Element | null) => (el?.textContent ?? '').replace(/\s/g, ' ');
const text = () => plain(dialog()), ad = () => page().querySelector<HTMLButtonElement>('[data-ad]');
const AWAY: OfflineReport = { awaySec: 9000, countedSec: 9000, cash: 500, pax: 10, flights: 1, capped: false, bought: 0, moves: 0, wings: 0, miles: 0, double: 500 };
const TODAY = 20_000;

/** le jeu, avec des pubs de théâtre */
function play(o: DemoOptions) {
  let end: (e: End) => void = () => {}, find: (why: string | null) => void = () => {}, shown = 0, choice = false, slow = false;
  const game = mount({ today: TODAY, ...o, state: { earnedHere: 1e6, earnedTotal: 1e6, miles: 50, ...o.state }, ads: {
    earn: (reward, wanted) => createAds({ ready: () => (slow ? new Promise((ok) => { find = ok; }) : Promise.resolve(null)), show: () => new Promise((ok) => { shown++; end = ok; }), choices: async () => false }, game.store, () => {}).earn(reward, wanted),
    choices: async () => choice,
  } });
  return { ...game, shown: () => shown, allow: () => { choice = true; }, slow: () => { slow = true; }, found: async () => { find(null); await settle(); }, finish: async (e: End) => { await settle(); await act(async () => { end(e); }); await settle(); } };
}
const market = () => { click($('.miles-pill')); wait(600); click($('#page-market')); wait(100); };

test('sans pubs dans cette version du jeu : aucun bouton, nulle part', () => {
  const { store } = mount({ today: TODAY, offline: AWAY, state: { earnedHere: 1e6, earnedTotal: 1e6 } });
  wait(600);
  expect(ad()).toBeNull();
  act(() => store.closeOffline());
  market();
  expect(ad()).toBeNull();
  expect(text()).not.toContain('pub');
});

test('au retour : la somme exacte est annoncée, la pub la double, et le bouton disparaît', async () => {
  const game = play({ offline: AWAY }), { cash } = game.store.get().state;
  wait(600);
  expect(plain(ad())).toContain('Doubler : +500 $');
  expect(plain(ad())).toContain('en regardant une pub');
  game.heard();
  click(ad()!);
  expect(ad()!.getAttribute('aria-disabled')).toBe('true');
  expect(plain(ad())).toContain('On cherche une pub');
  click(ad()!);
  await settle();
  expect(game.shown()).toBe(1);
  await game.finish('seen');
  expect(game.store.get().state.cash).toBeCloseTo(cash + 500);
  expect(text()).toContain('doublé !');
  expect(text()).toContain('+1 000 $');
  expect(ad()).toBeNull();
  expect(game.heard()).toContain('reward');
});

test.each([['left', 'Pub arrêtée avant la fin'], ['none', 'Pas de pub disponible']] as const)('pub « %s » : on dit pourquoi, et on peut réessayer', async (end, why) => {
  const game = play({ offline: AWAY }), { cash } = game.store.get().state;
  wait(600);
  click(ad()!);
  await game.finish(end);
  expect(text()).toContain(why);
  expect(news()).toContain(why);
  expect(game.store.get().state.cash).toBe(cash);
  click(ad()!);
  await settle();
  expect(game.shown()).toBe(2);
  expect(text()).not.toContain(why);
});

test('absence trop courte : rien à doubler ; aéroport changé en route : « encore », pas « doubler »', () => {
  play({ offline: { ...AWAY, double: 0 } });
  wait(600);
  expect(ad()).toBeNull();
  play({ offline: AWAY, state: { earnedHere: 120 } });
  wait(600);
  expect(plain(ad())).toContain('Encore +120 $');
});

test('« Au travail ! » pendant la recherche : la pub ne surgit pas après coup', async () => {
  const game = play({ offline: AWAY });
  game.slow();
  wait(600);
  click(ad()!);
  click(all('[role=dialog] .btn').at(-1)!);
  wait(600);
  await game.found();
  expect(game.shown()).toBe(0);
});

test('fermer la fenêtre pendant la pub ne perd pas le bonus', async () => {
  const game = play({ offline: AWAY }), { cash } = game.store.get().state;
  wait(600);
  click(ad()!);
  const { store } = game;
  await game.finish('seen');
  act(() => store.closeOffline());
  expect(store.get().state.cash).toBeCloseTo(cash + 500);
});

test('Boutique : ×2 pendant 2 h sans Miles, avec le compte de la journée', async () => {
  const game = play({});
  market();
  for (let n = AD_BOOSTS_A_DAY; n > 0; n--) {
    expect(text()).toContain(n > 1 ? `Encore ${n} pubs possibles` : 'Encore 1 pub possible');
    click(ad()!);
    await game.finish('seen');
    act(() => game.store.patch({ boost: 0 }));
    wait(1500);
  }
  expect(game.store.get().state.miles).toBe(50);
  expect(text()).toContain('d’autres demain');
  expect(ad()).toBeNull();
  // les Miles, eux, marchent toujours
  expect(all('[data-buy=double]')).toHaveLength(1);
});

test('Boutique, pub quittée trop tôt : dit sous le texte de la fiche, pas entre les deux boutons', async () => {
  const game = play({});
  market();
  click(ad()!);
  await game.finish('left');
  expect(plain($('[data-card=boost-double] .info'))).toContain('Pub arrêtée avant la fin');
  expect(plain($('[data-card=boost-double] .side'))).not.toContain('arrêtée');
  expect(game.store.get().state.ads.count).toBe(0);
});

test('réserve pleine : la pub n’est pas lancée pour rien', () => {
  const game = play({ state: { boost: BOOST_MAX_SEC } });
  market();
  game.heard();
  expect(ad()!.getAttribute('aria-disabled')).toBe('true');
  click(ad()!);
  expect(game.shown()).toBe(0);
  expect(game.heard()).toEqual(['no']);
  expect(news()).toContain('Réserve pleine');
});

test('réglages : revoir ses choix, et le dire quand il n’y en a pas', async () => {
  const game = play({}), choices = () => all('[role=dialog] .link').find((b) => b.textContent!.includes('Mes choix pour les pubs'))!;
  click($('[aria-label="Réglages"]'));
  wait(600);
  click(choices());
  await settle();
  expect(text()).toContain('aucun choix à te demander');
  game.allow();
  click(choices());
  await settle();
  expect(text()).not.toContain('aucun choix à te demander');
});

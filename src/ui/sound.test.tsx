// @vitest-environment happy-dom
import { act } from 'preact/test-utils';
import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { WING_UNIT } from '../content/envol.ts';
import { AWARDS } from '../content/goals.ts';
import type { GameState } from '../sim/types.ts';
import { GUIDE_DONE } from './guide.ts';
import { levels, RICH, setup } from './harness.ts';
import { HOLD_EVERY_MS, HOLD_WAIT_MS } from './hold.ts';

const { mount, unmount, $, all, dialog, actions, buyButton, click, pointer, key, wait, patch } = setup();
const TODAY = 20_000;
/** monte le jeu, oublie ce qui a sonné jusque-là, et rend ce que fait sonner un geste */
function play(state: Partial<GameState>, more: Parameters<typeof mount>[0] = {}) {
  const game = mount({ today: TODAY, ...more, state: { tutorialStep: GUIDE_DONE, ...state } });
  return { ...game, sounds: (el: Element) => { game.heard(); click(el); return game.heard(); } };
}

test('acheter : ouverture, niveau, palier, et un refus', () => {
  const { sounds, store } = play({ cash: RICH, levels: { checkin: 1, baggage: 9, gate: 1, vending: 0, tourism: 1 } });
  expect(sounds(buyButton('checkin'))).toEqual(['buy']);
  expect(sounds(buyButton('baggage'))).toEqual(['milestone']);
  click($('#tab-shops'));
  expect(sounds(buyButton('vending'))).toEqual(['open']);
  patch(store, { cash: 0 });
  expect(sounds(buyButton('vending'))).toEqual(['no']);
});

test('une main posée : un bruit par achat, rien au relâchement, et aucun refus quand l’argent s’épuise', () => {
  const { store, heard } = play({ cash: RICH, levels: { ...levels('aerodrome', 100) } }), b = buyButton('checkin');
  heard();
  pointer(b, 'pointerdown');
  wait(HOLD_WAIT_MS + HOLD_EVERY_MS * 3);
  expect(heard()).toEqual(['buy', 'buy', 'buy', 'buy']);
  patch(store, { cash: 0 });
  wait(HOLD_EVERY_MS * 4);
  pointer(b, 'pointerup');
  click(b);
  expect(heard()).toEqual([]);
});

test('l’équipe : recruter, puis faire progresser', () => {
  const { sounds } = play({ airport: 'regional', levels: levels('regional', 5), cash: RICH });
  click($('#tab-team'));
  expect(sounds($('[data-guide=buy-runway]'))).toEqual(['hire']);
  expect(sounds($('[data-guide=buy-runway]'))).toEqual(['buy']);
});

test.each(['vip', 'rush', 'bag'] as const)('petite action « %s » : son propre bruit, du bouton comme de la carte', (kind) => {
  const { sounds, store, ui, heard } = play({ event: { kind, left: 10 } });
  expect(sounds($('button.act'))).toEqual([kind]);
  patch(store, { event: { kind, left: 10 } });
  act(() => ui.collect());
  expect(heard()).toEqual([kind]);
});

test('Objectifs : cadeau, mission, étoile, coup de pouce, décoration, refus', () => {
  const { sounds, store } = play({
    earnedTotal: 1e6, miles: 100, pax: 20, daily: { day: 0, count: 0 }, missions: [{ kind: 'pax', from: 0, target: 20, miles: 3 }], flights: AWARDS.flights.steps[0],
  });
  click($('.miles-pill'));
  wait(600);
  expect(sounds($('[data-claim=daily]'))).toEqual(['reward']);
  expect(sounds($('[data-claim=mission-0]'))).toEqual(['reward']);
  expect(sounds($('#page-awards'))).toEqual(['tap']);
  expect(sounds($('[data-claim=flights]'))).toEqual(['star']);
  click($('#page-market'));
  const twice = $('[data-buy=double]');
  expect(sounds(twice)).toEqual(['boost']);
  // la fin d'un double toucher n'a rien fait : elle ne s'entend pas
  expect(sounds(twice)).toEqual([]);
  expect(sounds($('[data-buy=sunset]'))).toEqual(['decor']);
  patch(store, { miles: 0 });
  expect(sounds($('[data-buy=lagoon]'))).toEqual(['no']);
});

test('déménager et s’envoler : un seul grand bruit, et l’accueil se tait', () => {
  const { goal, goalServiceLevel } = AIRPORTS.regional;
  const move = play({ airport: 'regional', levels: levels('regional', goalServiceLevel), earnedHere: goal });
  click($('.goal'));
  expect(move.sounds(actions()[1]!)).toEqual(['move']);
  unmount();
  const earned = 60 ** 2 * WING_UNIT, fly = play({ airport: 'international', levels: levels('international', 20), earnedTotal: earned, earnedRun: earned });
  click($('#tab-flight'));
  expect(fly.sounds($('[data-guide=fly]'))).toEqual(['tap']);
  wait(1000);
  expect(fly.sounds($('[data-fly=go]'))).toEqual(['fly']);
  unmount();
  const grey = play({ airport: 'international', levels: levels('international', 20) });
  click($('#tab-flight'));
  expect(grey.sounds($('[data-guide=fly]'))).toEqual(['no']);
});

test('retour d’absence : le bonjour s’entend quand on se remet au travail', () => {
  const { sounds } = play({}, { offline: { awaySec: 9000, countedSec: 9000, cash: 1e6, pax: 10, flights: 1, capped: false, bought: 0, moves: 0, wings: 0, miles: 0, double: 0 } });
  expect(sounds(actions()[0]!)).toEqual(['welcome']);
});

test('tout le reste : un petit « toc », et un interrupteur le sien', () => {
  const { sounds, ui, heard } = play({ earnedTotal: 1e6, daily: { day: TODAY, count: 1 } });
  for (const el of ['#tab-shops', '#tab-services', '[data-row=gate] .row-main', '.gear']) expect(sounds($(el)), el).toEqual(['tap']);
  expect(sounds(all('[role=switch]')[0]!)).toEqual(['switch']);
  expect(sounds($('[lang=en]'))).toEqual(['tap']);
  key(dialog()!, 'Escape');
  heard();
  act(() => ui.select('checkin'));
  expect(heard()).toEqual(['tap']);
});

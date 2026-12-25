// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import type { Habits, Pocket } from '../app/pocket.ts';
import type { OfflineReport } from '../sim/types.ts';
import { setup } from './harness.ts';

const { mount, dialog, all, $, click, wait, settle } = setup();
const text = () => dialog()?.textContent ?? '';
const named = (label: string) => all('[role=switch]').find((b) => b.textContent!.includes(label))!;
const button = (label: string) => all('[role=dialog] button').find((b) => b.textContent!.includes(label));
let updates = 0;
/** un téléphone de théâtre */
function pocket(allowed = true): Pocket {
  let habits: Habits = { buzz: true, ring: false };
  const fns = new Set<() => void>(), set = (p: Partial<Habits>) => { habits = { ...habits, ...p }; for (const fn of [...fns]) fn(); };
  return { get: () => habits, subscribe(fn) { fns.add(fn); return () => void fns.delete(fn); }, async start() {}, feel() {}, update: () => { updates++; }, setBuzz: (buzz) => set({ buzz }), async setRing(on) { if (on && !allowed) return false; set({ ring: on }); return true; } };
}
const settings = () => { click($('[aria-label="Réglages"]')); wait(600); };
const AWAY: OfflineReport = { awaySec: 90_000, countedSec: 28_800, cash: 500, pax: 10, flights: 1, capped: true, bought: 0, moves: 0, wings: 0, miles: 0, double: 0 };

test('hors de l’application, ni vibrations ni messages dans les réglages', () => {
  mount();
  settings();
  expect(text()).not.toContain('Vibrations');
  expect(text()).not.toContain('Me prévenir');
});

test('partie d’une version plus récente : dans l’application, c’est le magasin qui a la nouvelle version', () => {
  mount({ save: 'newer', pocket: pocket() });
  expect(text()).toContain('Mets-le à jour');
  expect(text()).not.toContain('Recharge');
  click(button('Mettre à jour')!);
  expect(updates).toBe(1);
});

test('dans l’application : deux interrupteurs, chacun pour soi', async () => {
  const p = pocket();
  mount({ pocket: p });
  settings();
  expect([named('Vibrations'), named('Me prévenir')].map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  click(named('Vibrations'));
  click(named('Me prévenir'));
  await settle();
  expect(p.get()).toEqual({ buzz: false, ring: true });
  expect([named('Vibrations'), named('Me prévenir')].map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'true']);
});

test('le téléphone refuse : l’interrupteur reste coupé et on dit pourquoi', async () => {
  mount({ pocket: pocket(false) });
  settings();
  click(named('Me prévenir'));
  await settle();
  expect(named('Me prévenir').getAttribute('aria-checked')).toBe('false');
  expect($('[role=alert]').textContent).toContain('Autorise les notifications');
});

test('au retour d’une absence trop longue, on propose d’être prévenu, et une seule fois', async () => {
  const p = pocket();
  mount({ pocket: p, offline: AWAY });
  wait(600);
  click(button('Préviens-moi la prochaine fois')!);
  await settle();
  expect(p.get().ring).toBe(true);
  expect(text()).toContain('C’est noté');
  mount({ pocket: p, offline: AWAY });
  wait(600);
  expect(text()).toContain('Te revoilà');
  expect(button('Préviens-moi')).toBeUndefined();
});

test('ni pour une courte absence, ni hors de l’application', () => {
  mount({ pocket: pocket(), offline: { ...AWAY, capped: false } });
  wait(600);
  expect(button('Préviens-moi')).toBeUndefined();
  mount({ offline: AWAY });
  wait(600);
  expect(button('Préviens-moi')).toBeUndefined();
});

/** Outils communs aux tests navigateur. Tout test échoue si une erreur apparaît dans la page. */
import { expect, test, type Page } from '@playwright/test';
import { encode, MAIN_KEY, VERSION } from '../src/app/save.ts';
import { ASKED_KEY } from '../src/cloud/sync.ts';
import { AIRPORTS } from '../src/content/airports.ts';
import { createState } from '../src/sim/index.ts';
import type { AirportId, GameState } from '../src/sim/types.ts';

export { expect, test };
export const problems = new WeakMap<Page, string[]>();
export function watch(page: Page): void {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
  page.on('pageerror', (e) => list.push(e.message));
}
export const buyButton = (page: Page, id: string) => page.locator(`[data-guide="buy-${id}"]`);
/** change l'aspect de la page comme le ferait un script : une balise `style` ajoutée serait refusée par les règles de sécurité du jeu */
export const restyle = (page: Page, css: string) =>
  page.evaluate((text) => { const sheet = new CSSStyleSheet(); sheet.replaceSync(text); document.adoptedStyleSheets.push(sheet); }, css);
export const row = (page: Page, id: string) => page.locator(`[data-row="${id}"]`);
export async function open(page: Page): Promise<void> {
  await page.goto('/');
  await expect(row(page, 'checkin')).toBeVisible();
}
/** Couleurs différentes dans la carte : 1 = écran vide. Sur un écran très rapide, la carte ne se redessine pas à chaque image : on en lit plusieurs. */
export const colors = async (page: Page) => { let most = 0; for (let i = 0; i < 6 && most < 2; i++) most = await glance(page); return most; };
export const glance = (page: Page) => page.evaluate(() => new Promise<number>((ok) => requestAnimationFrame(() => {
  const src = document.querySelector<HTMLCanvasElement>('#scene')!, c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data, seen = new Set<number>();
  for (let i = 0; i < d.length; i += 4) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
  ok(seen.size);
})));
/** à appeler une fois par fichier : aucune erreur ne doit apparaître pendant un test */
/** `except` : une erreur que le test provoque exprès */
export function noErrors(except?: RegExp): void {
  test.beforeEach(({ page }) => watch(page));
  test.afterEach(({ page }) => expect(problems.get(page)!.filter((text) => !except?.test(text))).toEqual([]));
}

/** répond comme un vieux moteur, qui ne sait pas aligner les fiches */
export const old = () => { const real = CSS.supports.bind(CSS); CSS.supports = ((a: string, b?: string) => !`${a} ${b}`.includes('subgrid') && (b === undefined ? real(a) : real(a, b))) as typeof CSS.supports; };

/** une sauvegarde écrite comme par le jeu */
export function game(airport: AirportId, level: number, more: Partial<GameState> = {}): string {
  const now = Date.now(), levels = Object.fromEntries(AIRPORTS[airport].elements.map((e) => [e.id, level]));
  return encode({ v: VERSION, savedAt: now, settings: { lang: 'fr', reducedMotion: false, eco: false, music: 0.5, sound: 0.7 }, state: { ...createState(now), airport, levels, pax: 9e6, flights: 9000, playedSec: 9000, lastSeen: now, tutorialStep: 99, ...more } });
}
/** place une sauvegarde avant l'ouverture */
export const saved = (page: Page, airport: AirportId, level: number, cash: number, earnedHere: number, more: Partial<GameState> = {}) =>
  stored(page, game(airport, level, { cash, earnedHere, earnedTotal: earnedHere, ...more }));
/** `asked` : le compte a déjà été proposé, sinon il le serait au premier déménagement */
export const stored = (page: Page, raw: string, asked = true) =>
  page.addInitScript(([key, value, seen]) => { if (seen) localStorage.setItem(seen, '1'); if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!); }, [MAIN_KEY, raw, asked ? ASKED_KEY : ''] as const);

/**
 * Deux touchers rapprochés au même endroit, comme un doigt pressé.
 * On vise une fois la fenêtre posée, et on n'attend pas la page entre les deux : sinon, sur une machine lente, le second arrive une demi-seconde après.
 */
export async function twice(page: Page, selector: string): Promise<void> {
  const target = page.locator(selector);
  await target.click({ trial: true });
  const { x, y, width, height } = (await target.boundingBox())!;
  const cdp = await page.context().newCDPSession(page), sent: Promise<unknown>[] = [];
  const send = (type: 'mouseMoved' | 'mousePressed' | 'mouseReleased') =>
    sent.push(cdp.send('Input.dispatchMouseEvent', { type, x: x + width / 2, y: y + height / 2, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }));
  for (const wait of [90, 0]) {
    send('mouseMoved');
    send('mousePressed');
    send('mouseReleased');
    await new Promise((ok) => setTimeout(ok, wait));
  }
  await Promise.all(sent);
  await cdp.detach();
}

/** textes dessinés hors de leur bouton, de leur fiche ou de leur pastille */
export const spilled = (page: Page) => page.evaluate(() => {
  const out: string[] = [], walk = document.createTreeWalker(document.querySelector('.ui')!, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement!, frame = el.closest('.buy, .purse, .goal-bar, .nav button, .info, .hint, .qty button, .act, .wait, .mini, .claim, .pay, .wings-side, .fly, .worth, .pages button, .prize span')?.getBoundingClientRect();
    if (!frame || !n.textContent!.trim() || el.closest('.sr, .cheer') || getComputedStyle(el).visibility === 'hidden') continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    const t = r.getBoundingClientRect();
    if (t.width && (t.left < frame.left - 1 || t.right > frame.right + 1)) out.push(`${n.textContent} (${Math.round(t.left)}-${Math.round(t.right)} dans ${Math.round(frame.left)}-${Math.round(frame.right)})`);
  }
  return out;
});

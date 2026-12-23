import { expect, test, type Page } from '@playwright/test';
import { V1, V2 } from '../src/app/fake.ts';
import { encode, MAIN_KEY, VERSION } from '../src/app/save.ts';
import { AIRPORTS } from '../src/content/airports.ts';
import { WING_UNIT } from '../src/content/envol.ts';
import { DECORS } from '../src/content/market.ts';
import { createState } from '../src/sim/index.ts';
import type { AirportId, GameState } from '../src/sim/types.ts';

/** ouvre le jeu et vérifie qu'aucune erreur n'apparaît pendant tout le test */
const problems = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => watch(page));
test.afterEach(({ page }) => expect(problems.get(page)).toEqual([]));
function watch(page: Page): void {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
  page.on('pageerror', (e) => list.push(e.message));
}
const buyButton = (page: Page, id: string) => page.locator(`[data-guide="buy-${id}"]`);
const row = (page: Page, id: string) => page.locator(`[data-row="${id}"]`);
async function open(page: Page): Promise<void> {
  await page.goto('/');
  await expect(row(page, 'checkin')).toBeVisible();
}
/** Couleurs différentes dans la carte : 1 = écran vide. Sur un écran très rapide, la carte ne se redessine pas à chaque image : on en lit plusieurs. */
const colors = async (page: Page) => { let most = 0; for (let i = 0; i < 6 && most < 2; i++) most = await glance(page); return most; };
const glance = (page: Page) => page.evaluate(() => new Promise<number>((ok) => requestAnimationFrame(() => {
  const src = document.querySelector<HTMLCanvasElement>('#scene')!, c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data, seen = new Set<number>();
  for (let i = 0; i < d.length; i += 4) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
  ok(seen.size);
})));

test('démarre vite, avec la carte et les menus', async ({ page }) => {
  const t0 = Date.now();
  await open(page);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  expect(Date.now() - t0).toBeLessThan(5000);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});

test('achète, puis retrouve sa partie après rechargement', async ({ page }) => {
  await open(page);
  const level = row(page, 'checkin');
  await expect(level).toContainText(/Niv\.\s1/);
  await buyButton(page, 'checkin').click();
  await expect(level).toContainText(/Niv\.\s2/);
  await page.reload();
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s2/);
});

test('une sauvegarde abîmée n’empêche pas de jouer', async ({ page }) => {
  await open(page);
  await buyButton(page, 'checkin').click();
  await page.goto('about:blank');
  await page.addInitScript(() => {
    if (sessionStorage.getItem('done')) return;
    sessionStorage.setItem('done', '1');
    const raw = localStorage.getItem('airport-tycoon:save');
    if (raw) localStorage.setItem('airport-tycoon:save', raw.slice(0, raw.length / 2));
  });
  await open(page);
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s\d/);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
});

test('affiche le bilan après une absence', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await page.clock.fastForward('02:00:00');
  await expect(page.getByRole('dialog')).toContainText('2 h');
});

test('un seul onglet joue : le dernier ouvert, et l’autre peut reprendre la main', async ({ page, context }) => {
  await open(page);
  await buyButton(page, 'checkin').click();
  const second = await context.newPage();
  watch(second);
  await second.goto('/');
  await expect(row(second, 'checkin')).toContainText(/Niv\.\s2/);
  await expect(second.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toContainText('ouvert ailleurs');
  await buyButton(second, 'gate').click();
  await page.getByRole('dialog').getByRole('button').first().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(row(page, 'gate')).toContainText(/Niv\.\s2/);
  await expect(second.getByRole('dialog')).toContainText('ouvert ailleurs');
  expect(problems.get(second)).toEqual([]);
});

/** partie de la carte que les menus ne couvrent pas */
const free = (page: Page) => page.evaluate(() => {
  const part = (name: string) => document.querySelector(`[data-part="${name}"]`)!.getBoundingClientRect(), hud = part('hud'), sheet = part('sheet'), nav = part('nav'), wide = nav.height > nav.width;
  return { x0: wide ? nav.right : 0, x1: wide ? sheet.left : innerWidth, y0: hud.bottom + 50, y1: wide ? innerHeight : sheet.top };
});

/** place une sauvegarde avant l'ouverture */
async function saved(page: Page, airport: AirportId, level: number, cash: number, earnedHere: number, more: Partial<GameState> = {}): Promise<void> {
  const now = Date.now(), levels = Object.fromEntries(AIRPORTS[airport].elements.map((e) => [e.id, level]));
  const raw = encode({ v: VERSION, savedAt: now, settings: { lang: 'fr', reducedMotion: false, eco: false, music: 0.5, sound: 0.7 }, state: { ...createState(now), airport, cash, levels, earnedHere, earnedTotal: earnedHere, pax: 9e6, flights: 9000, playedSec: 9000, lastSeen: now, tutorialStep: 99, ...more } });
  await stored(page, raw);
}
const stored = (page: Page, raw: string) =>
  page.addInitScript(([key, value]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!); }, [MAIN_KEY, raw]);

test('déménage vers l’aéroport régional et le garde après rechargement', async ({ page }) => {
  await saved(page, 'aerodrome', 26, 400_000, 260_000);
  await open(page);
  await page.locator('[data-guide="goal"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Déménager' }).click();
  await page.getByRole('button', { name: 'Au travail !' }).click();
  await expect(row(page, 'security')).toBeVisible();
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await page.reload();
  await expect(row(page, 'security')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('déménage du régional au national, avec son équipe', async ({ page }) => {
  await saved(page, 'regional', 60, 1e10, 9e14, { team: { services: 3, shops: 1, runway: 2 } });
  await open(page);
  await page.locator('[data-guide="goal"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Déménager' }).click();
  await page.getByRole('button', { name: 'Au travail !' }).click();
  await expect(row(page, 'parking')).toBeVisible();
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await page.locator('#tab-team').click();
  await expect(page.locator('.list')).toContainText(/Niv\.\s3/);
});

test('déménage du national à l’international, avec sa douane et ses gros-porteurs', async ({ page }) => {
  await saved(page, 'national', 100, 1e19, 1e19);
  await open(page);
  await page.locator('[data-guide="goal"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Déménager' }).click();
  await page.getByRole('button', { name: 'Au travail !' }).click();
  await expect(row(page, 'customs')).toBeVisible();
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await page.locator('#tab-planes').click();
  await expect(row(page, 'widebody')).toBeVisible();
});

/** deux touchers rapprochés au même endroit, comme un doigt pressé */
async function twice(page: Page, selector: string): Promise<void> {
  const { x, y, width, height } = (await page.locator(selector).boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForTimeout(90);
  await page.mouse.click(x + width / 2, y + height / 2);
}

test('l’Envol : jamais par un double toucher, et ses Ailes restent après rechargement', async ({ page }) => {
  await saved(page, 'international', 60, 1e24, 1e24, { earnedTotal: 400 * WING_UNIT, miles: 12 });
  await open(page);
  await page.locator('#tab-flight').click();
  await expect(page.locator('.wings-after')).toContainText(/20\sAiles/);
  await twice(page, '[data-guide="fly"]');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('On s’envole');
  await page.waitForTimeout(800);
  await dialog.locator('[data-fly="go"]').click();
  await expect(dialog).toContainText('C’est l’Envol');
  await page.waitForTimeout(800);
  await dialog.getByRole('button', { name: 'C’est reparti' }).click();
  await expect(row(page, 'parking')).toHaveCount(0);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  // les 12 Miles restent, plus ceux des missions que l'Envol a retirées
  const miles = await page.locator('.miles-pill b').textContent();
  expect(Number(miles)).toBeGreaterThanOrEqual(12);
  await page.reload();
  await expect(row(page, 'checkin')).toBeVisible();
  await expect(page.locator('.wings-pill b')).toHaveText('20');
  await expect(page.locator('.miles-pill b')).toHaveText(miles!);
});

test('objectifs : cadeau du jour et étoile se prennent une seule fois, même en touchant deux fois', async ({ page }) => {
  await saved(page, 'national', 20, 1e12, 1e12);
  await open(page);
  await twice(page, '.miles-pill');
  const dialog = page.getByRole('dialog'), balance = dialog.locator('.balance b');
  await expect(dialog).toContainText('Missions');
  await expect(dialog.locator('[data-card^="mission-"]')).toHaveCount(3);
  await twice(page, '[data-claim="daily"]');
  await expect(dialog.locator('[data-claim="daily"]')).toHaveCount(0);
  const first = Number(await balance.textContent());
  expect(first).toBeGreaterThan(0);
  await page.locator('#page-awards').click();
  await dialog.locator('[data-claim="earned"]').click();
  await expect.poll(async () => Number(await balance.textContent())).toBeGreaterThan(first);
  const total = await balance.textContent();
  await page.reload();
  await expect(page.locator('.miles-pill b')).toHaveText(total!);
  await page.locator('.miles-pill').click();
  await expect(dialog.locator('[data-claim="daily"]')).toHaveCount(0);
});

test('boutique : une livrée achetée se porte, change la carte et reste après rechargement', async ({ page }) => {
  await saved(page, 'international', 60, 1e24, 1e24, { miles: DECORS.coral.miles + 1 });
  await open(page);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await page.locator('.miles-pill').click();
  await page.locator('#page-market').click();
  const card = page.locator('[data-card="decor-coral"]');
  await card.scrollIntoViewIfNeeded();
  await twice(page, '[data-buy="coral"]');
  await expect(card).toContainText('Porté');
  await expect(page.locator('.balance b')).toHaveText('1');
  await page.reload();
  await page.locator('.miles-pill').click();
  await page.locator('#page-market').click();
  await expect(card).toContainText('Porté');
  await page.locator('[data-wear="original"]').click();
  await expect(page.locator('[data-card="decor-original"]')).toContainText('Porté');
});

test('boutique : garder Entrée enfoncée n’achète qu’une fois', async ({ page, isMobile }) => {
  test.skip(isMobile, 'il faut un clavier');
  await saved(page, 'international', 60, 1e24, 1e24, { miles: 200 });
  await open(page);
  await page.locator('.miles-pill').click();
  await page.locator('#page-market').click();
  await page.locator('[data-buy="double"]').focus();
  for (let i = 0; i < 6; i++) { await page.keyboard.down('Enter'); await page.waitForTimeout(220); }
  await page.keyboard.up('Enter');
  await expect(page.locator('.balance b')).toHaveText('180');
});

test('recrute un responsable', async ({ page }) => {
  await saved(page, 'regional', 20, 1e15, 1000);
  await open(page);
  await page.locator('#tab-team').click();
  await buyButton(page, 'services').click();
  await expect(page.locator('.list')).toContainText(/Niv\.\s1/);
});

/** « 46,1 M$ » → 46 100 000 */
const dollars = (text: string | null) => {
  const [, n, unit = ''] = text!.match(/([\d\s.,]+?)\s*(k|M|Md|T)?\$/)!;
  return Number(n!.replace(/\s/g, '').replace(',', '.')) * { '': 1, k: 1e3, M: 1e6, Md: 1e9, T: 1e12 }[unit]!;
};

test('petite action : un double toucher donne la récompense une fois, et ne traverse pas jusqu’à la carte', async ({ page }) => {
  await saved(page, 'national', 20, 0, 1000, { event: { kind: 'vip', left: 20 } });
  await open(page);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await page.locator('#tab-planes').click();
  const act = page.locator('.act[data-action="vip"]'), gift = dollars(await act.locator('b').textContent()), { x, y, width, height } = (await act.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForTimeout(120);
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(page.locator('.act.won')).toBeVisible();
  const cash = dollars(await page.locator('.purse b').first().textContent());
  expect(cash / gift).toBeGreaterThan(.99);
  expect(cash / gift).toBeLessThan(1.5);
  await expect(page.locator('#tab-planes')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.act')).toHaveCount(0, { timeout: 4000 });
});

test('petite action : se touche aussi sur la carte', async ({ page }) => {
  await saved(page, 'aerodrome', 26, 500, 1000, { event: { kind: 'rush', left: 20 } });
  await open(page);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  // le car s'arrête devant l'entrée : on cherche du doigt, sans toucher au bouton des menus
  await page.addStyleTag({ content: 'button.act { visibility: hidden; }' });
  const box = await free(page), won = page.locator('.act.won');
  await page.waitForTimeout(3000);
  for (let y = box.y1 - 24; y > box.y0; y -= 40) for (let x = box.x0 + 24; x < box.x1; x += 40) {
    await page.mouse.click(x, y);
    if (await won.count()) return;
  }
  await expect(won).toBeVisible();
});

test('une partie de la première version s’ouvre sans rien perdre', async ({ page }) => {
  await stored(page, V1);
  await open(page);
  await expect(page.getByRole('dialog')).toContainText('Te revoilà');
  await page.getByRole('dialog').getByRole('button').first().click();
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s32/);
  await expect(row(page, 'gate')).toContainText(/Niv\.\s51/);
});

test('une partie de la deuxième version s’ouvre sans rien perdre, avec ses succès déjà mérités', async ({ page }) => {
  await stored(page, V2);
  await open(page);
  await expect(page.getByRole('dialog')).toContainText('Te revoilà');
  await page.getByRole('dialog').getByRole('button').first().click();
  await expect(row(page, 'parking')).toContainText(/Niv\.\s17/);
  await page.locator('#tab-team').click();
  await expect(page.locator('.list')).toContainText(/Niv\.\s8/);
  await page.locator('.miles-pill').click();
  await page.locator('#page-awards').click();
  await expect(page.locator('[data-claim="airports"]')).toBeVisible();
});

/** textes dessinés hors de leur bouton, de leur fiche ou de leur pastille */
const spilled = (page: Page) => page.evaluate(() => {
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

test('tient à l’écran avec les plus grands nombres du jeu', async ({ page }) => {
  // objectif déjà rempli : sinon sa fenêtre s'ouvrirait en plein milieu
  await saved(page, 'international', 300, 9.87e35, 4e28, { team: { services: 40, shops: 40, runway: 40 }, earnedTotal: 9e33, wings: 45_678, miles: 98_765, boost: 28_000, daily: { day: 0, count: 6 } });
  await open(page);
  for (const tab of ['services', 'shops', 'planes', 'team']) {
    await page.locator(`#tab-${tab}`).click();
    for (const qty of await page.locator('.qty button').all()) {
      await qty.click();
      expect(await spilled(page), tab).toEqual([]);
    }
    expect(await spilled(page), tab).toEqual([]);
  }
  await page.locator('#tab-flight').click();
  expect(await spilled(page), 'flight').toEqual([]);
  await page.locator('.miles-pill').click();
  for (const name of ['missions', 'awards', 'market']) {
    await page.locator(`#page-${name}`).click();
    await expect(page.locator(`#page-${name}`)).toHaveAttribute('aria-selected', 'true');
    expect(await spilled(page), name).toEqual([]);
  }
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.locator('#tab-services').click();
  // le contrôle voit bien un débordement quand il y en a un
  await page.addStyleTag({ content: '.purse b, .info .name, .buy b { font-size: 60px !important; }' });
  expect((await spilled(page)).length).toBeGreaterThan(0);
  await page.addStyleTag({ content: '.purse b, .info .name, .buy b { font-size: inherit !important; }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('téléphone couché : les fenêtres de départ et de retour se lisent sans défiler', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await saved(page, 'national', 100, 1e19, 1e19, { team: { services: 9, shops: 9, runway: 9 }, wings: 50, lastSeen: Date.now() - 9 * 3_600_000 });
  await page.goto('/');
  const hidden = () => page.evaluate(() => { const b = document.querySelector('.card-body')!; return b.scrollHeight - b.clientHeight; }), dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Te revoilà');
  expect(await hidden(), 'retour').toBeLessThanOrEqual(1);
  await dialog.getByRole('button').first().click();
  await page.locator('[data-guide="goal"]').click();
  await expect(dialog).toContainText('En route pour');
  expect(await hidden(), 'déménagement').toBeLessThanOrEqual(1);
  await dialog.getByRole('button', { name: 'Déménager' }).click();
  await expect(dialog).toContainText('Bienvenue');
  expect(await hidden(), 'arrivée').toBeLessThanOrEqual(1);
});

test('toucher un élément de la carte montre sa fiche', async ({ page }) => {
  await saved(page, 'aerodrome', 26, 500, 1000);
  await open(page);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await page.getByRole('tab', { name: 'Avions' }).click();
  await expect(row(page, 'tourism')).toBeVisible();
  // on touche la carte point par point, comme un doigt, jusqu'à tomber sur un service
  const box = await free(page);
  for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) {
    if (await row(page, 'checkin').isVisible()) return;
    await page.mouse.click(box.x0 + (box.x1 - box.x0) * i / 6, box.y0 + (box.y1 - box.y0) * j / 6);
  }
  await expect(row(page, 'checkin')).toBeVisible();
});

test('reste jouable sans carte graphique', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind === 'webgl2' ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest); } as typeof real;
  });
  await open(page);
  await expect(page.locator('.no-scene')).toBeVisible();
  await buyButton(page, 'checkin').click();
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s2/);
});

test('une image qui n’arrive pas est redemandée', async ({ page }) => {
  let missed = 0;
  await page.route(/aerodrome-patches\.|atlas\./, (route) => (missed++ < 2 ? route.abort() : route.continue()));
  await open(page);
  await expect.poll(() => colors(page), { timeout: 8000 }).toBeGreaterThan(30);
  expect(missed).toBeGreaterThan(2);
  expect(problems.get(page)!.every((m) => m.includes('ERR_FAILED'))).toBe(true);
  problems.set(page, []);
});

test('la carte reste affichée pendant que la fenêtre change de taille', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'un téléphone ne redimensionne pas sa fenêtre');
  await open(page);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  // lu juste après le redimensionnement, dans la même image : c'est ce que l'écran montre
  const black = await page.evaluate(async () => {
    const src = document.querySelector<HTMLCanvasElement>('#scene')!, c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    let bad = 0;
    for (let i = 0; i < 12; i++) await new Promise<void>((ok) => {
      const seen = new ResizeObserver(() => {
        if (src.clientWidth !== 900 + i * 7) return;
        seen.disconnect();
        g.fillRect(0, 0, 16, 16);
        g.drawImage(src, 0, 0, 16, 16);
        const d = g.getImageData(0, 0, 16, 16).data;
        if (new Set(Array.from({ length: 256 }, (_, k) => d[k * 4])).size < 5) bad++;
        ok();
      });
      src.style.width = `${900 + i * 7}px`;
      requestAnimationFrame(() => seen.observe(src));
    });
    return bad;
  });
  expect(black).toBe(0);
});

test.describe('animations réduites par l’appareil', () => {
  test.use({ reducedMotion: 'reduce' });
  test('la carte est fixe, et le réglage du jeu permet de la ranimer', async ({ page }) => {
    await open(page);
    // une vraie capture : la carte immobile n'est plus redessinée, on ne peut pas la relire autrement
    await page.getByText('Passer', { exact: true }).click();
    const { x0, x1, y0, y1 } = await free(page), clip = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
    const look = async () => (await page.screenshot({ clip })).toString('base64');
    const moves = async () => {
      const frames = new Set<string>();
      for (let i = 0; i < 6; i++) { frames.add(await look()); await page.waitForTimeout(250); }
      return frames.size;
    };
    await expect.poll(async () => (await look()).length).toBeGreaterThan(8000); // une zone unie en ferait bien moins
    await page.waitForTimeout(500);
    expect(await moves()).toBe(1);
    await page.locator('.gear').click();
    await page.getByRole('switch').first().click();
    await page.keyboard.press('Escape');
    expect(await moves()).toBeGreaterThan(3);
  });
});

test('la carte revient après une perte de la carte graphique', async ({ page }) => {
  await open(page);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await page.evaluate(() => {
    const lose = document.querySelector<HTMLCanvasElement>('#scene')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    setTimeout(() => lose.restoreContext(), 300);
  });
  await page.waitForTimeout(500);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
});

import type { Page } from '@playwright/test';
import { V3 } from '../src/app/fake.ts';
import { AIRPORTS } from '../src/content/airports.ts';
import { AUTO_SEC, PERKS } from '../src/content/envol.ts';
import type { AutoId, GameState } from '../src/sim/types.ts';
import { buyButton, colors, expect, noErrors, open, row, saved, stored, test } from './kit.ts';

noErrors();

/** assez d'Ailes pour toutes les tâches du pilote */
const WINGS = Math.max(...PERKS.filter((p) => p.kind === 'auto').map((p) => p.wings));
const auto = (...ids: AutoId[]): GameState['auto'] => ({ build: false, grow: false, chores: false, move: false, fly: false, ...Object.fromEntries(ids.map((id) => [id, true])) });
const levelOf = async (page: Page, id: string) => Number((await row(page, id).textContent())!.match(/Niv\.\s(\d+)/)?.[1]);

test('pilote : s’allume depuis l’onglet Envol, achète tout seul, et reste allumé après rechargement', async ({ page }) => {
  await saved(page, 'regional', 5, 1e9, 1e5, { wings: WINGS });
  await open(page);
  const before = await levelOf(page, 'checkin');
  await page.locator('#tab-flight').click();
  await page.locator('[data-guide="auto"]').click();
  const build = page.getByRole('dialog').locator('[data-auto="build"] [role="switch"]');
  await expect(build).toHaveAttribute('aria-checked', 'false');
  await build.click();
  await expect(build).toHaveAttribute('aria-checked', 'true');
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect(page.locator('.auto-mark')).toBeVisible();
  await page.locator('#tab-services').click();
  await expect.poll(() => levelOf(page, 'checkin'), { timeout: 40_000 }).toBeGreaterThan(before);
  await page.reload();
  await expect(page.locator('.auto-mark')).toBeVisible();
});

test('pilote : déménage tout seul, la carte et les menus suivent, sans fenêtre à fermer', async ({ page }) => {
  // Le pilote agit à heures fixes. On ouvre juste après un battement : s'il déménageait pendant l'ouverture, il n'y aurait pas d'annonce.
  const beat = AUTO_SEC * 1000, time = Math.ceil(Date.now() / beat) * beat + 50;
  await page.clock.install({ time });
  await saved(page, 'aerodrome', 26, 400_000, 260_000, { wings: WINGS, auto: auto('move'), lastSeen: time });
  await open(page);
  // l'annonce ne reste que quelques secondes : on la guette pendant que les fiches changent
  await Promise.all([
    expect(page.locator('.auto-mark')).toContainText('Aéroport régional', { timeout: 40_000 }),
    expect(row(page, 'security')).toBeVisible({ timeout: 40_000 }),
  ]);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
  await buyButton(page, 'checkin').click();
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s\d/);
});

test('pilote : rouvert juste après avoir déménagé tout seul, le jeu le dit quand même', async ({ page }) => {
  const beat = AUTO_SEC * 1000, time = Math.ceil(Date.now() / beat) * beat + 50;
  await page.clock.install({ time });
  await saved(page, 'aerodrome', 26, 400_000, 260_000, { wings: WINGS, auto: auto('move'), lastSeen: time - beat });
  await open(page);
  await expect(page.locator('.auto-mark')).toContainText('Aéroport régional');
  await expect(row(page, 'security')).toBeVisible();
});

test('pilote : au retour, le bilan dit ce qu’il a fait', async ({ page }) => {
  await page.clock.install();
  await saved(page, 'regional', 20, 1e8, 1e9, { wings: WINGS, auto: auto('build', 'grow', 'chores', 'move') });
  await open(page);
  await page.clock.fastForward('03:00:00');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('3 h');
  await expect(dialog).toContainText('pilote');
  await dialog.getByRole('button').first().click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => colors(page)).toBeGreaterThan(30);
});

for (const [from, news, plane] of [['international', 'train', 'superjumbo'], ['hub', 'robots', 'supersonic']] as const) {
  test(`déménage vers le dernier cri : ${AIRPORTS[from].next}`, async ({ page }) => {
    const { goal, goalServiceLevel } = AIRPORTS[from];
    await saved(page, from, goalServiceLevel, 1e6, goal * 1.1);
    await open(page);
    await page.locator('[data-guide="goal"]').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Déménager' }).click();
    await page.getByRole('button', { name: 'Au travail !' }).click();
    await expect(row(page, news)).toBeVisible();
    await expect.poll(() => colors(page)).toBeGreaterThan(30);
    await page.locator('#tab-planes').click();
    await expect(row(page, plane)).toBeVisible();
    // chaque fiche a son image
    expect(await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src))).toEqual([]);
  });
}

test('la vraie fin : une seule fois, en jouant, et jamais en rouvrant la partie', async ({ page }) => {
  const { goal, goalServiceLevel } = AIRPORTS.megahub;
  // il ne manque qu'un niveau, au premier service
  const levels = Object.fromEntries(AIRPORTS.megahub.elements.map((e, i) => [e.id, goalServiceLevel - (i ? 0 : 1)]));
  await saved(page, 'megahub', goalServiceLevel, 1e70, goal * 1.1, { tutorialStep: 7, levels });
  await open(page);
  const dialog = page.getByRole('dialog');
  await page.waitForTimeout(1200);
  await expect(dialog).toHaveCount(0);
  await buyButton(page, 'parking').click();
  await expect(dialog).toContainText('Tu as tout construit', { timeout: 40_000 });
  await page.waitForTimeout(900);
  await dialog.getByRole('button', { name: 'Continuer' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(row(page, 'robots')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(dialog).toHaveCount(0);
});

test('son : aucun avant le premier geste, puis il joue, se tait page cachée, et ses réglages restent', async ({ page }) => {
  await page.addInitScript(() => {
    const made: AudioContext[] = [], Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(o?: AudioContextOptions) { super(o); made.push(this); } };
    Object.assign(window, { made });
  });
  const states = () => page.evaluate(() => (window as unknown as { made: AudioContext[] }).made.map((c) => c.state));
  await open(page);
  await page.waitForTimeout(500);
  expect(await states()).toEqual([]);
  await buyButton(page, 'checkin').click();
  await expect.poll(states).toEqual(['running']);
  const hide = (hidden: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { value: h, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await hide(true);
  await expect.poll(states).toEqual(['suspended']);
  await hide(false);
  await expect.poll(states).toEqual(['running']);
  await page.getByRole('button', { name: 'Réglages' }).click();
  const music = page.getByRole('slider', { name: 'Musique' }), sound = page.getByRole('slider', { name: 'Effets' });
  await music.fill('0');
  await sound.fill('3');
  await page.waitForTimeout(300);
  await page.reload();
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(music).toHaveValue('0');
  await expect(sound).toHaveValue('3');
});

test('une partie de la troisième version s’ouvre sans rien perdre, pilote éteint', async ({ page }) => {
  await stored(page, V3);
  await open(page);
  await expect(page.getByRole('dialog')).toContainText('Te revoilà');
  await expect(page.getByRole('dialog')).not.toContainText('pilote');
  await page.getByRole('dialog').getByRole('button').first().click();
  await expect(page.locator('.wings-pill b')).toHaveText('26');
  await expect(page.locator('.miles-pill b')).toHaveText('359');
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s100/);
  await expect(page.locator('.auto-mark')).toHaveCount(0);
});

test('pilote : quand il économise, le bandeau dit pour quoi, tient dans sa place, et l’achat arrive à l’heure dite', async ({ page }) => {
  // seize secondes à économiser, puis jusqu'à cinq avant le prochain geste du pilote
  test.setTimeout(60_000);
  // la partie d'un testeur, à une quinzaine de secondes de pouvoir monter Bagages et Embarquement à 100 ensemble
  await saved(page, 'national', 1, 15.52e15 - 16 * 27.8e12, 2.6e16, {
    wings: 15, boost: 25_440, auto: auto('build'), team: { services: 17, shops: 15, runway: 17 }, nextEvent: 1e4,
    levels: { parking: 112, checkin: 110, baggage: 87, security: 100, gate: 90, carousel: 108, tourism: 66, turboprop: 70, jet: 50, vending: 41, coffee: 11, press: 13, cafe: 0, souvenirs: 0 },
  });
  await open(page);
  const hint = page.locator('.hint');
  await expect(hint).toContainText('Bagages et Embarquement');
  await expect(hint).toContainText(/encore \d+\ss/);
  expect(await hint.evaluate((el) => ({ high: el.getBoundingClientRect().height, cut: [...el.querySelectorAll('b, small')].filter((x) => x.scrollWidth > x.clientWidth).length }))).toEqual({ high: 44, cut: 0 });
  expect(await levelOf(page, 'baggage')).toBe(87);
  await expect.poll(() => levelOf(page, 'baggage'), { timeout: 30_000 }).toBe(100);
  expect(await levelOf(page, 'gate')).toBe(100);
});

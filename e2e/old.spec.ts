/** Un appareil pas à jour : une page dit quoi faire, au lieu d'un jeu tout cassé. */
import { UPDATE } from '../src/content/site.ts';
import { expect, noErrors, old, open, test } from './kit.ts';

noErrors();

test('appareil pas à jour : la page qui explique, dans sa langue, et le jeu ne démarre pas', async ({ page }) => {
  await page.addInitScript(old);
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`/${UPDATE.fr}`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Une mise à jour, et c’est parti');
  await expect(page.locator('a.go')).toHaveCount(2);
  for (const link of await page.locator('a.go').all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => [localStorage.length, document.documentElement.scrollWidth <= innerWidth])).toEqual([0, true]);
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/pas-a-jour-${page.viewportSize()!.width}.png`, fullPage: true });
});

test.describe('en anglais', () => {
  test.use({ locale: 'en-GB' });
  test('la même page, en anglais', async ({ page }) => {
    await page.addInitScript(old);
    await page.goto('/');
    await expect(page).toHaveURL(new RegExp(`/${UPDATE.en}`));
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test('appareil à jour : le jeu s’ouvre, sans détour', async ({ page }) => {
  await open(page);
  await expect(page).toHaveURL(/\/$/);
});

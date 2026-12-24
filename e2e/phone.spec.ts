/** Ce que le jeu change quand il se sait dans l'application pour téléphone. Le téléphone lui-même est imité : le vrai est essayé par phone/check.ts. */
import type { Page } from '@playwright/test';
import { buyButton, expect, noErrors, open, row, test } from './kit.ts';

noErrors();
const back = (page: Page) => page.evaluate(() => (globalThis as unknown as { Capacitor: { Plugins: { App: { notifyListeners(event: string, data: object): Promise<void> } } } }).Capacitor.Plugins.App.notifyListeners('backButton', {}));

test('dans l’application : la partie est confiée au téléphone, et le bouton retour ferme les fenêtres une à une', async ({ page }) => {
  // Android pose cet objet avant l'ouverture de la page
  await page.addInitScript(() => { (globalThis as { Capacitor?: object }).Capacitor = {}; });
  await open(page);
  await buyButton(page, 'checkin').click();
  await expect(row(page, 'checkin')).toContainText('Niv. 2');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('dialog').locator('.account').click();
  await expect(page.getByRole('dialog')).toContainText('Protéger ma progression');
  await back(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // l'imitation range la partie au même endroit que la page, mais sous le nom que lui donne le téléphone
  await page.reload();
  await expect(row(page, 'checkin')).toContainText('Niv. 2');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith('airport-tycoon:save')))).toEqual(['CapacitorStorage.airport-tycoon:save']);
});

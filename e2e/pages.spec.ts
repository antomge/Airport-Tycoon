/** Les pages à lire, sous les règles de sécurité du jeu en ligne. */
import { CONTACT, PRIVACY, REMOVAL, TERMS } from '../src/content/site.ts';
import { expect, noErrors, open, test } from './kit.ts';

noErrors();

test('confidentialité, suppression du compte et conditions : lisibles, dans les deux langues, reliées entre elles', async ({ page }) => {
  const visit = async (name: string) => {
    await expect(page).toHaveURL(new RegExp(`/${name}`));
    // la feuille de style est bien arrivée, et rien ne dépasse
    expect(await page.evaluate(() => [getComputedStyle(document.body).marginTop, document.documentElement.scrollWidth <= innerWidth])).toEqual(['0px', true]);
    if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/page-${name}-${page.viewportSize()!.width}.png`, fullPage: true });
  };
  await page.goto(`/${PRIVACY.fr}.html`);
  await visit(PRIVACY.fr);
  await page.locator('footer a').first().click();
  await visit(REMOVAL.fr);
  await page.locator('nav a').click();
  await visit(REMOVAL.en);
  await page.locator('footer a').click();
  await visit(PRIVACY.en);
  await page.locator('nav a').click();
  await visit(PRIVACY.fr);
  await page.locator('footer a').nth(1).click();
  await visit(TERMS.fr);
  await page.locator('nav a').click();
  await visit(TERMS.en);
});

test('les réglages mènent à la confidentialité et aux conditions, dans la langue du jeu', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Réglages' }).click();
  // trop haut pour un petit écran, le contenu défile : il ne se tasse pas
  expect(await page.locator('.card-body > :is(.auto-card, .switch)').evaluateAll((all) => [all.length > 3, all.filter((e) => e.scrollHeight > e.clientHeight + 1).map((e) => e.className)])).toEqual([true, []]);
  const link = page.getByRole('link', { name: 'Confidentialité' });
  await expect(link).toHaveAttribute('href', new RegExp(`^https://.*/${PRIVACY.fr}$`));
  await expect(page.getByRole('link', { name: 'Conditions' })).toHaveAttribute('href', new RegExp(`/${TERMS.fr}$`));
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', new RegExp(`/${TERMS.en}$`));
  await expect(page.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', new RegExp(`/${PRIVACY.en}$`));
  if (process.env.VUES) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.VUES}/reglages-lien-${page.viewportSize()!.width}.png` }); }
});

test('« Donner mon avis » : un e-mail prêt, l’adresse au cas où, et le jeu reste là', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Réglages' }).click();
  const link = page.getByRole('link', { name: 'Donner mon avis' });
  const mail = new URL((await link.getAttribute('href'))!);
  expect([mail.protocol, mail.pathname]).toEqual(['mailto:', CONTACT]);
  expect(mail.searchParams.get('body')).toMatch(/Pocket Tarmac \d+\.\d+\.\d+ · (Android|PC) · \w+ \d+$/);
  // la messagerie de la machine ne doit pas s'ouvrir pendant un essai
  await page.evaluate(() => addEventListener('click', (e) => { if ((e.target as Element).closest('[href^=mailto]')) e.preventDefault(); }));
  await link.click();
  await expect(page.getByText(CONTACT)).toBeInViewport();
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/avis-${page.viewportSize()!.width}.png` });
});

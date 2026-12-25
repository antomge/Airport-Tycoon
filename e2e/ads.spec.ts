/** Les pubs du jeu en ligne, dans la page et sous les règles de sécurité qui en montrent. Le programme de Google est remplacé par un faux. */
import type { Page } from '@playwright/test';
import { finishPage } from '../pubs-page.ts';
import { UPDATE } from '../src/content/site.ts';
import { expect, game, noErrors, old, open, spilled, stored, test } from './kit.ts';

noErrors(/ERR_FAILED|pagead2/);
const GOOGLE = 'https://pagead2.googlesyndication.com/**';
/** répond comme le vrai : https://developers.google.com/ad-placement/apis/adbreak */
const FAKE = `{ const run = (o) => { if (o.onReady) return o.onReady();
  o.beforeReward(() => { const ad = document.createElement('button'); ad.id = 'pub'; ad.textContent = 'Fausse pub'; ad.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#222;color:#fff';
    ad.onclick = () => { ad.remove(); o.adViewed(); o.adBreakDone({ breakStatus: 'viewed' }); }; document.body.append(ad); }); };
  const queue = window.adsbygoogle; window.adsbygoogle = { push: run }; queue.forEach(run); }`;

/** la page telle qu'une adresse d'essai la sert ; rend les appels faits à Google */
async function trial(page: Page, answer: 'pub' | 'bloqué'): Promise<string[]> {
  const calls: string[] = [];
  await page.route((url) => url.pathname === '/', async (route) => {
    const served = await route.fetch(), { html, policy } = finishPage(await served.text(), served.headers()['content-security-policy']!, 'essai');
    await route.fulfill({ response: served, body: html, headers: { 'content-type': 'text/html', 'content-security-policy': policy } });
  });
  await page.route(GOOGLE, (route) => { calls.push(route.request().url()); return answer === 'pub' ? route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: FAKE }) : route.abort(); });
  return calls;
}
const look = async (page: Page, name: string) => { if (process.env.VUES) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.VUES}/${name}-${page.viewportSize()!.width}.png` }); } };
const away = () => game('national', 12, { lastSeen: Date.now() - 9 * 3_600_000 });

test('au retour d’une absence, une pub double les gains ; Google n’est pas appelé avant', async ({ page }) => {
  await stored(page, away());
  const calls = await trial(page, 'pub');
  await open(page);
  const dialog = page.getByRole('dialog'), ad = page.locator('[data-ad=double]');
  await expect(ad).toContainText('Doubler');
  expect(calls).toEqual([]);
  expect(await spilled(page)).toEqual([]);
  await look(page, 'pub-retour');
  await ad.click();
  await page.locator('#pub').click();
  await expect(dialog).toContainText('doublé !');
  await expect(ad).toHaveCount(0);
  expect(calls).toHaveLength(1);
  await look(page, 'pub-double');
  await dialog.getByRole('button', { name: 'Au travail' }).click();
  await expect(dialog).toHaveCount(0);
});

test('appareil pas à jour : la page avec pubs mène aussi à l’explication', async ({ page }) => {
  await page.addInitScript(old);
  const calls = await trial(page, 'pub');
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`/${UPDATE.fr}`));
  expect(calls).toEqual([]);
});

test('dans la Boutique, une pub donne les revenus ×2', async ({ page }) => {
  await stored(page, game('national', 12, { miles: 34 }));
  await trial(page, 'pub');
  await open(page);
  await page.locator('.miles-pill').click();
  await page.locator('#page-market').click();
  await expect(page.getByRole('dialog')).toContainText('Encore 4 pubs possibles');
  await look(page, 'pub-boutique');
  expect(await spilled(page)).toEqual([]);
  await page.locator('[data-ad=boost]').click();
  await page.locator('#pub').click();
  await expect(page.getByRole('dialog')).toContainText('Encore 3 pubs possibles');
  await expect(page.getByRole('dialog')).toContainText('En réserve');
});

test('un navigateur qui bloque les pubs : on le dit, et le jeu continue', async ({ page }) => {
  await stored(page, away());
  await trial(page, 'bloqué');
  await open(page);
  await page.locator('[data-ad=double]').click();
  await expect(page.getByRole('dialog')).toContainText('Pas de pub disponible');
  await look(page, 'pub-bloquee');
  await page.getByRole('button', { name: 'Au travail' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('le jeu en ligne sans pubs : aucun bouton', async ({ page }) => {
  await stored(page, away());
  await open(page);
  await expect(page.getByRole('dialog')).toContainText('Te revoilà');
  await expect(page.locator('[data-ad]')).toHaveCount(0);
});

test('adresse d’essai : pas de compte, Google ramènerait le joueur au vrai jeu', async ({ page }) => {
  await stored(page, game('national', 12));
  await trial(page, 'pub');
  await open(page);
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.getByRole('dialog')).toContainText('Mes choix pour les pubs');
  await expect(page.locator('.account')).toHaveCount(0);
});

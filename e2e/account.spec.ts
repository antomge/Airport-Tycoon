/** Le compte, dans un vrai navigateur, avec un faux Google et un faux Supabase à la place du réseau. */
import type { BrowserContext, Page } from '@playwright/test';
import { PROJECT } from '../src/cloud/project.ts';
import { fakeAccounts } from '../src/cloud/fake.ts';
import { fakeSupabase } from '../src/cloud/fake-supabase.ts';
import { buyButton, expect, noErrors, open, row, saved, test } from './kit.ts';

// une coupure voulue s'écrit dans la console du navigateur : ce n'est pas un défaut du jeu
noErrors(/ERR_INTERNET_DISCONNECTED|example\.org/);

function online() {
  const accounts = fakeAccounts(), me = accounts.join('ana.martin@example.com'), base = fakeSupabase(accounts, { key: PROJECT.key });
  base.google.who = me;
  const net = { down: false };
  return {
    accounts, me, base, net,
    /** tout ce qui part vers Supabase s'arrête ici */
    async plug(context: BrowserContext) {
      await context.route(`${PROJECT.url}/**`, async (route) => {
        if (net.down) return route.abort('internetdisconnected');
        const q = route.request(), a = await base.handle(q.method(), q.url(), await q.allHeaders(), q.postData());
        if (a.to) return route.fulfill({ status: 200, contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(a.to)})</script>` });
        return route.fulfill({ status: a.status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: a.body === undefined ? '' : JSON.stringify(a.body) });
      });
    },
  };
}
const dialog = (page: Page) => page.getByRole('dialog');
async function account(page: Page) {
  await page.getByRole('button', { name: 'Réglages' }).click();
  await dialog(page).locator('.account').click();
}
async function signIn(page: Page) {
  await account(page);
  await dialog(page).locator('.google').click();
  await expect(dialog(page)).toContainText('Partie protégée');
}
const shot = async (page: Page, name: string) => { if (process.env.VUES) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.VUES}/${name}-${page.viewportSize()!.width}.png` }); } };

test('compte : protéger sa partie, la retrouver sur un autre appareil, puis choisir', async ({ page, browser }, info) => {
  // sept ouvertures du jeu, sur deux appareils
  test.setTimeout(process.env.CI ? 120_000 : 40_000);
  const world = online();
  await world.plug(page.context());
  await saved(page, 'regional', 12, 1e12, 1e12, { wings: 34, playedSec: 43_000 });
  await open(page);
  // sans compte, rien ne part nulle part
  expect(world.base.log).toEqual([]);
  await account(page);
  await shot(page, '1-proteger');
  await dialog(page).locator('.google').click();
  await expect(dialog(page)).toContainText('Partie protégée');
  await expect(dialog(page)).toContainText('an•••@example.com');
  expect(new URL(page.url()).search).toBe('');
  await shot(page, '2-protegee');
  await page.reload();
  await expect(row(page, 'checkin')).toBeVisible();

  const { defaultBrowserType: _, ...use } = info.project.use as Record<string, unknown> & { defaultBrowserType?: string };
  const other = await browser.newContext({ ...use, baseURL: info.project.use.baseURL });
  await world.plug(other);
  const second = await other.newPage();
  await second.goto('/');
  await expect(second.getByRole('button', { name: 'Réglages' })).toBeVisible();
  await account(second);
  await dialog(second).locator('.google').click();
  await expect(dialog(second)).toContainText('Ta partie est là !');
  await shot(second, '3-retrouvee');
  await dialog(second).getByRole('button', { name: 'C’est parti' }).click();
  await expect(dialog(second)).toContainText('Partie protégée');
  await second.keyboard.press('Escape');
  await expect(row(second, 'checkin')).toContainText(/Niv\.\s12/);

  // joué des deux côtés
  for (const p of [page, second]) await buyButton(p, 'checkin').click();
  await second.reload();
  await expect.poll(() => world.accounts.all.get(world.me.id)!.remote!.rev).toBeGreaterThan(2);
  await page.reload();
  await expect(dialog(page)).toContainText('Quelle partie garder ?');
  await shot(page, '4-choisir');
  // une fenêtre qui s'ouvre toute seule ignore d'abord les touchers : ils visaient ce qu'il y avait dessous
  await page.waitForTimeout(500);
  world.net.down = true;
  await dialog(page).locator('[data-side="there"] button').click();
  await expect(dialog(page)).toContainText('Pas de réseau');
  world.net.down = false;
  await dialog(page).locator('[data-side="there"] button').click();
  await expect(dialog(page)).toHaveCount(0);
  await account(page);
  await dialog(page).getByRole('button', { name: 'Parties mises de côté' }).click();
  await expect(dialog(page).locator('[data-kept]')).toHaveCount(1);
  await shot(page, '5-ecartees');
  await other.close();
});

test('compte : une autre personne se connecte sur le même appareil, sa partie ne se mélange pas à la première', async ({ page }) => {
  const world = online(), bob = world.accounts.join('bob@example.com');
  await world.plug(page.context());
  await saved(page, 'regional', 12, 1e12, 1e12, { wings: 34 });
  await open(page);
  await signIn(page);
  await dialog(page).getByRole('button', { name: 'Se déconnecter' }).click();
  world.base.google.who = bob;
  await dialog(page).locator('.google').click();
  await expect(dialog(page)).toContainText('vient d’un autre compte');
  await shot(page, '8-autre-compte');
  expect(world.accounts.all.get(bob.id)!.remote).toBeNull();
  await page.waitForTimeout(500);
  await dialog(page).locator('[data-side="there"] button').click();
  await expect.poll(() => world.accounts.all.get(bob.id)!.remote?.rev).toBe(1);
  await expect(page.locator('.purse').first()).not.toContainText('T$');
  expect(world.accounts.all.get(world.me.id)!.remote!.save).toContain('"wings":34');
  expect(world.accounts.all.get(bob.id)!.remote!.save).toContain('"wings":0');
});

test('le navigateur applique au jeu les règles de sécurité de la mise en ligne', async ({ page }) => {
  const rules = (await page.goto('/'))!.headers();
  expect(rules['content-security-policy']).toContain("default-src 'none'");
  expect(rules['content-security-policy']).toContain("frame-ancestors 'none'");
  // une adresse étrangère est refusée par le navigateur lui-même
  expect(await page.evaluate(() => new Promise((done) => { addEventListener('securitypolicyviolation', (e) => done(e.effectiveDirective)); fetch('https://example.org/').catch(() => {}); }))).toBe('connect-src');
});

test('compte : refuser sur la page de Google ramène au jeu, avec une phrase', async ({ page }) => {
  const world = online();
  world.base.google.who = null;
  await world.plug(page.context());
  await saved(page, 'regional', 12, 1e12, 1e12);
  await open(page);
  await account(page);
  await dialog(page).locator('.google').click();
  await expect(dialog(page)).toContainText('La connexion n’a pas abouti');
  await shot(page, '6-refus');
  await page.keyboard.press('Escape');
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s12/);
});

test('compte : réseau coupé, le jeu s’ouvre et se joue ; supprimer son compte efface tout en ligne', async ({ page }) => {
  const world = online();
  await world.plug(page.context());
  await saved(page, 'regional', 12, 1e12, 1e12);
  await open(page);
  await signIn(page);
  world.net.down = true;
  await page.reload();
  await expect(row(page, 'checkin')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await buyButton(page, 'checkin').click();
  await account(page);
  await expect(dialog(page)).toContainText('En attente du réseau');
  await shot(page, '7-attente');
  world.net.down = false;
  await dialog(page).getByRole('button', { name: 'Supprimer mon compte' }).click();
  await dialog(page).getByRole('button', { name: 'Continuer' }).click();
  await dialog(page).getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(dialog(page)).toContainText('Protéger ma progression');
  expect(world.accounts.all.size).toBe(0);
  await page.keyboard.press('Escape');
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s13/);
});

test('compte : un retour de connexion venu d’une autre adresse ne déconnecte pas, et ne touche pas à la partie', async ({ page }) => {
  const world = online();
  await world.plug(page.context());
  await saved(page, 'regional', 12, 1e12, 1e12, { wings: 34, playedSec: 43_000 });
  await open(page);
  await signIn(page);
  await page.goto('/?code=demande-ailleurs');
  await expect(row(page, 'checkin')).toContainText(/Niv\.\s12/);
  await account(page);
  await expect(dialog(page)).toContainText('Partie protégée');
  await expect(dialog(page)).toContainText('an•••@example.com');
});

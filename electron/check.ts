import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron, chromium, type BrowserContext, type ElectronApplication, type Page } from '@playwright/test';
import { buyButton, colors, row } from '../e2e/kit.ts';
import { fakeAccounts } from '../src/cloud/fake.ts';
import { fakeSupabase } from '../src/cloud/fake-supabase.ts';
import { PROJECT } from '../src/cloud/project.ts';
import { CONTACT } from '../src/content/site.ts';
import type { Desktop } from '../src/platform/desktop.ts';

/** Joue à la version Windows fabriquée par `npm run windows`, dans un dossier de parties à part : `npm run windows:check`. */
const exe = path.resolve(import.meta.dirname, '../sortie/Pocket Tarmac-win32-x64/Pocket Tarmac.exe'), data = mkdtempSync(path.join(tmpdir(), 'pocket-tarmac-essai-')), shots = process.env.VUES;
const problems: string[] = [], must = (ok: boolean, what: string) => { console.log(`${ok ? 'ok ' : 'NON'} ${what}`); if (!ok) problems.push(what); };
// un faux Google et un faux Supabase : rien ne part vers les vrais
const accounts = fakeAccounts(), me = accounts.join('ana.martin@example.com'), base = fakeSupabase(accounts, { key: PROJECT.key });
const plug = (context: BrowserContext) => context.route(`${PROJECT.url}/**`, async (route) => {
  const q = route.request(), a = await base.handle(q.method(), q.url(), await q.allHeaders(), q.postData());
  if (a.to) return route.fulfill({ status: 200, contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(a.to)})</script>` });
  return route.fulfill({ status: a.status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: a.body === undefined ? '' : JSON.stringify(a.body) });
});
let running: ElectronApplication | undefined;
const start = async (): Promise<[ElectronApplication, Page]> => {
  const app = await _electron.launch({ executablePath: exe, args: [`--user-data-dir=${data}`] }), page = await app.firstWindow();
  running = app;
  await plug(app.context());
  // l'adresse à ouvrir est notée au lieu de partir dans le navigateur de la machine
  await app.evaluate(({ shell }) => { shell.openExternal = async (url) => { (globalThis as unknown as { opened?: string }).opened = url; }; });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await page.getByRole('button', { name: 'Réglages' }).or(page.getByRole('button', { name: 'Settings' })).waitFor({ timeout: 20_000 });
  return [app, page];
};
const opened = (app: ElectronApplication) => app.evaluate(async () => { const g = globalThis as unknown as { opened?: string }; for (let i = 0; i < 100 && !g.opened; i++) await new Promise((ok) => setTimeout(ok, 50)); const url = g.opened; delete g.opened; return url ?? ''; });
const shot = async (page: Page, name: string) => { if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: path.join(shots, `${name}.png`) }); } };
const dialog = (page: Page) => page.getByRole('dialog');
const level = async (page: Page) => Number((await row(page, 'checkin').innerText()).match(/(?:Niv\.|Lv\.?)\s*(\d+)/)?.[1]);

try {
  let from = performance.now(), [app, page] = await start();
  must(true, `s’ouvre en ${((performance.now() - from) / 1000).toFixed(1)} s`);
  must(await page.title() === 'Pocket Tarmac', 'porte son nom');
  must(await app.evaluate(({ app }) => app.getPath('userData')) === data, 'range la partie dans le dossier demandé');
  await page.waitForTimeout(1500);
  must(await colors(page) > 20, 'affiche la carte');
  await shot(page, 'pc-debut');
  const before = await level(page);
  await buyButton(page, 'checkin').click();
  await page.waitForTimeout(400);
  must(await level(page) === before + 1, `vend une amélioration (niveau ${before} → ${await level(page)})`);
  const full = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isFullScreen());
  // par la fenêtre, comme une vraie touche : celles de Playwright n'arrivent qu'à la page
  const f11 = async () => { await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'F11' })); await page.waitForTimeout(1200); };
  await f11();
  const on = await full();
  await f11();
  must(on && !await full(), 'F11 met en plein écran, puis en sort');

  // la page du jeu ne peut ni parler à un autre site, ni faire ouvrir n'importe quelle adresse
  must(await page.evaluate(() => fetch('https://example.org').then(() => false, () => true)), 'ne parle à aucun autre site');
  const refused = await page.evaluate(async (project) => {
    const { desktop } = globalThis as unknown as { desktop: Desktop }, home = encodeURIComponent(await desktop.listen({ lang: 'fr', done: ['', ''], refused: ['', ''] }));
    const bad = [`https://example.org/auth/v1/authorize?redirect_to=${home}`, `${project}/autre?redirect_to=${home}`, `${project}/auth/v1/authorize?redirect_to=https://example.org`, 'file:///C:/Windows/System32/calc.exe', 'n’importe quoi'];
    const said = await Promise.all(bad.map((url) => Promise.race([desktop.open(url).then(() => 'ouverte', () => 'refusée'), new Promise((ok) => setTimeout(() => ok('ouverte'), 1000))])));
    desktop.cancel();
    return said;
  }, PROJECT.url);
  must(refused.every((r) => r === 'refusée'), `n’ouvre aucune adresse étrangère (${refused.join(', ')})`);
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('example.org')));

  await page.getByRole('button', { name: 'Réglages' }).click();
  await dialog(page).locator('.account').click();
  await dialog(page).locator('.google').click();
  await opened(app);
  await dialog(page).getByText('Continue dans ton navigateur').waitFor();
  await shot(page, 'pc-attente');
  await dialog(page).getByRole('button', { name: 'Annuler' }).click();
  await dialog(page).locator('.google').click();
  const address = await opened(app), browser = await chromium.launch({ channel: 'msedge' }), google = await browser.newPage({ viewport: { width: 900, height: 600 }, locale: 'fr-FR' });
  base.google.who = me;
  await plug(google.context());
  await google.goto(address);
  await google.getByText('C’est fait').waitFor({ timeout: 8000 });
  must(!google.url().includes('code'), 'le navigateur dit que c’est fait, sans montrer le code');
  await shot(google, 'pc-navigateur');
  await browser.close();
  await dialog(page).getByText('Partie protégée').waitFor({ timeout: 8000 });
  must(accounts.all.get(me.id)!.remote !== null, 'après un renoncement, la connexion par le navigateur protège la partie');
  await shot(page, 'pc-protegee');
  await app.close();

  from = performance.now(); [app, page] = await start();
  must(await level(page) === before + 1, 'retrouve la partie après fermeture');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await dialog(page).getByText('Partie protégée').waitFor({ timeout: 8000 });
  must(true, 'reste connecté après fermeture');
  await shot(page, 'pc-retour');
  // sans l'outil de clic : il attendrait, à chaque clic suivant aussi, une page qui ne vient pas
  await dialog(page).locator('a.opinion').evaluate((a: HTMLElement) => a.click());
  const mail = await opened(app);
  must(mail.startsWith(`mailto:${CONTACT}?`) && /Pocket%20Tarmac%20\d/.test(mail) && page.url() === 'app://game/index.html', 'l’avis s’écrit dans la messagerie, et le jeu ne bouge pas');
  await app.close();
} catch (e) {
  problems.push(String(e));
} finally {
  // encore ouvert après une erreur, il garderait son dossier, et l'erreur ne se verrait pas
  await running?.close().catch(() => {});
  await new Promise((done) => setTimeout(done, 500));
  rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
if (problems.length) { console.error('À corriger :', problems); process.exitCode = 1; }

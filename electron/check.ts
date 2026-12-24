import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron, type ElectronApplication, type Page } from '@playwright/test';
import { buyButton, colors, row } from '../e2e/kit.ts';

/** Joue à la version Windows fabriquée par `npm run windows`, dans un dossier de parties à part : `npm run windows:check`. */
const exe = path.resolve(import.meta.dirname, '../sortie/Pocket Tarmac-win32-x64/Pocket Tarmac.exe'), data = mkdtempSync(path.join(tmpdir(), 'pocket-tarmac-essai-')), shots = process.env.VUES;
const problems: string[] = [], must = (ok: boolean, what: string) => { console.log(`${ok ? 'ok ' : 'NON'} ${what}`); if (!ok) problems.push(what); };
const start = async (): Promise<[ElectronApplication, Page]> => {
  const app = await _electron.launch({ executablePath: exe, args: [`--user-data-dir=${data}`] }), page = await app.firstWindow();
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await page.getByRole('button', { name: 'Réglages' }).or(page.getByRole('button', { name: 'Settings' })).waitFor({ timeout: 20_000 });
  return [app, page];
};
const level = async (page: Page) => Number((await row(page, 'checkin').innerText()).match(/(?:Niv\.|Lv\.?)\s*(\d+)/)?.[1]);

try {
  let from = performance.now(), [app, page] = await start();
  must(true, `s’ouvre en ${((performance.now() - from) / 1000).toFixed(1)} s`);
  must(await page.title() === 'Pocket Tarmac', 'porte son nom');
  must(await app.evaluate(({ app }) => app.getPath('userData')) === data, 'range la partie dans le dossier demandé');
  await page.waitForTimeout(1500);
  must(await colors(page) > 20, 'affiche la carte');
  if (shots) await page.screenshot({ path: path.join(shots, 'pc-debut.png') });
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
  await page.waitForTimeout(500);
  await app.close();

  from = performance.now(); [app, page] = await start();
  must(await level(page) === before + 1, 'retrouve la partie après fermeture');
  if (shots) await page.screenshot({ path: path.join(shots, 'pc-retour.png') });
  await app.close();
} catch (e) {
  problems.push(String(e));
} finally {
  await new Promise((done) => setTimeout(done, 500));
  rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
if (problems.length) { console.error('À corriger :', problems); process.exitCode = 1; }

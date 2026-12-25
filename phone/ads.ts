/**
 * Regarde pour de vrai une pub d'essai de Google dans l'application Android : « npm run android:ads », après « npm run android -- --pubs ».
 * À part des autres contrôles : il lui faut Internet et les serveurs de Google. Le jeu est réinstallé à neuf.
 */
import path from 'node:path';
import { game } from '../e2e/kit.ts';
import { adb, attach, screenshot, sh, wait } from './drive.ts';

const APP = 'com.pockettarmac.game', apk = path.resolve(import.meta.dirname, '../sortie', process.argv.includes('--store') ? 'Pocket Tarmac pubs verif.apk' : 'Pocket Tarmac pubs.apk'), shots = process.env.VUES;
const problems: string[] = [];
/** chaque étape dépend de la précédente : au premier échec, inutile d'attendre les autres */
async function must(ok: boolean, what: string): Promise<void> {
  console.log(`${ok ? 'ok ' : 'NON'} ${what}`);
  if (ok) return;
  shot('echec');
  console.error('Boutons à l’écran :', labels.map((l) => l.slice(0, 80)));
  // sans réseau, ou si Google ne répond pas, c'est écrit dans la fenêtre du jeu
  console.error('Le jeu dit :', await dialog().catch(() => '(il ne répond pas)'), problems);
  process.exit(1);
}
const shot = (name: string) => { if (shots) screenshot(path.join(shots, `pub-${name}.png`)); };
const heard = () => sh('dumpsys audio').split('\n').some((l) => l.includes('state:started') && l.includes('USAGE_GAME'));

/** les derniers boutons lus à l'écran */
let labels: string[] = [];
/** Ce que montre le téléphone hors du jeu : la fenêtre d'accord et la pub appartiennent à Google. */
function button(words: RegExp): [number, number] | null {
  try { sh('uiautomator dump /sdcard/ui.xml'); } catch { return null; }
  labels = [];
  for (const [node] of sh('cat /sdcard/ui.xml').matchAll(/<node[^>]*>/g)) {
    const said = /(?:text|content-desc)="([^"]+)"/.exec(node)?.[1], box = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
    if (!said || !box || !node.includes('clickable="true"')) continue;
    labels.push(said);
    if (words.test(said)) return [(Number(box[1]) + Number(box[3])) / 2, (Number(box[2]) + Number(box[4])) / 2];
  }
  return null;
}
async function press(words: RegExp, sec: number): Promise<boolean> {
  for (const end = Date.now() + sec * 1000; Date.now() < end; await wait(300)) {
    const at = button(words);
    if (at) { sh(`input tap ${at[0]} ${at[1]}`); return true; }
  }
  return false;
}
const inAd = () => sh('dumpsys activity activities').split('\n').some((l) => l.includes('topResumedActivity') && l.includes('AdActivity'));
async function until(test: () => boolean, sec: number): Promise<boolean> { for (const end = Date.now() + sec * 1000; !test(); await wait(300)) if (Date.now() > end) return false; return true; }

async function start() {
  sh(`am start -W -n ${APP}/.MainActivity`);
  const page = await attach(APP, 'https://rien.invalid', async () => ({ status: 404 }), problems);
  await page.until(`document.querySelector('[data-row="checkin"]')`, 20_000);
  return page;
}

sh(`am force-stop ${APP}`);
adb('install', '-r', apk);
sh(`pm clear ${APP}`);
sh(`cmd locale set-app-locales ${APP} --locales fr-FR`);
// sinon Android couvre la toute première pub d'un mode d'emploi du plein écran
if (sh('getprop ro.kernel.qemu') === '1') sh('settings put secure immersive_mode_confirmations confirmed');
let page = await start();
await page.js(`Capacitor.nativePromise('Preferences', 'set', { key: 'airport-tycoon:save', value: ${JSON.stringify(game('regional', 12, { miles: 30, lastSeen: Date.now() - 5 * 3_600_000 }))} })`);
page.close();
sh(`am force-stop ${APP}`);
page = await start();

const dialog = () => page.js<string>(`document.querySelector('[role=dialog]')?.innerText ?? ''`), cash = () => page.js<string>(`document.querySelector('.prize b').innerText`), before = await cash();
await page.tap('[data-ad=double]');
await must(await press(/^(do not consent|ne pas autoriser|refuser)$/i, 40), 'demande l’accord européen avant la première pub ; le joueur refuse');
await must(await until(inAd, 25), 'une pub se joue quand même');
await must(!heard(), 'le jeu se tait pendant la pub');
await wait(1500);
shot('en-cours');
await wait(8000);
await must(await press(/^(close|fermer)$/i, 25) && await until(() => !inAd(), 5), 'la pub se ferme');
await page.until(`document.querySelector('.prize').innerText.includes('doublé')`, 6000).catch(() => {});
await must((await dialog()).includes('doublé'), `l’absence est doublée : ${before} → ${await cash()}`);
await must(!(await dialog()).includes('Regarder une pub'), 'le bouton a disparu, et la pub n’a pas compté comme une absence');
shot('doublee');

await page.js(`[...document.querySelectorAll('[role=dialog] .btn')].at(-1).id = 'go'`);
await page.tap('#go');
await page.tap('.miles-pill');
await page.tap('#page-market');
await page.tap('[data-ad=boost]');
await must(await until(inAd, 25), 'une deuxième pub part de la Boutique, sans redemander l’accord');
await must(await press(/^(close|fermer)$/i, 40) && await until(() => !inAd(), 5), 'elle se ferme aussi');
await page.until(`!document.querySelector('[data-ad=boost]').innerText.includes('…')`);
const card = await page.js<string>(`document.querySelector('[data-card=boost-double]').innerText`), bar = await page.js<string>(`document.querySelector('.hud').innerText`);
await must(/Encore\s3\spubs/.test(card) && bar.includes('×2'), `les revenus sont doublés, et la pub est comptée`);
shot('boost');

sh('input keyevent BACK');
await wait(800);
await page.tap('[aria-label="Réglages"]');
await page.js(`[...document.querySelectorAll('[role=dialog] .link')].find((b) => b.innerText.includes('Mes choix')).id = 'choix'; document.querySelector('#choix').scrollIntoView({ block: 'center' })`);
await page.tap('#choix');
await must(await press(/^(do not consent|ne pas autoriser|refuser|manage options)$/i, 40), 'les réglages rouvrent le choix sur les pubs');
page.close();
if (problems.length) { console.error('À corriger :', problems); process.exit(1); }

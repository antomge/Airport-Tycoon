/**
 * Joue à l'application Android fabriquée par « npm run android », sur un téléphone branché ou simulé : « npm run android:check ».
 * Le jeu est réinstallé à neuf : ne pas lancer sur un téléphone où l'on tient à sa partie.
 */
import path from 'node:path';
import { fakeAccounts } from '../src/cloud/fake.ts';
import { fakeSupabase } from '../src/cloud/fake-supabase.ts';
import { PROJECT } from '../src/cloud/project.ts';
import { adb, attach, screenshot, sh, wait } from './drive.ts';

const APP = 'com.pockettarmac.game', apk = path.resolve(import.meta.dirname, '../sortie/Pocket Tarmac.apk'), shots = process.env.VUES;
const problems: string[] = [], must = (ok: boolean, what: string) => { console.log(`${ok ? 'ok ' : 'NON'} ${what}`); if (!ok) problems.push(what); };
/** un téléphone occupé met parfois deux secondes à réagir : on attend que ce soit vrai, huit secondes au plus */
async function soon(what: string, ...tests: (() => boolean | Promise<boolean>)[]): Promise<void> {
  let got: boolean[] = [];
  for (const end = Date.now() + 8000; !(got.length && got.every(Boolean)) && Date.now() < end; await wait(100)) got = await Promise.all(tests.map((t) => t()));
  must(got.every(Boolean), got.every(Boolean) ? what : `${what} [${got.join(', ')}]`);
}
const accounts = fakeAccounts(), me = accounts.join('ana.martin@example.com'), base = fakeSupabase(accounts, { key: PROJECT.key });
base.google.who = me;

if (!/\tdevice$/m.test(adb('devices'))) throw new Error('Aucun téléphone : en brancher un, ou allumer celui qui est simulé (npm run android:phone)');
const line = (command: string, word: string) => sh(command).split('\n').find((l) => l.includes(word)) ?? '';
const front = () => line('dumpsys activity activities', 'topResumedActivity').includes(APP);
/** le téléphone joue-t-il un son venu du jeu ? */
const heard = () => sh('dumpsys audio').split('\n').some((l) => l.includes('state:started') && l.includes(`/${sh(`pidof ${APP}`)} `));
const shot = async (name: string) => { if (shots) { await wait(500); screenshot(path.join(shots, `android-${name}.png`)); } };
const show = () => sh(`am start -W -n ${APP}/.MainActivity`);
const SETTINGS = '[aria-label="Réglages"]', DIALOG = '[role=dialog]', LEVEL = `Number(document.querySelector('[data-row="checkin"]').innerText.match(/Niv\\.\\s*(\\d+)/)[1])`;

/** du toucher sur l'icône jusqu'au jeu à l'écran, en secondes */
let took = 0;
async function start() {
  took = Number(/TotalTime: (\d+)/.exec(show())?.[1]) / 1000;
  for (let i = 0; i < 50 && !sh('cat /proc/net/unix | grep -c webview_devtools || true').startsWith('1'); i++) await wait(100);
  const page = await attach(APP, PROJECT.url, base.handle, problems);
  await page.until(`document.querySelector('[data-row="checkin"]')`, 20_000);
  return page;
}

// fermé d'abord : Android rouvre de lui-même une application mise à jour pendant qu'elle est devant, et il y en aurait deux
if (sh(`pm list packages ${APP}`)) sh(`am force-stop ${APP}`);
adb('install', '-r', apk);
sh(`pm clear ${APP}`);
sh(`cmd locale set-app-locales ${APP} --locales fr-FR`);
let page = await start();
must(took > 0 && took < 7, `s’ouvre pour la première fois en ${took.toFixed(1)} s, sur Android ${sh('getprop ro.build.version.release')} et ${await page.js("navigator.userAgent.match(/Chrome\\/\\d+/)[0]")} : l’icône laisse la place au jeu dès qu’il est prêt`);
await page.until(`!document.querySelector('#scene').hidden && document.querySelector('.no-scene').hidden`);
await wait(1500);
await shot('debut');
must(await page.js(`(() => { const r = document.querySelector(${JSON.stringify(SETTINGS)}).getBoundingClientRect(), bar = document.querySelector('.nav').getBoundingClientRect(); return r.top >= 24 && Math.floor(bar.bottom) <= innerHeight && parseFloat(getComputedStyle(document.querySelector('.ui')).getPropertyValue('--sab')) > 0; })()`), 'rien n’est caché par la caméra ni par la barre du bas');
const before = await page.js<number>(LEVEL);
await page.tap('[data-guide="buy-checkin"]');
const kept = async () => await page.js(LEVEL) === before + 1, seen = (state: string) => async () => await page.js('document.visibilityState') === state;
const open = () => page.js<boolean>(`!!document.querySelector('${DIALOG}')`);
await soon(`vend une amélioration (niveau ${before} → ${before + 1})`, kept);
await soon('joue sa musique', heard);

await page.tap(SETTINGS);
await page.until(`document.querySelector('${DIALOG}')`);
await shot('reglages');
sh('input keyevent BACK');
await soon('le bouton retour ferme la fenêtre et garde le jeu devant', async () => !await open(), front);
sh('input keyevent BACK');
await soon('sans fenêtre, le bouton retour range le jeu', () => !front());
await soon('rangé, il se met en pause et se tait', seen('hidden'), () => !heard());
show();
await soon('il revient là où il était, avec sa musique', seen('visible'), kept, heard);

// la feuille de Google appartient au téléphone : on répond à sa place, avec un jeton que le faux Supabase vérifie
await page.js(`(() => { const bridge = Capacitor, real = bridge.nativePromise.bind(bridge); bridge.nativePromise = (plugin, method, o) => plugin === 'Google' ? Promise.resolve({ token: 'google.' + btoa(JSON.stringify({ id: ${JSON.stringify(me.id)}, nonce: o.nonce })) }) : real(plugin, method, o); })()`);
await page.tap(SETTINGS);
await page.tap(`${DIALOG} .account`);
await page.tap(`${DIALOG} .google`);
await page.until(`document.querySelector('${DIALOG} .state[data-status=safe]')`);
must(accounts.all.get(me.id)!.remote !== null, 'la connexion dans l’application protège la partie');
await shot('protegee');

// comme un téléphone qui manque de mémoire : fermé d'un coup, sans prévenir
sh('input keyevent HOME');
await wait(1000);
page.close();
sh(`am force-stop ${APP}`);
page = await start();
await soon(`retrouve la partie après une fermeture forcée, en ${took.toFixed(1)} s`, kept);
await page.tap(SETTINGS);
await page.until(`document.querySelector('${DIALOG} .account[data-status=safe]')`);
must(true, 'reste connecté');
sh('input keyevent BACK');
page.close();
if (problems.length) { console.error('À corriger :', problems); process.exit(1); }

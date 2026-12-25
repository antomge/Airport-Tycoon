/**
 * Les images de la fiche du jeu, prises dans le vrai jeu : « npm run store:images », puis sortie/google-play/.
 * Google demande : captures 9:16 pour téléphone, tablette 7 et tablette 10 pouces, et bannière 1024 × 500, sans transparence ; icône 512 × 512.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { game } from '../e2e/kit.ts';
import { appIcon, GRID, resize } from '../art/app-icon.ts';
import { png } from '../art/png.ts';
import { decode, encode, MAIN_KEY } from '../src/app/save.ts';
import { ASKED_KEY } from '../src/cloud/sync.ts';
import { AIRPORTS } from '../src/content/airports.ts';
import type { AirportId, GameState } from '../src/sim/types.ts';
import { LISTING, SHOTS, type Shot } from './listing.ts';

type Lang = keyof typeof LISTING;
const ROOT = path.join(import.meta.dirname, '..'), OUT = path.join(ROOT, 'sortie/google-play'), WORK = path.join(ROOT, 'sortie/captures');
/** heure de la carte : voir ambienceAt dans src/scene/index.ts */
const HOURS = { day: .12, dusk: .63, night: .78 } as const;
type Hour = keyof typeof HOURS;

/** Ce que montre chaque capture : une partie, une heure, et quelques touchers. */
/** une partie arrivée à cette part de son objectif */
const part = (airport: AirportId, level: number, goal: number, more: Partial<GameState>) => game(airport, level, { earnedHere: AIRPORTS[airport].goal * goal, earnedTotal: AIRPORTS[airport].goal, ...more });
const scenes: Record<Shot, { hour: Hour; sky: [string, string]; save: () => string; steps?: (page: Page) => Promise<void> }> = {
  start: { hour: 'day', sky: ['#bfe3f5', '#8fd273'], save: () => part('aerodrome', 6, .35, { cash: 1_240, earnedTotal: 900, pax: 420, flights: 12 }) },
  services: { hour: 'day', sky: ['#ffe2a1', '#ffc93a'], save: () => part('national', 22, .6, { cash: 9e12, miles: 40 }) },
  grow: { hour: 'day', sky: ['#b9ece4', '#2aa79a'], save: () => part('hub', 60, .45, { cash: 1e40, miles: 85, wings: 5e6 }), steps: async (page) => { await page.locator('#tab-planes').click(); } },
  pilot: { hour: 'dusk', sky: ['#ffd9c2', '#f0856b'], save: () => part('hub', 60, .7, { cash: 5e17, miles: 120, wings: 2e11, auto: { build: true, grow: true, chores: true, move: true, fly: false } }), steps: async (page) => { await page.locator('.auto-mark').click(); } },
  away: { hour: 'dusk', sky: ['#d9d4f7', '#8f7fd6'], save: () => part('international', 30, .5, { cash: 2e33, miles: 60, wings: 4, lastSeen: Date.now() - 7.5 * 3_600_000 }) },
  night: { hour: 'night', sky: ['#4b5c8f', '#232c4a'], save: () => part('megahub', 80, .8, { cash: 1e60, miles: 240, wings: 5e8 }), steps: async (page) => { await page.locator('#tab-shops').click(); } },
};

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
/** sert le jeu construit pour chaque heure : /day/, /dusk/, /night/ */
async function serve() {
  const server = createServer((q, a) => {
    const name = decodeURIComponent(new URL(q.url!, 'http://x').pathname), file = path.join(WORK, name.endsWith('/') ? `${name}index.html` : name);
    if (!file.startsWith(WORK) || !existsSync(file)) { a.writeHead(404).end(); return; }
    a.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, stop: () => server.close() };
}

const speak = (save: string, lang: Lang): string => { const file = decode(save)!; return encode({ ...file, settings: { ...file.settings, lang } }); };

async function open(browser: Browser, site: string, hour: Hour, save: string, size: { width: number; height: number }, scale: number, touch: boolean): Promise<Page> {
  const page = await (await browser.newContext({ viewport: size, deviceScaleFactor: scale, isMobile: touch, hasTouch: touch, locale: 'fr-FR' })).newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.addInitScript(([key, value, seen]) => { localStorage.setItem(seen!, '1'); localStorage.setItem(key!, value!); }, [MAIN_KEY, save, ASKED_KEY] as const);
  await page.goto(`${site}/${hour}/`);
  await page.locator('[data-row="checkin"]').waitFor();
  // le temps que la carte se dessine et que quelques avions arrivent
  await page.waitForTimeout(3500);
  return page;
}

const data = (file: string | Buffer, type: string) => `data:${type};base64,${(typeof file === 'string' ? readFileSync(file) : file).toString('base64')}`;
const FONT = `@font-face { font-family: Lexend; font-weight: 100 900; src: url(${data(path.join(ROOT, 'node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2'), 'font/woff2')}); }`;
/** coins en escalier, comme les fenêtres du jeu */
const steps = (p: number) => `polygon(0 ${2 * p}px,${p}px ${2 * p}px,${p}px ${p}px,${2 * p}px ${p}px,${2 * p}px 0,calc(100% - ${2 * p}px) 0,calc(100% - ${2 * p}px) ${p}px,calc(100% - ${p}px) ${p}px,calc(100% - ${p}px) ${2 * p}px,100% ${2 * p}px,100% calc(100% - ${2 * p}px),calc(100% - ${p}px) calc(100% - ${2 * p}px),calc(100% - ${p}px) calc(100% - ${p}px),calc(100% - ${2 * p}px) calc(100% - ${p}px),calc(100% - ${2 * p}px) 100%,${2 * p}px 100%,${2 * p}px calc(100% - ${p}px),${p}px calc(100% - ${p}px),${p}px calc(100% - ${2 * p}px),0 calc(100% - ${2 * p}px))`;

async function compose(browser: Browser, width: number, height: number, html: string, file: string): Promise<void> {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>${FONT} * { box-sizing: border-box; margin: 0; } body { width: ${width}px; height: ${height}px; overflow: hidden; font-family: Lexend; } img { display: block; }</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file });
  await page.close();
  const head = readFileSync(file);
  // octet 25 d'un PNG : 2 pour des couleurs pleines, 6 avec transparence, que Google refuse
  if (head.readUInt32BE(16) !== width || head.readUInt32BE(20) !== height || head[25] !== 2) throw new Error(`${file} : ${head.readUInt32BE(16)} × ${head.readUInt32BE(20)}, type ${head[25]}`);
}

/**
 * Un appareil par forme d'écran, et le dossier de ses images. `view` agrandi `scale` fois entre au pixel près dans l'image, sans être retouché.
 * `top` : la place du titre. `edge` : l'épaisseur du cadre.
 */
const DEVICES = {
  phone: { folder: '', width: 1080, height: 1920, view: { width: 360, height: 640 }, scale: 2.5, top: 290, text: 66, edge: 12 },
  tablet7: { folder: 'tablette-7', width: 1080, height: 1920, view: { width: 600, height: 960 }, scale: 1.6, top: 330, text: 66, edge: 12 },
  tablet10: { folder: 'tablette-10', width: 1440, height: 2560, view: { width: 800, height: 1280 }, scale: 1.6, top: 440, text: 88, edge: 16 },
} as const;
type Device = keyof typeof DEVICES;
async function shot(browser: Browser, site: string, lang: Lang, device: Device, id: Shot, n: number): Promise<void> {
  const { folder, width, height, view, scale, top, text, edge } = DEVICES[device], w = view.width * scale, h = view.height * scale;
  const { hour, sky, save, steps: act } = scenes[id], page = await open(browser, site, hour, speak(save(), lang), view, scale, true);
  await act?.(page);
  await page.waitForTimeout(900);
  const image = await page.screenshot();
  await page.context().close();
  const dark = hour === 'night';
  await compose(browser, width, height, `<body style="background:linear-gradient(${sky[0]},${sky[1]});color:${dark ? '#fff' : '#2b3553'}">
<h1 style="height:${top}px;display:grid;place-content:center;padding:0 80px;text-align:center;font-size:${text}px;line-height:1.12;font-weight:750;letter-spacing:-.5px;text-wrap:balance">${LISTING[lang].shots[id]}</h1>
<div style="width:${w + 2 * edge}px;height:${h + 2 * edge}px;margin:0 auto;padding:${edge}px;background:#2b3553;clip-path:${steps(edge)}"><img src="${data(image, 'image/png')}" width="${w}" height="${h}" style="clip-path:${steps(edge * 2 / 3)}"></div>`, path.join(OUT, lang, folder, `${n}-${id}.png`));
}

/** la bannière du haut de la fiche : la vraie carte, et le nom */
async function banner(browser: Browser, site: string): Promise<void> {
  const page = await open(browser, site, 'day', game('international', 45, { earnedHere: 1e12, earnedTotal: 1e13 }), { width: 1024, height: 500 }, 1, false);
  const image = await page.locator('#scene').evaluate(async (c) => new Promise<string>((ok) => requestAnimationFrame(() => ok((c as HTMLCanvasElement).toDataURL('image/png')))));
  await page.context().close();
  await compose(browser, 1024, 500, `<body style="background:#8fd273"><img src="${image}" style="position:absolute;inset:0;width:1024px;height:500px;object-fit:cover">
<p style="position:absolute;left:48px;bottom:44px;padding:20px 36px 26px;background:#fbf9f4;color:#2b3553;clip-path:${steps(6)};font-size:84px;line-height:1;font-weight:800;letter-spacing:-2px">Pocket Tarmac</p>`, path.join(OUT, 'banniere.png'));
}

const only = process.argv.slice(2);
rmSync(WORK, { recursive: true, force: true });
for (const lang of ['fr', 'en']) for (const { folder } of Object.values(DEVICES)) mkdirSync(path.join(OUT, lang, folder), { recursive: true });
for (const [name, hour] of Object.entries(HOURS)) {
  const { status } = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', path.join(WORK, name), '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, VITE_HOUR: String(hour), PUBS: '' } });
  if (status !== 0) process.exit(1);
}
// carrée et pleine : Google arrondit les coins lui-même, mais veut un fichier qui prévoit la transparence
const icon = resize(appIcon(), GRID, 512, 3), full = new Uint8Array(512 * 512 * 4).fill(255);
for (let i = 0; i < 512 * 512; i++) full.set(icon.subarray(i * 3, i * 3 + 3), i * 4);
writeFileSync(path.join(OUT, 'icone.png'), png(full, 512, 512, 4));
for (const lang of ['fr', 'en'] as const) { const { name, short, full: text, news } = LISTING[lang]; writeFileSync(path.join(OUT, lang, 'fiche.txt'), `NOM\n${name}\n\nRÉSUMÉ\n${short}\n\nDESCRIPTION\n${text}\n\nNOUVEAUTÉS\n${news}\n`); }
const site = await serve(), browser = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const jobs = (['fr', 'en'] as const).flatMap((lang) => (Object.keys(DEVICES) as Device[]).flatMap((device) => SHOTS.map((id, i) => ({ name: `${lang}/${device}/${id}`, run: () => shot(browser, site.url, lang, device, id, i + 1) }))));
  jobs.push({ name: 'banniere', run: () => banner(browser, site.url) });
  const todo = jobs.filter((j) => !only.length || only.some((o) => j.name.includes(o)));
  // quatre à la fois : au-delà, les cartes se dessinent trop lentement
  while (todo.length) await Promise.all(todo.splice(0, 4).map((j) => j.run()));
} finally { await browser.close(); site.stop(); rmSync(WORK, { recursive: true, force: true }); }
console.log(`Images prêtes : ${path.relative(ROOT, OUT)}`);

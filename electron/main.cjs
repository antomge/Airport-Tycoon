// Version PC. Sert le dossier dist par une adresse app:// : pas de serveur, sauvegarde locale conservée.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, shell } = require('electron');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { listen } = require('./loopback.cjs');

const DIST = path.join(__dirname, '..', 'dist');
/** la seule adresse à qui le jeu propose d'écrire (src/content/site.ts) */
const MAIL = 'mailto:pocket.tarmac@gmail.com?';
/** les mêmes règles que le jeu en ligne : rien ne vient d'ailleurs, rien ne part ailleurs que vers le compte du joueur */
const POLICY = /Content-Security-Policy: (.+)/.exec(readFileSync(path.join(DIST, '_headers'), 'utf8'))[1].trim();
// Le dossier des parties ne dépend pas du nom affiché : si le nom change un jour, les parties restent. Un essai peut en choisir un autre.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'airport-tycoon'));
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/** @type {BrowserWindow | null} */
let win = null;
function open() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 360, minHeight: 600, backgroundColor: '#8fd273', show: false, title: 'Pocket Tarmac',
    // fenêtre réduite ou cachée : l'aéroport continue de tourner au même rythme
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.cjs') },
  });
  win.once('ready-to-show', () => win?.show());
  win.on('closed', () => { win = null; });
  // fenêtre réduite : la partie continue, mais la musique et le dessin de la carte se reposent
  // selon la façon dont elle revient (plein écran, barre des tâches), Windows n'envoie pas toujours « restore » : on relit son état à chaque fois
  const tell = () => { if (win) void win.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('app-reduced', { detail: ${win.isMinimized() || !win.isVisible()} }))`).catch(() => {}); };
  for (const event of ['minimize', 'hide', 'restore', 'show', 'focus', 'maximize', 'enter-full-screen', 'leave-full-screen']) win.on(event, tell);
  // le jeu ne navigue nulle part ; un lien s'ouvre dans le navigateur, et l'avis du joueur dans sa messagerie
  win.webContents.on('will-navigate', (e) => { e.preventDefault(); if (e.url.startsWith(MAIL)) void shell.openExternal(e.url); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') { win?.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  void win.loadURL('app://game/index.html');
}

/** la connexion en cours, s'il y en a une */
let waiting = null;
/** une demande de la page du jeu, et d'aucune autre */
const answer = (name, fn) => ipcMain.handle(name, (event, value) => { if (!event.senderFrame?.url.startsWith('app://game/')) throw new Error('refusé'); return fn(value); });
answer('connexion:ecouter', async (words) => {
  waiting?.cancel();
  waiting = await listen({ ...words, icon: readFileSync(path.join(DIST, 'art/app/icon-192.png')).toString('base64') });
  return waiting.home;
});
answer('connexion:ouvrir', async (address) => {
  const url = URL.parse(address), mine = waiting;
  // seulement la page de connexion du projet, et seulement pour revenir ici
  if (!mine || !url || !POLICY.split(/[ ;]+/).includes(url.origin) || url.pathname !== '/auth/v1/authorize' || url.searchParams.get('redirect_to') !== mine.home) throw new Error('adresse refusée');
  await shell.openExternal(url.href);
  const back = await mine.result;
  if (waiting === mine) waiting = null;
  if (back !== 'cancelled' && win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  return back;
});
answer('connexion:annuler', () => { waiting?.cancel(); });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    protocol.handle('app', async (request) => {
      const file = path.normalize(path.join(DIST, decodeURIComponent(new URL(request.url).pathname)));
      if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Interdit', { status: 403 });
      const found = await net.fetch(pathToFileURL(file).href), headers = new Headers(found.headers);
      headers.set('Content-Security-Policy', POLICY);
      return new Response(found.body, { status: found.status, headers });
    });
    Menu.setApplicationMenu(null);
    open();
  });
}

// Version PC. Sert le dossier dist par une adresse app:// : pas de serveur, sauvegarde locale conservée.
const { app, BrowserWindow, Menu, net, protocol, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');
// Le dossier des parties ne dépend pas du nom affiché : si le nom change un jour, les parties restent. Un essai peut en choisir un autre.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'airport-tycoon'));
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/** @type {BrowserWindow | null} */
let win = null;
function open() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 360, minHeight: 600, backgroundColor: '#8fd273', show: false, title: 'Pocket Tarmac',
    // fenêtre réduite ou cachée : l'aéroport continue de tourner au même rythme
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => win?.show());
  win.on('closed', () => { win = null; });
  // fenêtre réduite : la partie continue, mais la musique et le dessin de la carte se reposent
  // selon la façon dont elle revient (plein écran, barre des tâches), Windows n'envoie pas toujours « restore » : on relit son état à chaque fois
  const tell = () => { if (win) void win.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('app-reduced', { detail: ${win.isMinimized() || !win.isVisible()} }))`).catch(() => {}); };
  for (const event of ['minimize', 'hide', 'restore', 'show', 'focus', 'maximize', 'enter-full-screen', 'leave-full-screen']) win.on(event, tell);
  // le jeu ne navigue nulle part ; un lien s'ouvre dans le navigateur
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') { win?.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  void win.loadURL('app://game/index.html');
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    protocol.handle('app', (request) => {
      const file = path.normalize(path.join(DIST, decodeURIComponent(new URL(request.url).pathname)));
      if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Interdit', { status: 403 });
      return net.fetch(pathToFileURL(file).href);
    });
    Menu.setApplicationMenu(null);
    open();
  });
}

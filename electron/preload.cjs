// Les trois seules choses que la page du jeu peut demander au programme : voir src/platform/desktop.ts.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  listen: (words) => ipcRenderer.invoke('connexion:ecouter', words),
  open: (url) => ipcRenderer.invoke('connexion:ouvrir', url),
  cancel: () => { void ipcRenderer.invoke('connexion:annuler'); },
});

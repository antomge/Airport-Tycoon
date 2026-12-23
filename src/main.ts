import { createStore } from './app/store.ts';
import { t } from './content/i18n.ts';
import { webPlatform } from './platform/web.ts';
import { createScene } from './scene/index.ts';
import type { Insets, SceneHandle } from './scene/types.ts';
import { mountUI } from './ui/App.tsx';
import { brief } from './ui/format.ts';

const base = new URL('./', document.baseURI).href;
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!, root = document.querySelector<HTMLElement>('#ui')!;

const store = createStore(webPlatform());
await store.start();

let scene: SceneHandle | null = null;
let place: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const ui = mountUI(root, store, {
  base,
  onFocus: (id) => scene?.focus(id),
  onInsets: (insets) => { place = insets; scene?.setInsets(insets); },
});

/** message à la place de la carte ; le jeu reste jouable avec les menus */
const note = document.createElement('p');
note.className = 'no-scene';
note.hidden = true;
canvas.after(note);
const ready = (ok: boolean) => { note.hidden = ok; canvas.hidden = !ok; };

function show(): void {
  const { state, flow, alert, settings } = store.get();
  scene?.update({ airport: state.airport, levels: state.levels, flow, alert, event: state.event, rush: state.rush > 0, reducedMotion: settings.reducedMotion, eco: settings.eco });
  const text = t(settings.lang, 'scene.none');
  if (note.textContent !== text) note.textContent = text;
}
try {
  scene = createScene(canvas, { base, onTap: (id) => ui.select(id), onEvent: () => ui.collect(), money: (n) => brief(n, store.get().settings.lang), onReady: ready });
  scene.setInsets(place);
} catch (e) {
  console.warn('Carte indisponible :', e);
  ready(false);
}
store.subscribe(show);
show();

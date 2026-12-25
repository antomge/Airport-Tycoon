import { createStore } from './app/store.ts';
import { createAds } from './app/ads.ts';
import { createPocket } from './app/pocket.ts';
import { arrival } from './app/trial.ts';
import { createAudio } from './audio/index.ts';
import { GOOGLE_CLIENT, PROJECT } from './cloud/project.ts';
import { createCloud, type Cloud } from './cloud/sync.ts';
import { AIRPORTS } from './content/airports.ts';
import { t } from './content/i18n.ts';
import { desktop } from './platform/desktop.ts';
import { webPlatform } from './platform/web.ts';
import { createScene } from './scene/index.ts';
import type { Insets, SceneHandle } from './scene/types.ts';
import { mountUI } from './ui/App.tsx';
import { brief, money } from './ui/format.ts';
import { engineOf } from './ui/opinion.ts';

const base = new URL('./', document.baseURI).href;
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!, root = document.querySelector<HTMLElement>('#ui')!;

// Dans l'application pour téléphone, Android a posé cet objet avant l'ouverture de la page.
const phone = 'Capacitor' in globalThis ? await import('./platform/phone.ts') : null;

// Une version d'essai commence plus loin, dans une partie à part : la vraie sauvegarde n'est ni lue ni touchée.
const asked: unknown = import.meta.env.VITE_START, lang = webPlatform().language();
const start = asked === 'choix' ? await (await import('./app/trial-menu.ts')).choose(base, lang) : Object.values(AIRPORTS).find((a) => a.id === asked)?.id;
const platform = webPlatform(start && `essai-${start}`, phone?.storage);
const store = createStore(platform, start && ((now) => arrival(start, now)));
await store.start();

// Pubs du jeu en ligne : posée par pubs-page.ts, « essai » sur les adresses d'essai des branches.
const web = document.querySelector<HTMLMetaElement>('meta[name=pubs]')?.content;

// Le compte : pas dans les versions d'essai, ni à leurs adresses : Google ramènerait le joueur au vrai jeu. Sur Android, Google répond dans l'application. Sur PC, la page de Google s'ouvre dans le navigateur du joueur (electron/loopback.cjs).
const here = new URL(location.href), back = here.searchParams.has('compte'), code = here.searchParams.get('code');
if (back) history.replaceState(null, '', here.pathname);
const cloud: Cloud | null = import.meta.env.VITE_ACCOUNTS === 'off' || start || web === 'essai' || (here.protocol === 'app:' && !desktop) ? null
  : createCloud(platform, store, async () => (await import('./cloud/supabase.ts')).supabaseServer({ ...PROJECT, storage: platform.storage, home: `${here.origin}${here.pathname}?compte`, code, google: phone && ((nonce) => phone.google(GOOGLE_CLIENT, nonce)), desktop, words: () => {
    const { lang } = store.get().settings;
    return { lang, done: [t(lang, 'browser.done'), t(lang, 'browser.doneText')], refused: [t(lang, 'browser.refused'), t(lang, 'browser.refusedText')] };
  } }));
let trouble: string | null = null;
cloud?.subscribe(() => {
  const now = cloud.get().trouble;
  if (now && now !== trouble) console.warn('Compte en attente :', now);
  trouble = now;
});
void cloud?.start(back ? code ? 'code' : 'refused' : undefined);

phone?.onBack();
const pocket = phone && createPocket(platform, store, phone.hands, money);
void pocket?.start();

let scene: SceneHandle | null = null;
const audio = createAudio();
// un doigt n'autorise le son qu'en se levant ; une souris ou une touche, en appuyant
for (const kind of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(kind, () => audio.wake(), { capture: true, passive: true });
/** version PC, fenêtre réduite : la page se croit toujours visible, c'est la fenêtre qui prévient */
let reduced = false;
/** une pub couvre le jeu : elle a son propre son */
let covered = false;
const rest = () => {
  audio.hush(document.hidden || reduced || covered);
  scene?.sleep(reduced);
};
document.addEventListener('visibilitychange', rest);
addEventListener('app-reduced', (e) => { reduced = (e as CustomEvent<boolean>).detail; rest(); });

// Des pubs choisies par le joueur : dans l'application pour téléphone fabriquée avec, et en ligne quand la page porte la balise de pubs-page.ts.
const shower = phone ? phone.ads : web ? (await import('./platform/web-ads.ts')).webAds(web) : null;
const ads = shower && createAds(shower, store, (on) => { covered = on; rest(); });

let place: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const ui = mountUI(root, store, {
  base,
  onFocus: (id) => scene?.focus(id),
  onInsets: (insets) => { place = insets; scene?.setInsets(insets); },
  onSound: (id) => { audio.play(id); pocket?.feel(id); },
  cloud,
  pocket,
  ads,
  back: back && !!cloud,
  about: [phone ? `${platform.device()} (app)` : platform.device(), engineOf(navigator.userAgent)].filter(Boolean).join(' · '),
});

/** message à la place de la carte ; le jeu reste jouable avec les menus */
const note = document.createElement('p');
note.className = 'no-scene';
note.hidden = true;
canvas.after(note);
const ready = (ok: boolean) => { note.hidden = ok; canvas.hidden = !ok; phone?.opened(); };

function show(): void {
  const { state, flow, alert, collected, settings } = store.get();
  scene?.update({ airport: state.airport, levels: state.levels, flow, alert, event: state.event, collected, rush: state.rush > 0, livery: state.decor.livery, style: state.decor.style, reducedMotion: settings.reducedMotion, eco: settings.eco });
  audio.volumes(settings.music, settings.sound);
  audio.scene({ airport: state.airport, rush: state.rush > 0 });
  const text = t(settings.lang, 'scene.none');
  if (note.textContent !== text) note.textContent = text;
}
try {
  // VITE_HOUR : l'heure de départ de la carte, pour les images des magasins (store/images.ts)
  const hour = Number(import.meta.env.VITE_HOUR) || undefined;
  scene = createScene(canvas, { base, hour, onTap: (id) => ui.select(id), onEvent: () => ui.collect(), money: (n) => brief(n, store.get().settings.lang), onReady: ready });
  scene.setInsets(place);
} catch (e) {
  console.warn('Carte indisponible :', e);
  ready(false);
}
store.subscribe(show);
show();
rest();

import { visualStage } from '../sim/index.ts';
import type { AirportId, ElementId } from '../sim/types.ts';
import { Life } from './actors.ts';
import { Camera } from './camera.ts';
import type { Manifest, MapArt, Rect } from './format.ts';
import { Renderer, type Images } from './gl.ts';
import { PLANS } from './routes.ts';
import type { Insets, SceneHandle, SceneInput, SceneOptions } from './types.ts';

export class NoWebGLError extends Error {}

/** durée d'une journée complète, en secondes */
export const DAY = 720;
/** part du jour, du crépuscule et de la nuit à l'instant t */
export function ambienceAt(t: number): [number, number, number] {
  const k = ((t / DAY) % 1 + 1) % 1, stops: [number, number][] = [[0, 0], [.55, 0], [.61, 1], [.65, 1], [.71, 2], [.9, 2], [.94, 1], [.96, 1], [1, 0]], out: [number, number, number] = [0, 0, 0];
  for (let i = 1; i < stops.length; i++) {
    const [b, vb] = stops[i]!, [a, va] = stops[i - 1]!;
    if (k > b) continue;
    const q = (k - a) / (b - a);
    out[va]! += 1 - q;
    out[vb]! += q;
    break;
  }
  return out;
}

async function load(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  return img;
}

/** garde le résultat d'un chargement réussi ; un échec est oublié, pour pouvoir réessayer */
function once<T>(get: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | null = null;
  return () => {
    if (!kept) {
      const p = get();
      kept = p;
      p.catch(() => { if (kept === p) kept = null; });
    }
    return kept;
  };
}
/** hauteur du bouton de la petite action, posé par les menus en bas de la carte, en pixels CSS */
const BUTTON = 84;
/** attente avant de recharger des images qui ne sont pas arrivées, en secondes */
const RETRY = [1, 2, 4, 8];

/** Affiche l'aéroport dans le canvas. Échoue avec NoWebGLError si l'appareil ne sait pas le faire. */
export function createScene(canvas: HTMLCanvasElement, options: SceneOptions): SceneHandle {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) throw new NoWebGLError('WebGL2 indisponible');
  const art = `${options.base}art/`;
  // la liste des images est toujours redemandée : après une mise à jour, elle nomme les nouvelles
  const list = once(async () => {
    const answer = await fetch(`${art}manifest.json`, { cache: 'no-cache' });
    if (!answer.ok) throw new Error(`manifest.json : ${answer.status}`);
    return await answer.json() as Manifest;
  });
  const shared = once(async () => { const m = await list(); return Promise.all([load(art + m.atlas), load(art + m.lut)]); });
  const images = new Map<AirportId, () => Promise<Images>>();
  const imagesOf = (id: AirportId): Promise<Images> => {
    if (!images.has(id)) images.set(id, once(async () => {
      const m = (await list()).maps[id];
      const [[atlas, lut], map, light, patches, patchLight] = await Promise.all([shared(), load(art + m.image), load(art + m.light), load(art + m.patches), load(art + m.patchLight)]);
      return { atlas, lut, map, light, patches, patchLight };
    }));
    return images.get(id)!();
  };

  let input: SceneInput | null = null, airport: AirportId | null = null, wanted: AirportId | null = null, map: MapArt | null = null, retry = 0;
  let renderer: Renderer | null = null, life: Life | null = null, camera: Camera | null = null;
  let composed: SceneInput['levels'] | null = null, look = '', worn = '', decor: Manifest['decor'] | null = null, gliding = false, dirty = true, last = 0, handle = 0, clock = DAY * (options.hour ?? .12), dpr = 1, dead = false, asleep = false;
  let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }, pendingFocus: ElementId | null = null;

  const stages = (): Partial<Record<ElementId, number>> => Object.fromEntries(Object.entries(input!.levels).map(([k, v]) => [k, visualStage(v)]));
  const device = (i: Insets): Insets => ({ top: i.top * dpr, right: i.right * dpr, bottom: i.bottom * dpr, left: i.left * dpr });

  function measure(): void {
    dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    const cleared = canvas.width !== w || canvas.height !== h;
    if (cleared) { canvas.width = w; canvas.height = h; }
    camera?.setInsets(device(insets));
    camera?.resize(w, h, dpr);
    dirty = true;
    if (cleared && !asleep) paint(); // changer la taille efface le dessin : on le refait avant que l'écran ne l'affiche
  }
  /** un écran d'une autre densité ne change pas la taille en pixels CSS : il faut l'écouter à part */
  let density: MediaQueryList | null = null;
  const onDensity = () => {
    density?.removeEventListener('change', onDensity);
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    density.addEventListener('change', onDensity);
    measure();
  };

  /** Change d'aéroport dès que ses images sont prêtes. En cas d'échec, réessaie jusqu'à y arriver. */
  async function enter(id: AirportId, tries = 0): Promise<void> {
    wanted = id;
    clearTimeout(retry);
    try {
      const [manifest, ready] = await Promise.all([list(), imagesOf(id)]);
      if (dead || wanted !== id || !input || gl!.isContextLost()) return; // contexte perdu : repris par « restored »
      const first = airport !== id;
      renderer?.destroy();
      renderer = null;
      airport = id;
      map = manifest.maps[id];
      decor = manifest.decor;
      renderer = new Renderer(gl!, manifest, map, ready);
      composed = null;
      look = worn = '';
      if (first) {
        life = new Life(id, Math.random, options.money);
        life.settle(input);
        camera = new Camera(map);
        measure();
        const [x, y] = PLANS[id].center;
        camera.lookAt(x - y + map.ox, (x + y) / 2 + map.oy);
      }
      dirty = true;
      if (pendingFocus) { focus(pendingFocus); pendingFocus = null; }
      options.onReady?.(true);
    } catch (e) {
      if (dead || wanted !== id) return;
      console.warn('Images de la carte :', e);
      if (tries >= 2) options.onReady?.(false);
      retry = window.setTimeout(() => void enter(id, tries + 1), RETRY[Math.min(tries, RETRY.length - 1)]! * 1000);
    }
  }

  function focus(id: ElementId): void {
    const r = map?.hit[id]?.[0];
    if (!r || !camera) { pendingFocus = id; return; }
    camera.lookAt(r.x + r.w / 2, r.y + r.h / 2, !input?.reducedMotion);
    dirty = true;
  }

  /** l'élément le plus petit sous le doigt, avec une marge pour les gros doigts */
  function elementAt(px: number, py: number): ElementId | null {
    if (!camera || !map) return null;
    const x = camera.x + px / camera.scale, y = camera.y + py / camera.scale;
    let best: ElementId | null = null, score = Infinity;
    for (const [id, boxes] of Object.entries(map.hit) as [ElementId, Rect[]][]) for (const r of input?.levels[id] === undefined ? [] : boxes) {
      const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h), out = Math.hypot(dx, dy);
      if (out > 14 * dpr / camera.scale) continue;
      const s = out * 40 + Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2);
      if (s < score) { score = s; best = id; }
    }
    return best;
  }

  /** la petite action est-elle sous le doigt ? Zone d'au moins 44 px CSS, même quand l'objet est petit. */
  function eventAt(px: number, py: number): boolean {
    if (!camera || !life) return false;
    const x = camera.x + px / camera.scale, y = camera.y + py / camera.scale, min = 44 * dpr / camera.scale;
    return life.hotspots().some((r) => Math.abs(x - r.x - r.w / 2) <= Math.max(min, r.w) / 2 && Math.abs(y - r.y - r.h / 2) <= Math.max(min, r.h) / 2);
  }

  function tick(now: number): void {
    if (dead || asleep) return;
    handle = requestAnimationFrame(tick);
    if (!renderer || !life || !camera || !input || gl!.isContextLost()) return;
    const gap = (now - last) / 1000;
    // 30 images par seconde en mode économie ; sinon 60 à 90, et tout ce que l'écran permet quand on déplace la carte
    if (gap < (input.eco ? 1 / 31 : fingers.size || gliding ? 0 : .0105)) return;
    last = now;
    const dt = Math.min(gap, .1), moved = camera.step(dt), still = input.reducedMotion;
    gliding = moved;
    clock += still ? 0 : dt;
    if (still && !moved && !dirty) return;
    life.update(still ? 0 : dt, input);
    paint();
  }

  function paint(): void {
    if (!renderer || !life || !camera || !input || gl!.isContextLost()) return;
    if (input.levels !== composed) {
      const next = stages(), key = JSON.stringify(next);
      if (key !== look) { renderer.compose(next); look = key; }
      composed = input.levels;
    }
    const { livery, style } = input, wear = `${livery} ${style}`;
    if (decor && wear !== worn) { renderer.dress([...decor.livery[livery], ...decor.style[style]]); worn = wear; }
    const view = camera.visible();
    life.view = { ...view, h: Math.max(0, view.h - BUTTON * dpr / camera.scale) };
    renderer.frame({ x: camera.x, y: camera.y, scale: camera.scale, ambience: ambienceAt(clock) }, (out) => life!.draw(out));
    dirty = false;
  }

  // ——— toucher, souris, molette
  const fingers = new Map<number, { x: number; y: number; t: number }>();
  /** point de départ du geste, et plus grand écart depuis : un doigt qui tremble reste un toucher */
  let from = { x: 0, y: 0 }, travel = 0;
  const at = (e: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; };
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    if (!fingers.size) { travel = 0; from = at(e); }
    fingers.set(e.pointerId, { ...at(e), t: e.timeStamp });
    if (fingers.size > 1) travel = Infinity;
    camera?.hold();
  };
  const move = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId);
    if (!f || !camera) return;
    const p = at(e), dx = p.x - f.x, dy = p.y - f.y, dt = (e.timeStamp - f.t) / 1000;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    travel = Math.max(travel, Math.hypot(p.x - from.x, p.y - from.y));
    if (other) {
      const before = Math.hypot(f.x - other.x, f.y - other.y), after = Math.hypot(p.x - other.x, p.y - other.y);
      if (before > 0) camera.pinchBy(after / before, (p.x + other.x) / 2, (p.y + other.y) / 2);
      camera.drag(dx / 2, dy / 2, 0);
    } else if (travel > 7 * dpr) camera.drag(dx, dy, dt);
    fingers.set(e.pointerId, { ...p, t: e.timeStamp });
    dirty = true;
  };
  const up = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    camera?.pinchEnd();
    if (e.timeStamp - f.t > 90) camera?.hold(); // doigt immobile avant de lâcher : pas d'élan
    if (e.type !== 'pointerup' || fingers.size || travel > 7 * dpr) return;
    if (eventAt(f.x, f.y)) return options.onEvent();
    const id = elementAt(f.x, f.y);
    if (id) options.onTap(id);
  };
  let wheel = 0;
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (!camera) return;
    wheel += e.deltaY * (e.deltaMode === 1 ? 30 : 1);
    if (Math.abs(wheel) < 60) return;
    const p = at(e);
    camera.zoom(-Math.sign(wheel), p.x, p.y);
    wheel = 0;
    dirty = true;
  };
  const lost = (e: Event) => { e.preventDefault(); renderer = null; };
  const restored = () => { renderer = null; if (wanted) void enter(wanted); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  const observer = new ResizeObserver(measure);
  observer.observe(canvas);
  onDensity();
  handle = requestAnimationFrame(tick);

  return {
    update(next) {
      dirty ||= !input || next.levels !== input.levels || next.reducedMotion !== input.reducedMotion || next.alert !== input.alert || next.livery !== input.livery || next.style !== input.style || next.event?.kind !== input.event?.kind;
      input = next;
      if (next.airport !== wanted) void enter(next.airport);
    },
    focus,
    setInsets(next) { insets = next; camera?.setInsets(device(next)); dirty = true; },
    sleep(on) {
      if (dead || on === asleep) return;
      asleep = on;
      cancelAnimationFrame(handle);
      fingers.clear(); // un geste commencé avant n'a plus de sens après
      if (on) return;
      last = performance.now(); // le temps passé endormi ne compte pas
      dirty = true;
      paint();
      handle = requestAnimationFrame(tick);
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(handle);
      clearTimeout(retry);
      observer.disconnect();
      density?.removeEventListener('change', onDensity);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      renderer?.destroy();
    },
  };
}

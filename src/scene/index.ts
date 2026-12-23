import { visualStage } from '../sim/index.ts';
import type { AirportId, ElementId } from '../sim/types.ts';
import { Life } from './actors.ts';
import { Camera } from './camera.ts';
import type { Manifest, Rect } from './format.ts';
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

/** Affiche l'aéroport dans le canvas. Échoue avec NoWebGLError si l'appareil ne sait pas le faire. */
export async function createScene(canvas: HTMLCanvasElement, options: SceneOptions): Promise<SceneHandle> {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) throw new NoWebGLError('WebGL2 indisponible');
  const art = `${options.base}art/`;
  const manifest = await (await fetch(`${art}manifest.json`)).json() as Manifest;
  const shared = Promise.all([load(art + manifest.atlas), load(art + manifest.lut)]);
  const images = new Map<AirportId, Promise<Images>>();
  const imagesOf = (id: AirportId): Promise<Images> => {
    let p = images.get(id);
    if (!p) {
      const m = manifest.maps[id];
      p = Promise.all([shared, load(art + m.image), load(art + m.light), load(art + m.patches), load(art + m.patchLight)]).then(([[atlas, lut], map, light, patches, patchLight]) => ({ atlas, lut, map, light, patches, patchLight }));
      p.catch(() => images.delete(id));
      images.set(id, p);
    }
    return p;
  };

  let input: SceneInput | null = null, airport: AirportId | null = null, wanted: AirportId | null = null;
  let renderer: Renderer | null = null, life: Life | null = null, camera: Camera | null = null;
  let composed: SceneInput['levels'] | null = null, look = '', gliding = false, dirty = true, last = 0, handle = 0, clock = DAY * (options.hour ?? .12), dpr = 1, dead = false;
  let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }, pendingFocus: ElementId | null = null;

  const stages = (): Partial<Record<ElementId, number>> => Object.fromEntries(Object.entries(input!.levels).map(([k, v]) => [k, visualStage(v)]));
  const device = (i: Insets): Insets => ({ top: i.top * dpr, right: i.right * dpr, bottom: i.bottom * dpr, left: i.left * dpr });

  function measure(): void {
    dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    camera?.setInsets(device(insets));
    camera?.resize(w, h, dpr);
    dirty = true;
  }
  const onMap = (x: number, y: number, z = 0): [number, number] => { const m = manifest.maps[airport!]; return [x - y + m.ox, (x + y) / 2 - z + m.oy]; };

  /** change d'aéroport dès que ses images sont prêtes */
  async function enter(id: AirportId): Promise<void> {
    wanted = id;
    const ready = await imagesOf(id);
    if (dead || wanted !== id || !input || gl!.isContextLost()) return; // contexte perdu : repris par « restored »
    const first = airport !== id;
    renderer?.destroy();
    renderer = null;
    airport = id;
    renderer = new Renderer(gl!, manifest, manifest.maps[id], ready);
    composed = null;
    look = '';
    if (first) {
      life = new Life(id, Math.random);
      life.settle(input);
      camera = new Camera(manifest.maps[id]);
      measure();
      camera.lookAt(...onMap(...PLANS[id].center));
    }
    dirty = true;
    if (pendingFocus) { focus(pendingFocus); pendingFocus = null; }
  }

  function hitRect(id: ElementId): Rect | undefined { return airport ? manifest.maps[airport].hit[id] : undefined; }
  function focus(id: ElementId): void {
    const r = hitRect(id);
    if (!r || !camera) { pendingFocus = id; return; }
    camera.lookAt(r.x + r.w / 2, r.y + r.h / 2, !input?.reducedMotion);
    dirty = true;
  }

  /** l'élément le plus petit sous le doigt, avec une marge pour les gros doigts */
  function elementAt(px: number, py: number): ElementId | null {
    if (!camera || !airport) return null;
    const x = camera.x + px / camera.scale, y = camera.y + py / camera.scale;
    let best: ElementId | null = null, score = Infinity;
    for (const [id, r] of Object.entries(manifest.maps[airport].hit) as [ElementId, Rect][]) {
      if (input?.levels[id] === undefined) continue;
      const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h), out = Math.hypot(dx, dy);
      if (out > 14 * dpr / camera.scale) continue;
      const s = out * 40 + Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2);
      if (s < score) { score = s; best = id; }
    }
    return best;
  }

  function tick(now: number): void {
    if (dead) return;
    handle = requestAnimationFrame(tick);
    if (!renderer || !life || !camera || !input || gl!.isContextLost()) return;
    const gap = (now - last) / 1000;
    // 30 images par seconde en mode économie ; sinon 60 à 90, et tout ce que l'écran permet quand on déplace la carte
    if (gap < (input.eco ? 1 / 31 : fingers.size || gliding ? 0 : .0105)) return;
    last = now;
    const dt = Math.min(gap, .1), moved = camera.step(dt), still = input.reducedMotion;
    gliding = moved;
    clock += still ? 0 : dt;
    if (input.levels !== composed) {
      const next = stages(), key = JSON.stringify(next);
      if (key !== look) { renderer.compose(next); look = key; }
      composed = input.levels;
      dirty = true;
    }
    if (still && !moved && !dirty) return;
    life.update(still ? 0 : dt, input);
    renderer.frame({ x: camera.x, y: camera.y, scale: camera.scale, ambience: ambienceAt(clock) }, (out) => life!.draw(out));
    dirty = false;
  }

  // ——— toucher, souris, molette
  const fingers = new Map<number, { x: number; y: number; t: number }>();
  let travel = 0;
  const at = (e: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; };
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    if (!fingers.size) travel = 0;
    fingers.set(e.pointerId, { ...at(e), t: e.timeStamp });
    if (fingers.size > 1) travel = Infinity;
    camera?.hold();
  };
  const move = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId);
    if (!f || !camera) return;
    const p = at(e), dx = p.x - f.x, dy = p.y - f.y, dt = (e.timeStamp - f.t) / 1000;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    travel += Math.hypot(dx, dy);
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
  const restored = () => { renderer = null; if (wanted) void enter(wanted).catch(report); };
  const report = (e: unknown) => { console.error('Affichage de l’aéroport :', e); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  const observer = new ResizeObserver(measure);
  observer.observe(canvas);
  handle = requestAnimationFrame(tick);

  return {
    update(next) {
      input = next;
      dirty = true;
      if (next.airport !== wanted) void enter(next.airport).catch(report);
    },
    focus,
    setInsets(next) { insets = next; camera?.setInsets(device(next)); dirty = true; },
    destroy() {
      dead = true;
      cancelAnimationFrame(handle);
      observer.disconnect();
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

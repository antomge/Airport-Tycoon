import type { Rect } from './format.ts';
import type { Insets } from './types.ts';

/**
 * Caméra en pixels dessinés. `scale` = pixels réels par pixel dessiné, toujours entier pour des pixels nets.
 * x, y = coin haut gauche de la vue dans la carte.
 */
export class Camera {
  x = 0;
  y = 0;
  scale = 4;
  min = 1;
  max = 8;
  /** taille de la vue en pixels réels */
  width = 1;
  height = 1;
  private readonly map: { w: number; h: number };
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private vx = 0;
  private vy = 0;
  private target: { x: number; y: number } | null = null;
  private pinch = 1;
  private ready = false;

  constructor(map: { w: number; h: number }) { this.map = map; }

  /** adapte l'échelle à l'écran : environ 2 px CSS par pixel dessiné, et la carte couvre toujours tout */
  resize(width: number, height: number, dpr: number): void {
    const keep = this.center(), zoom = this.scale / this.base;
    this.width = width; this.height = height;
    this.min = Math.max(1, Math.ceil(Math.max(width / this.map.w, height / this.map.h)));
    this.base = Math.max(this.min, Math.round(2 * dpr));
    this.max = Math.max(this.base + 1, Math.round(4.5 * dpr));
    this.scale = this.ready ? clamp(Math.round(this.base * zoom), this.min, this.max) : this.base;
    if (this.ready) this.lookAt(keep.x, keep.y);
  }
  private base = 4;

  /** zones couvertes par les menus, en pixels réels */
  setInsets(i: Insets): void {
    const keep = this.center();
    this.insets = i;
    if (this.ready) this.lookAt(keep.x, keep.y);
  }

  /** partie de la carte qu'aucun menu ne cache */
  visible(): Rect {
    const { insets: i, scale: k } = this;
    return { x: this.x + i.left / k, y: this.y + i.top / k, w: Math.max(0, this.width - i.left - i.right) / k, h: Math.max(0, this.height - i.top - i.bottom) / k };
  }

  /** point de la carte au centre de la zone libre */
  center(): { x: number; y: number } {
    const c = this.free();
    return { x: this.x + c.x / this.scale, y: this.y + c.y / this.scale };
  }
  private free(): { x: number; y: number } {
    const i = this.insets;
    return { x: (i.left + this.width - i.right) / 2, y: (i.top + this.height - i.bottom) / 2 };
  }

  lookAt(x: number, y: number, smooth = false): void {
    const c = this.free(), to = this.clamped(x - c.x / this.scale, y - c.y / this.scale);
    this.vx = this.vy = 0;
    this.target = smooth ? to : null;
    if (!smooth) { this.x = to.x; this.y = to.y; }
    this.ready = true;
  }
  /** la carte peut dépasser sous les menus de droite et du bas, qui la cachent */
  private clamped(x: number, y: number): { x: number; y: number } {
    const { insets: i, scale: k } = this;
    return { x: clamp(x, 0, Math.max(0, this.map.w - (this.width - i.right) / k)), y: clamp(y, 0, Math.max(0, this.map.h - (this.height - i.bottom) / k)) };
  }

  /** glissement du doigt, en pixels réels */
  drag(dx: number, dy: number, dtSec: number): void {
    this.target = null;
    const p = this.clamped(this.x - dx / this.scale, this.y - dy / this.scale);
    this.x = p.x; this.y = p.y;
    if (dtSec > 0) { this.vx = .6 * this.vx - .4 * dx / this.scale / dtSec; this.vy = .6 * this.vy - .4 * dy / this.scale / dtSec; }
  }
  hold(): void { this.vx = this.vy = 0; this.target = null; }

  /** change d'échelle en gardant le point (px, py) sous le doigt */
  zoom(steps: number, px: number, py: number): void {
    const next = clamp(this.scale + steps, this.min, this.max);
    if (next === this.scale) return;
    const mx = this.x + px / this.scale, my = this.y + py / this.scale;
    this.scale = next;
    this.target = null;
    this.vx = this.vy = 0;
    const p = this.clamped(mx - px / next, my - py / next);
    this.x = p.x; this.y = p.y;
  }
  /** pincement : on accumule jusqu'à franchir une échelle entière */
  pinchBy(ratio: number, px: number, py: number): void {
    this.pinch *= ratio;
    const want = clamp(Math.round(this.scale * this.pinch), this.min, this.max);
    if (want !== this.scale) { this.pinch *= this.scale / want; this.zoom(want - this.scale, px, py); }
    this.pinch = clamp(this.pinch, .5, 2);
  }
  pinchEnd(): void { this.pinch = 1; }

  /** renvoie vrai tant que la vue bouge */
  step(dt: number): boolean {
    if (this.target) {
      const k = 1 - Math.exp(-dt * 7), dx = this.target.x - this.x, dy = this.target.y - this.y;
      this.x += dx * k; this.y += dy * k;
      if (Math.hypot(dx, dy) < .3) { this.x = this.target.x; this.y = this.target.y; this.target = null; }
      return true;
    }
    if (Math.hypot(this.vx, this.vy) < 4) { this.vx = this.vy = 0; return false; }
    const p = this.clamped(this.x + this.vx * dt, this.y + this.vy * dt), slow = Math.exp(-dt * 4);
    this.x = p.x; this.y = p.y;
    this.vx *= slow; this.vy *= slow;
    return true;
  }
}
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

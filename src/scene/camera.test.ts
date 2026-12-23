import { describe, expect, it } from 'vitest';
import { Camera } from './camera.ts';

const map = { w: 560, h: 560 }, none = { top: 0, right: 0, bottom: 0, left: 0 };
const inside = (c: Camera, bottom = 0) => {
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.y).toBeGreaterThanOrEqual(0);
  expect(c.x + c.width / c.scale).toBeLessThanOrEqual(map.w + 1e-6);
  expect(c.y + (c.height - bottom) / c.scale).toBeLessThanOrEqual(map.h + 1e-6);
};
const make = (w: number, h: number, dpr: number) => { const c = new Camera(map); c.resize(w * dpr, h * dpr, dpr); c.lookAt(280, 250); return c; };

describe('la caméra', () => {
  it.each([[320, 568, 1], [390, 844, 3], [1280, 720, 1], [2560, 1440, 1.25], [3840, 2160, 1]])('couvre un écran de %i × %i (densité %f) avec une échelle entière', (w, h, dpr) => {
    const c = make(w, h, dpr);
    expect(Number.isInteger(c.scale)).toBe(true);
    inside(c);
    for (let i = 0; i < 12; i++) c.zoom(-1, 10, 10);
    inside(c);
  });

  it('garde le point visé au centre de la zone libre quand un menu s’ouvre', () => {
    const c = make(390, 844, 2);
    c.lookAt(280, 280);
    c.setInsets({ ...none, bottom: 800 });
    const p = c.center();
    expect(p.x).toBeCloseTo(280);
    expect(p.y).toBeCloseTo(280);
    expect((p.y - c.y) * c.scale).toBeCloseTo((844 * 2 - 800) / 2);
    c.lookAt(280, 560);
    inside(c, 800);
    c.setInsets(none);
    inside(c);
  });

  it('zoome autour du doigt', () => {
    const c = make(390, 844, 2), before = c.x + 300 / c.scale;
    c.zoom(1, 300, 900);
    expect(c.x + 300 / c.scale).toBeCloseTo(before);
  });

  it('le pincement avance par échelles entières et revient à son point de départ', () => {
    const c = make(390, 844, 2), start = c.scale;
    for (let i = 0; i < 20; i++) c.pinchBy(1.05, 390, 844);
    expect(c.scale).toBeGreaterThan(start);
    for (let i = 0; i < 20; i++) c.pinchBy(1 / 1.05, 390, 844);
    expect(c.scale).toBe(start);
  });

  it('glisse puis s’arrête, sans sortir de la carte', () => {
    const c = make(390, 844, 2);
    for (let i = 0; i < 10; i++) c.drag(-60, 40, .016);
    let steps = 0;
    while (c.step(.016) && steps < 1000) { steps++; inside(c); }
    expect(steps).toBeGreaterThan(5);
    expect(steps).toBeLessThan(400);
  });

  it('rejoint une cible en douceur', () => {
    const c = make(390, 844, 2);
    c.lookAt(330, 300, true);
    while (c.step(.016));
    expect(c.center().x).toBeCloseTo(330, 0);
  });
});

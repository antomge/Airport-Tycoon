import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScene } from './index.ts';
import type { SceneHandle } from './types.ts';

/** Fenêtre réduite : la carte doit cesser tout travail, puis reprendre. Pas de WebGL ici : on compte les images demandées. */
describe('la carte endormie', () => {
  let waiting: Map<number, FrameRequestCallback>, scene: SceneHandle;
  const frame = (now: number) => { const all = [...waiting.values()]; waiting.clear(); for (const f of all) f(now); };
  beforeEach(() => {
    let id = 0;
    waiting = new Map();
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { waiting.set(++id, f); return id; });
    vi.stubGlobal('cancelAnimationFrame', (n: number) => void waiting.delete(n));
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('window', { devicePixelRatio: 1, matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }) });
    const canvas = { width: 1, height: 1, clientWidth: 100, clientHeight: 100, addEventListener() {}, removeEventListener() {}, getContext: () => ({ isContextLost: () => false }) };
    scene = createScene(canvas as unknown as HTMLCanvasElement, { base: '/', onTap() {}, onEvent() {}, money: String });
  });
  afterEach(() => { scene.destroy(); vi.unstubAllGlobals(); });

  it('ne demande plus aucune image, puis repart', () => {
    frame(16); frame(32);
    expect(waiting.size).toBe(1);
    scene.sleep(true); scene.sleep(true);
    expect(waiting.size).toBe(0);
    scene.setInsets({ top: 10, right: 0, bottom: 0, left: 0 });
    expect(waiting.size).toBe(0);
    scene.sleep(false); scene.sleep(false);
    expect(waiting.size).toBe(1);
    frame(48);
    expect(waiting.size).toBe(1);
  });
  it('fermée pendant son sommeil, elle ne se réveille pas', () => {
    scene.sleep(true); scene.destroy(); scene.sleep(false);
    expect(waiting.size).toBe(0);
  });
});

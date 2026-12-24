import type { Pt } from '../routes.ts';

/** `n` places en ligne, à partir de (x, y). */
export const line = (x: number, y: number, dx: number, dy: number, n: number): Pt[] => Array.from({ length: n }, (_, i): Pt => [x + dx * i, y + dy * i]);

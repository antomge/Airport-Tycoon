import type { AudioHandle } from './types.ts';

/** PROVISOIRE : muet. */
export function createAudio(): AudioHandle {
  return { play() {}, scene() {}, volumes() {}, wake() {}, hush() {}, destroy() {} };
}

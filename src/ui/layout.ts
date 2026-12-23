/** Mesures de l'écran : place couverte par les menus et taille des icônes. */
import type { Insets } from '../scene/types.ts';

const ART = 32;
/** tailles d'icône demandées par les styles, en pixels CSS */
const SLOTS = [32, 48, 96];

/**
 * Taille réelle d'une icône : un nombre entier de pixels d'écran par pixel dessiné, au plus près de la place prévue.
 */
export function iconSize(slot: number, dpr: number): number {
  const size = (k: number) => (k * ART) / dpr;
  let k = Math.max(1, Math.floor((slot * 1.15 * dpr) / ART));
  if (size(k) < slot * 0.72) k++;
  return size(k);
}
/** variables CSS --i32, --i48, --i96, et --p, le pas des coins en escalier */
export function pixelVars(dpr: number): Record<string, string> {
  const vars: Record<string, string> = { '--p': `${Math.round(4 * dpr) / dpr}px`, '--q': `${Math.round(2 * dpr) / dpr}px` };
  for (const slot of SLOTS) vars[`--i${slot}`] = `${iconSize(slot, dpr)}px`;
  return vars;
}

/** Bords de l'écran couverts par les menus. Le bandeau est toujours en haut ; le reste dépend du format. */
export function measureInsets(root: HTMLElement): Insets {
  const all = root.getBoundingClientRect();
  const box = (part: string) => root.querySelector(`[data-part="${part}"]`)?.getBoundingClientRect();
  const hud = box('hud'), sheet = box('sheet'), nav = box('nav');
  const wide = !!nav && nav.height > nav.width;
  const px = (n: number | undefined) => Math.max(0, Math.round(n ?? 0));
  return {
    top: px(hud && hud.bottom - all.top),
    right: wide ? px(sheet && all.right - sheet.left) : 0,
    bottom: wide ? 0 : px(all.bottom - Math.min(sheet?.top ?? all.bottom, nav?.top ?? all.bottom)),
    left: wide ? px(nav.right - all.left) : 0,
  };
}
export const sameInsets = (a: Insets, b: Insets): boolean =>
  a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;

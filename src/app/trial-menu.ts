/** Version d'essai seulement (`VITE_START=choix`) : on choisit d'abord où commencer. Chaque départ garde sa propre partie. */
import { t, type Lang } from '../content/i18n.ts';
import { AIRPORTS } from '../content/airports.ts';
import type { AirportId } from '../sim/types.ts';

const STARTS: readonly AirportId[] = ['international', 'hub', 'megahub'];
const FACE: Partial<Record<AirportId, string>> = { international: 'widebody', hub: 'superjumbo', megahub: 'supersonic' };
const STYLE = `
.trial { position: fixed; inset: 0; display: grid; place-content: center; gap: 14px; padding: 20px; background: #8fd273; font: 500 16px/1.4 'Lexend Variable', system-ui, sans-serif; color: #22304f; }
.trial h1 { margin: 0; font-size: 24px; } .trial p { margin: 0 0 6px; max-width: 34ch; }
.trial button { display: flex; align-items: center; gap: 14px; min-height: 64px; padding: 8px 18px; border: 0; box-shadow: 0 4px 0 #d99b1c; background: #ffc93a; color: inherit; font: inherit; font-weight: 700; font-size: 18px; text-align: left; cursor: pointer; }
.trial button:active { transform: translateY(3px); box-shadow: 0 1px 0 #d99b1c; } .trial button:focus-visible { outline: 3px solid #22304f; outline-offset: 3px; }
.trial img { width: 48px; height: 48px; image-rendering: pixelated; }`;

export function choose(base: string, lang: Lang): Promise<AirportId> {
  return new Promise((ok) => {
    const box = document.createElement('main'), style = document.createElement('style'), title = document.createElement('h1'), text = document.createElement('p');
    box.className = 'trial';
    style.textContent = STYLE;
    title.textContent = t(lang, 'trial.title');
    text.textContent = t(lang, 'trial.text');
    box.append(style, title, text, ...STARTS.map((id) => {
      const button = document.createElement('button'), face = document.createElement('img');
      button.type = 'button';
      button.dataset.start = id;
      face.src = `${base}art/icons/${FACE[id]}.png`;
      face.alt = '';
      button.append(face, t(lang, `airport.${AIRPORTS[id].id}`));
      button.addEventListener('click', () => { box.remove(); ok(id); });
      return button;
    }));
    document.body.append(box);
  });
}

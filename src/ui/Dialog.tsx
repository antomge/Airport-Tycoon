/** Fenêtre au centre de l'écran : garde le focus et se ferme avec Échap. App rend le focus ensuite. */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { useEnv } from './env.ts';
import { Icon } from './parts.tsx';

interface DialogProps {
  title: string;
  /** absent : la fenêtre ne se ferme que par ses boutons */
  onClose?: () => void;
  /** montre une croix, pour les fenêtres ouvertes par le joueur */
  cross?: boolean;
  /** s'ouvre sans qu'on l'ait demandé : ignore un toucher destiné à ce qu'il y avait dessous */
  sudden?: boolean;
  art?: ComponentChildren;
  /** les boutons, toujours visibles même si le contenu défile */
  actions?: ComponentChildren;
  children: ComponentChildren;
}

const FOCUSABLE = 'button:not([disabled]), a[href], input, select, [tabindex="0"]';

export function Dialog({ title, onClose, cross, sudden, art, actions, children }: DialogProps) {
  const { tr } = useEnv();
  const card = useRef<HTMLDivElement>(null);
  const opened = useRef(0);

  useLayoutEffect(() => {
    opened.current = performance.now();
    card.current?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && onClose) {
      e.preventDefault();
      onClose();
    }
    if (e.key !== 'Tab' || !card.current) return;
    const stops = [...card.current.querySelectorAll<HTMLElement>(FOCUSABLE)], at = document.activeElement;
    const first = stops[0], last = stops[stops.length - 1];
    if (e.shiftKey ? at === first || at === card.current : at === last) {
      e.preventDefault();
      (e.shiftKey ? last : first)?.focus();
    }
  };
  const onClickCapture = (e: MouseEvent) => {
    if (sudden && performance.now() - opened.current < 350) e.stopPropagation();
  };

  return (
    <div class="modal" onKeyDown={onKeyDown} onClickCapture={onClickCapture}
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div class="card px" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1} ref={card}>
        {art}
        <div class="card-body">
          <h2 id="dialog-title">{title}</h2>
          {children}
        </div>
        {actions && <div class="actions">{actions}</div>}
        {cross && onClose && <button type="button" class="cross" aria-label={tr('close')} onClick={onClose}><i class="px" aria-hidden="true" /></button>}
      </div>
    </div>
  );
}

/** Le décor en haut des fenêtres : un ciel, une piste, et un dessin du jeu. */
export function Art({ sky, icon, party }: { sky: 'day' | 'dusk' | 'night'; icon: string; party?: boolean }) {
  return (
    <div class={`art ${sky}`} aria-hidden="true">
      <i class="cloud a" /><i class="cloud b" /><i class="star" />
      <span class="hero"><Icon name={icon} size={96} /></span>
      {party && <span class="party">{Array.from({ length: 16 }, (_, n) => <i key={n} style={{ '--n': n }} />)}</span>}
    </div>
  );
}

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
  /** millisecondes pendant lesquelles les touchers sont ignorés : ils visaient ce qu'il y avait dessous */
  shield?: number;
  /** occupe presque tout l'écran et garde sa taille quand le contenu change */
  big?: boolean;
  /** sous le titre, et toujours visible même si le contenu défile */
  bar?: ComponentChildren;
  art?: ComponentChildren;
  /** les boutons, toujours visibles même si le contenu défile */
  actions?: ComponentChildren;
  children: ComponentChildren;
}

/** Le second toucher d'un double toucher tombe souvent à côté de la fenêtre qui vient de s'ouvrir, ou sur sa croix : il ne la referme pas. */
const STAY_MS = 500;
const FOCUSABLE = 'button:not([disabled], [tabindex="-1"]), a[href], input, select, [tabindex="0"]';

export function Dialog({ title, onClose, cross, shield = 0, big, bar, art, actions, children }: DialogProps) {
  const { tr } = useEnv();
  const card = useRef<HTMLDivElement>(null);
  const opened = useRef(0);

  useLayoutEffect(() => {
    opened.current = performance.now();
    card.current?.focus({ preventScroll: true });
  }, []);

  /** Le toucher a-t-il eu lieu juste après l'ouverture ? On lit son heure à lui : un téléphone occupé peut le traiter bien plus tard. */
  const early = (e: Event, ms: number) => e.timeStamp - opened.current < ms;
  const leave = (e: MouseEvent) => { if (!early(e, STAY_MS)) onClose?.(); };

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
    // « Immediate » : un toucher à côté de la fenêtre arrive directement ici, et la fermerait
    if (early(e, shield)) return e.stopImmediatePropagation();
    // Un bouton disparaît souvent une fois touché. Sa fiche garde le focus : le clavier et le lecteur d'écran ne sont pas perdus.
    const item = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-card]') : null;
    if (item) setTimeout(() => { if (item.isConnected && !card.current?.contains(document.activeElement)) item.focus({ preventScroll: true }); });
  };

  return (
    <div class="modal" onKeyDown={onKeyDown} onClickCapture={onClickCapture}
      onClick={(e) => { if (e.target === e.currentTarget) leave(e); }}>
      <div class={big ? 'card px big' : 'card px'} role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1} ref={card}>
        {art}
        {bar && <div class="card-bar"><h2 id="dialog-title">{title}</h2>{bar}</div>}
        <div class="card-body">
          {!bar && <h2 id="dialog-title">{title}</h2>}
          {children}
        </div>
        {actions && <div class="actions">{actions}</div>}
        {cross && onClose && <button type="button" class="cross" aria-label={tr('close')} onClick={leave}><i class="px" aria-hidden="true" /></button>}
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

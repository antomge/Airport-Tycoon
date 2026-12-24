import { useEffect, useMemo, useRef } from 'preact/hooks';

export const HOLD_WAIT_MS = 400;
export const HOLD_EVERY_MS = 125;

/**
 * Un bouton qui agit au toucher et se répète quand on le garde enfoncé.
 * Le toucher simple passe par `click`, donc faire défiler la liste en partant du bouton n'achète rien.
 * Après une répétition, le `click` du relâchement est ignoré. `held` : c'est une répétition, pas un nouveau geste.
 */
export function useHold(fire: (held: boolean) => void, repeats: boolean) {
  const live = useRef({ fire, repeats });
  live.current = { fire, repeats };

  const hold = useMemo(() => {
    let wait = 0, every = 0, repeated = false, lastKey = -Infinity;
    const stop = () => {
      window.clearTimeout(wait);
      window.clearInterval(every);
      wait = every = 0;
    };
    const again = () => {
      if (!live.current.repeats) return stop();
      repeated = true;
      live.current.fire(true);
    };
    return {
      stop,
      props: {
        onPointerDown(e: PointerEvent) {
          stop();
          repeated = false;
          if (e.button !== 0 || e.isPrimary === false || !live.current.repeats) return;
          // Au doigt, le navigateur capture le pointeur : sans ça, sortir du bouton ne se verrait pas.
          const el = e.currentTarget as HTMLElement;
          if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
          wait = window.setTimeout(() => {
            again();
            if (live.current.repeats) every = window.setInterval(again, HOLD_EVERY_MS);
          }, HOLD_WAIT_MS);
        },
        onPointerUp: stop,
        onPointerCancel: stop,
        onPointerLeave: stop,
        onBlur: stop,
        onContextMenu(e: Event) { e.preventDefault(); },
        // Entrée gardée enfoncée envoie des clics très rapides : même cadence qu'au doigt.
        onKeyDown(e: KeyboardEvent) {
          if (e.key !== 'Enter' || !e.repeat) return;
          e.preventDefault();
          if (!live.current.repeats || e.timeStamp - lastKey < HOLD_EVERY_MS) return;
          lastKey = e.timeStamp;
          live.current.fire(true);
        },
        onClick(e: MouseEvent) {
          stop();
          // detail 0 : clavier ou lecteur d'écran, jamais la fin d'un appui prolongé
          const ends = repeated && e.detail !== 0;
          repeated = false;
          if (ends) e.stopPropagation();
          else live.current.fire(false);
        },
      },
    };
  }, []);

  useEffect(() => {
    window.addEventListener('blur', hold.stop);
    document.addEventListener('visibilitychange', hold.stop);
    return () => {
      hold.stop();
      window.removeEventListener('blur', hold.stop);
      document.removeEventListener('visibilitychange', hold.stop);
    };
  }, [hold]);

  return hold.props;
}

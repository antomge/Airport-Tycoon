/** Ce que partagent les pages des Objectifs : une fiche, ses étoiles, ce qu'elle rapporte, et des boutons qui ne se touchent pas deux fois. */
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { useEnv } from './env.ts';
import { Icon } from './parts.tsx';
import type { useParty } from './Row.tsx';

/** en dessous, un second toucher sur la même fiche est la fin d'un double toucher */
export const AGAIN_MS = 400;

/**
 * Après un toucher réussi, le bouton a souvent changé de sens sous le doigt : le suivant attend un instant. Les autres fiches, non.
 * On compare les heures des touchers, pas celles de leur traitement : un téléphone occupé peut traiter le second bien plus tard.
 */
export function useOnce(act: () => boolean): (e: Event) => void {
  const last = useRef(-Infinity);
  return (e) => {
    // un toucher ignoré ne doit pas non plus s'entendre : voir App
    if (e.timeStamp - last.current < AGAIN_MS) e.stopPropagation();
    else if (act()) last.current = e.timeStamp;
  };
}

/** Trois étoiles, dont `on` déjà prises. */
export function Stars({ on }: { on: number }) {
  const { trn } = useEnv();
  return (
    <span class="stars"><span class="sr">{trn('award.stars', on, { all: 3 })}</span>
      {[0, 1, 2].map((n) => <i key={n} class="medal" data-on={n < on || undefined} aria-hidden="true" />)}
    </span>
  );
}

/** Où on en est : une barre, et les deux nombres écrits. */
export function Progress({ part, tally }: { part: number; tally: string }) {
  return (
    <>
      <span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${part})` }} /></span>
      <span class="tally">{tally}</span>
    </>
  );
}
/** la barre avance par petits pas : elle n'est pas réécrite à chaque battement */
export const step = (part: number): number => Math.floor(Math.min(1, Math.max(0, part)) * 200) / 200;

/** Des Miles à gagner plus tard : un simple rappel, pas un bouton. */
export function Worth({ miles }: { miles: number }) {
  const { trn } = useEnv();
  return <span class="worth"><Icon name="miles" /><b aria-hidden="true">+{miles}</b><span class="sr">+{trn('miles.n', miles)}</span></span>;
}

export function Claim({ id, miles, what, onClaim }: { id: string; miles: number; what: string; onClaim(e: Event): void }) {
  const { tr, trn } = useEnv();
  return (
    <button type="button" class="btn px miles claim" data-claim={id} onClick={onClaim}>
      <b>{tr('goals.claim')}</b>{' '}<small>+{trn('miles.n', miles)}</small><span class="sr"> {what}</span>
    </button>
  );
}

interface ItemProps {
  id: string;
  icon: string;
  party: ReturnType<typeof useParty>;
  /** sous l'image */
  under?: ComponentChildren;
  ready?: boolean;
  /** à droite : un bouton, ou ce qu'on gagnera */
  side: ComponentChildren;
  children: ComponentChildren;
}
export function Item({ id, icon, party: { cheer, bumps }, under, ready, side, children }: ItemProps) {
  return (
    <li class="item" tabIndex={-1} data-card={id} data-ready={ready || undefined}>
      {cheer && <span key={`lit${bumps}`} class="lit" />}
      <span class="item-tile"><span class="tile px"><span key={bumps} class={bumps ? 'bump' : ''}><Icon name={icon} size={48} /></span></span>{under}</span>
      <span class="info">{children}</span>
      <span class="side">{side}</span>
      {cheer && <span key={bumps} class="cheer px" aria-hidden="true">{cheer.text}</span>}
    </li>
  );
}

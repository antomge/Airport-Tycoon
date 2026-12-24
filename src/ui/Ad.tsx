/** Le bouton « pub » : toujours la même couleur et la même pellicule, et jamais rien d'autre dessous. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Reward } from '../app/ads.ts';
import type { Key } from '../content/i18n.ts';
import { useEnv } from './env.ts';
import { Icon } from './parts.tsx';

export interface AdTurn {
  waiting: boolean;
  /** pourquoi il n'y a pas eu de bonus, la dernière fois */
  trouble: Key | null;
  start(): void;
}

/** Demande une pub, attend, et dit ce qui s'est passé. Le bonus, lui, est déjà donné : voir src/app/ads.ts. */
export function useAd(reward: Reward, onWon: (cash: number) => void): AdTurn {
  const { ads, tr, say, sound } = useEnv(), [waiting, setWaiting] = useState(false), [trouble, setTrouble] = useState<Key | null>(null), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  return {
    waiting, trouble,
    start() {
      if (waiting || !ads) return;
      setWaiting(true);
      setTrouble(null);
      say(tr('ad.wait'));
      void ads.earn(reward, () => alive.current && !document.hidden).then(({ end, cash }) => {
        if (end === 'seen') sound('reward');
        if (!alive.current) return;
        setWaiting(false);
        if (end === 'seen') return onWon(cash);
        const why = end === 'left' ? 'ad.left' : 'ad.none';
        setTrouble(why);
        say(tr(why));
      });
    },
  };
}

interface AdButtonProps { id: Reward; turn: AdTurn; label: string; wide?: boolean; off?: boolean; onOff?(): void; children: ComponentChildren }
export function AdButton({ id, turn, label, wide, off, onOff, children }: AdButtonProps) {
  const { tr } = useEnv();
  return (
    <button type="button" class={`btn px ad${wide ? ' wide' : ''}`} data-ad={id} aria-disabled={off || turn.waiting || undefined} onClick={() => (off ? onOff?.() : turn.start())}>
      <span class="sr">{tr('ad.label', { what: label })}</span>
      <span class="ad-in" aria-hidden="true"><Icon name="ad" />{turn.waiting && wide ? <b>{tr('ad.wait')}</b> : turn.waiting ? <b>…</b> : <span>{children}</span>}</span>
    </button>
  );
}

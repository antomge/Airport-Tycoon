/** La petite action en cours : un cadeau posé sur la carte, à prendre ou à laisser passer. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { EVENTS, RUSH_BOOST } from '../content/events.ts';
import { autoOn, eventCash } from '../sim/index.ts';
import type { EventKind } from '../sim/types.ts';
import { useEnv, useShown } from './env.ts';
import { brief } from './format.ts';
import { Icon } from './parts.tsx';

/** durée de la confirmation du gain */
const WON_MS = 1800;
/** une action partie s'efface en douceur, et retient le toucher arrivé juste trop tard */
const LEAVE_MS = 250;

interface Gift { kind: EventKind; gift: string }

export function Action({ remote, busy }: { remote: { collect(): void }; busy: boolean }) {
  const { store, lang, tr, say, sound } = useEnv();
  const giftOf = (kind: EventKind, cash: number) => {
    const { rush } = EVENTS[kind];
    return rush ? tr('event.double', { n: RUSH_BOOST, time: rush }) : `+${brief(cash, lang)}`;
  };
  const { kind, gift, sec } = useShown(store, ({ state }) => {
    const kind = state.event?.kind ?? null;
    return { kind, gift: kind ? giftOf(kind, eventCash(state, kind)) : '', sec: Math.ceil(state.event?.left ?? 0) };
  })!;
  const [won, setWon] = useState<Gift | null>(null), [gone, setGone] = useState<Gift | null>(null);
  const last = useRef<Gift | null>(null), told = useRef(false);

  const take = () => {
    const done = busy ? null : store.collect();
    if (!done) return;
    sound(done.kind);
    const next = { kind: done.kind, gift: giftOf(done.kind, done.cash) };
    last.current = null;
    setWon(next);
    say(`${tr(`event.done.${next.kind}`)} ${next.gift}`);
  };
  remote.collect = take;

  useLayoutEffect(() => {
    if (!kind && last.current) setGone(last.current);
    last.current = kind && { kind, gift };
  }, [kind, gift]);
  useEffect(() => {
    if (!won && !gone) return;
    const timer = setTimeout(() => { setWon(null); setGone(null); }, won ? WON_MS : LEAVE_MS);
    return () => clearTimeout(timer);
  }, [won, gone]);
  useEffect(() => {
    if (!kind) told.current = false;
    else if (!busy && !told.current) {
      told.current = true;
      // le pilote la fera tout seul un peu plus tard : le redire toutes les minutes n'apprendrait rien
      if (!autoOn(store.get().state, 'chores')) say(tr('event.say', { name: tr(`event.${kind}`), gift }));
    }
  }, [kind, busy]);

  if (busy) return null;
  const face = (g: Gift, text: string) => (
    <>
      <Icon name={`event-${g.kind}`} />
      <span class="act-text"><span>{text}</span>{' '}<b>{g.gift}</b></span>
    </>
  );
  if (won) return <p class="act won px" key="won" aria-hidden="true">{face(won, tr(`event.done.${won.kind}`))}</p>;
  if (kind) {
    return (
      <button type="button" class="act btn px" key="act" data-action={kind} onClick={take}>
        {face({ kind, gift }, tr(`event.${kind}`))}
        {/* la barre vise la fin de la seconde en cours : le style fait glisser entre deux écritures */}
        <span class="time" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(1, (sec - 1) / EVENTS[kind].stays)})` }} /></span>
      </button>
    );
  }
  return gone && <p class="act btn px gone" key="gone" aria-hidden="true">{face(gone, tr(`event.${gone.kind}`))}<span class="time"><i style={{ transform: 'scaleX(0)' }} /></span></p>;
}

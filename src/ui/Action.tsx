/** La petite action en cours : un cadeau posé sur la carte, à prendre ou à laisser passer. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { EVENTS, HELP_SHARE, RUSH_BOOST } from '../content/events.ts';
import { TEAM } from '../content/team.ts';
import { autoOn, eventCash, helped } from '../sim/index.ts';
import type { EventKind, GameState } from '../sim/types.ts';
import { useEnv, useShown } from './env.ts';
import { brief } from './format.ts';
import { Icon } from './parts.tsx';

/** durée de la confirmation du gain */
const WON_MS = 1800;
/** celle d'un responsable reste plus longtemps : le joueur ne l'attendait pas */
const HELP_MS = 3200;
/** une action partie s'efface en douceur, et retient le toucher arrivé juste trop tard */
const LEAVE_MS = 250;

/** `help` : rattrapée par le responsable, le joueur l'a laissée passer */
interface Gift { kind: EventKind; gift: string; help?: boolean }
const doneText = ({ kind, help }: Gift) => `event.${help ? 'help' : 'done'}.${kind}` as const;

export function Action({ remote, busy }: { remote: { collect(): void }; busy: boolean }) {
  const { store, lang, tr, say, sound } = useEnv();
  const giftOf = (kind: EventKind, cash: number, share = 1) => {
    const rush = Math.round(EVENTS[kind].rush * share);
    return rush ? tr('event.double', { n: RUSH_BOOST, time: rush }) : `+${brief(cash, lang)}`;
  };
  const { kind, gift, sec } = useShown(store, ({ state }) => {
    const kind = state.event?.kind ?? null;
    return { kind, gift: kind ? giftOf(kind, eventCash(state, kind)) : '', sec: Math.ceil(state.event?.left ?? 0) };
  })!;
  const [won, setWon] = useState<Gift | null>(null), [gone, setGone] = useState<Gift | null>(null);
  const last = useRef<Gift | null>(null), seen = useRef<GameState | null>(null), told = useRef(false);
  const confirm = (next: Gift) => { setWon(next); say(`${tr(doneText(next))} ${next.gift}`); };

  const take = () => {
    const done = busy ? null : store.collect();
    if (!done) return;
    sound(done.kind);
    last.current = null;
    confirm({ kind: done.kind, gift: giftOf(done.kind, done.cash) });
  };
  remote.collect = take;

  useLayoutEffect(() => {
    const { state } = store.get(), help = !kind && last.current && !busy && seen.current ? helped(seen.current, state) : null;
    if (help) confirm({ kind: help.kind, gift: giftOf(help.kind, help.cash, HELP_SHARE), help: true });
    else if (!kind && last.current) setGone(last.current);
    last.current = kind && { kind, gift };
    seen.current = state;
  }, [kind, gift]);
  useEffect(() => {
    if (!won && !gone) return;
    const timer = setTimeout(() => { setWon(null); setGone(null); }, won ? (won.help ? HELP_MS : WON_MS) : LEAVE_MS);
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
      <Icon name={g.help ? `team-${Object.values(TEAM).find((t) => t.helps === g.kind)!.id}` : `event-${g.kind}`} />
      <span class="act-text"><span>{text}</span>{' '}<b>{g.gift}</b></span>
    </>
  );
  if (won) return <p class="act won px" key="won" aria-hidden="true">{face(won, tr(doneText(won)))}</p>;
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

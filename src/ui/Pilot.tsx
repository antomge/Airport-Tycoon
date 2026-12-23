/** Le pilote automatique : sa carte dans l'onglet Envol, sa fenêtre de réglage, et le repère qui dit qu'il travaille. */
import { useEffect } from 'preact/hooks';
import { AUTOS, autoOn, autoOpen, canMove, takeOffHold } from '../sim/index.ts';
import type { AutoId, GameState } from '../sim/types.ts';
import { Dialog } from './Dialog.tsx';
import { useEnv, useShown } from './env.ts';
import { tally } from './format.ts';
import { Icon, Switch } from './parts.tsx';
import { autoCount, autoWings } from './pilot.ts';
import { Progress, step, useOnce } from './reward.tsx';

export function PilotCard({ onOpen }: { onOpen(): void }) {
  const { store, lang, tr, trn } = useEnv(), { open, on } = useShown(store, (v) => autoCount(v.state))!;
  const first = autoWings('build');
  return (
    <button type="button" class="auto-card px" data-guide="auto" onClick={onOpen}>
      <Icon name="autopilot" />
      <span><b>{tr('auto.title')}</b><small>{!open ? trn('auto.first', first, { n: tally(first, lang) }) : on ? trn('auto.on', on, { all: open }) : tr('auto.off')}</small></span>
      <i class="to-right" aria-hidden="true" />
    </button>
  );
}

export function PilotScreen({ onClose }: { onClose(): void }) {
  const { tr } = useEnv();
  return (
    <Dialog title={tr('auto.title')} onClose={onClose} cross>
      <p>{tr('auto.text')}</p>
      <ul class="autos">{AUTOS.map((id) => <Job key={id} id={id} />)}</ul>
      <p class="aside">{tr('auto.rule')}</p>
    </Dialog>
  );
}

/** S'envolerait-il aussitôt ? L'aéroport suivant tout proche ne le retient que s'il sait y déménager. */
function soon(s: GameState): boolean {
  const hold = takeOffHold(s);
  return hold === null || (hold === 'next' && !autoOn(s, 'move'));
}

/** Une tâche : un interrupteur, ou les Ailes qui manquent encore. */
function Job({ id }: { id: AutoId }) {
  const { store, lang, tr, trn, sound } = useEnv(), needs = autoWings(id);
  const { open, on, now, wings, part } = useShown(store, ({ state }) => ({
    open: autoOpen(state, id), on: autoOn(state, id), wings: tally(state.wings, lang), part: step(state.wings / needs),
    // l'allumer agirait aussitôt : ce n'est pas une surprise à faire
    now: id === 'move' ? canMove(state) : id === 'fly' && soon(state),
  }))!;
  const flip = useOnce(() => {
    if (!store.setAuto(id, !on)) return false;
    sound('switch');
    return true;
  });
  const what = now && !on && (id === 'move' || id === 'fly') ? tr(`auto.now.${id}`) : tr(`auto.do.${id}`);
  return (
    <li data-auto={id} data-shut={!open || undefined}>
      {open ? <Switch icon={`auto-${id}`} on={on} label={tr(`auto.${id}`)} text={what} onPress={flip} /> : (
        <div class="switch">
          <span class="tile px"><Icon name={`auto-${id}`} size={48} /><i class="padlock" aria-hidden="true" /></span>
          <span class="switch-text">
            <b>{tr(`auto.${id}`)}</b><small>{tr(`auto.do.${id}`)}</small>
            <span class="sr">{trn('auto.needs', needs, { n: tally(needs, lang) })}. </span>
            <span class="track-line"><Progress part={part} tally={trn('auto.progress', needs, { have: wings, n: tally(needs, lang) })} /></span>
          </span>
        </div>
      )}
    </li>
  );
}

/** Ce que le pilote vient de faire : un déménagement, ou un Envol. */
export interface PilotNews { text: string; value: string; n: number }
const NEWS_MS = 6000;

/** Le repère, sous le bandeau. Il s'élargit un instant pour dire où le pilote nous a emmenés, puis se tait. */
export function PilotMark({ news, busy, onDone, onOpen }: { news: PilotNews | null; busy: boolean; onDone(): void; onOpen(): void }) {
  const { store, tr } = useEnv(), { on } = useShown(store, (v) => ({ on: autoCount(v.state).on > 0 }))!;
  // une fenêtre ouverte le cache : il attend qu'elle se ferme
  useEffect(() => {
    if (!news || busy) return;
    const timer = setTimeout(onDone, NEWS_MS);
    return () => clearTimeout(timer);
  }, [news, busy]);
  if (!on) return null;
  return (
    <button type="button" class="pill px auto-mark" data-news={!!news || undefined} aria-label={tr('auto.markLabel')} onClick={onOpen}>
      <Icon name="autopilot" />
      {news ? <span class="auto-news" key={news.n}><small>{news.text}</small><b>{news.value}</b></span> : <small>{tr('auto.mark')}</small>}
    </button>
  );
}

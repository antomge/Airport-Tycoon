/** Le panneau des fiches : phrase d'aide, quantité par achat, puis la liste. */
import type { RefObject } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { AIRPORTS } from '../content/airports.ts';
import { TEAM } from '../content/team.ts';
import { elementOf, isTeam, savingFor, secondsToEarn } from '../sim/index.ts';
import type { ElementId, GameState, Qty, TeamId } from '../sim/types.ts';
import { count, countdown } from './format.ts';
import { useEnv, useShown } from './env.ts';
import { Icon } from './parts.tsx';
import { nextUp } from './gain.ts';
import { CALM_MS, PAIR_LETTERS, TELL_SEC, tends } from './pilot.ts';
import { Row, type Was } from './Row.tsx';
import { TAB_OF, isListTab, isLocked, type ListTab, type TabId } from './tabs.ts';
import { TeamRow } from './TeamRow.tsx';
import { WING_BONUS } from '../content/envol.ts';
import { Flight } from './Flight.tsx';

export interface Picked { id: ElementId; n: number; fromMap: boolean }

interface SheetProps {
  tab: TabId;
  pick: Picked | null;
  list: RefObject<HTMLUListElement | null>;
  onPick(id: ElementId): void;
  onShow(id: ElementId): void;
  onBought(id: ElementId, before: number, after: number, was: Was): void;
  /** le joueur veut s'envoler : il reste à confirmer */
  onFly(): void;
  /** ouvre les réglages du pilote automatique */
  onPilot(): void;
}

export function Sheet({ tab, pick, list, onPick, onShow, onBought, onFly, onPilot }: SheetProps) {
  // la quantité est lue ici pour que même une fiche au ralenti la suive aussitôt : son bouton doit annoncer ce qu'il achète
  const { store, airport, tr } = useEnv(), { locked, tended, life } = useShown(store, (v) => ({ locked: isLocked(tab, v.state), tended: tends(v.state, tab), life: v.state.stats.takeoffs, qty: v.qty }))!;
  return (
    <section class="sheet" data-part="sheet" id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      <div class="sheet-in" key={`${life}-${airport}-${tab}`}>
        {isListTab(tab) ? (
          <>
            <div class="sheet-head">
              <h2>{tr(`tab.${tab}`)}</h2>
              {tended ? <PilotHint onPilot={onPilot} /> : <Hint tab={tab} onShow={onShow} />}
              <QtyPicker />
            </div>
            <ul class="list" ref={list}>
              {AIRPORTS[airport].elements.filter((e) => TAB_OF[e.family] === tab).map((e) => (
                <Row key={e.id} def={e} tended={tended} open={pick?.id === e.id} lit={pick?.id === e.id && pick.fromMap ? pick.n : 0}
                  onPick={() => onPick(e.id)} onBought={(before, after, was) => onBought(e.id, before, after, was)} />
              ))}
            </ul>
            <Stats />
          </>
        ) : locked ? <Locked tab={tab} /> : tab === 'flight' ? <Flight onFly={onFly} onPilot={onPilot} /> : <Team tended={tended} onPilot={onPilot} />}
      </div>
    </section>
  );
}

/** Un responsable se recrute un niveau à la fois : pas de quantité à choisir. */
function Team({ tended, onPilot }: { tended: boolean; onPilot(): void }) {
  const { tr } = useEnv(), [open, setOpen] = useState<TeamId | null>(null);
  return (
    <>
      <div class="sheet-head">
        <h2>{tr('tab.team')}</h2>
        {tended ? <PilotHint onPilot={onPilot} /> : <p class="hint">{tr('hint.team')}</p>}
      </div>
      <ul class="list">
        {Object.values(TEAM).map(({ id }) => <TeamRow key={id} id={id} tended={tended} open={open === id} onPick={() => setOpen(open === id ? null : id)} />)}
      </ul>
      <Stats />
    </>
  );
}

/**
 * Le pilote achète ici : le conseil du moment changerait sans arrêt. Une phrase fixe le remplace, et mène à ses réglages.
 * Quand il économise un moment pour un gros lot, elle dit lequel : sinon, il a l'air arrêté.
 */
function PilotHint({ onPilot }: { onPilot(): void }) {
  const { store, airport, tr, shortOf } = useEnv(), told = useRef('');
  const wait = useShown(store, ({ state }) => {
    if (state.airport !== airport) return null;
    const deal = savingFor(state), lot = deal ? deal.buys.join() : '', sec = deal ? secondsToEarn(state, deal.cost - state.cash) : 0;
    // annoncée, une attente le reste jusqu'à l'achat
    told.current = lot === told.current || sec >= TELL_SEC ? lot : '';
    return deal && told.current ? { what: lotName(state, deal.buys), time: countdown(sec), part: Math.floor((state.cash / deal.cost) * 100) / 100 } : { what: '' };
  }, CALM_MS);

  /** Un élément et le niveau visé, deux noms s'ils tiennent, sinon leur nombre. */
  function lotName({ levels }: GameState, buys: [ElementId | TeamId, number][]): string {
    const names = buys.map(([id]) => (isTeam(id) ? tr(`team.${id}`) : shortOf(id))), [name = '', other = ''] = names, [id, n] = buys[0]!;
    // un responsable monte toujours d'un seul niveau, et son titre est long
    if (buys.length === 1) return isTeam(id) || !levels[id] ? name : tr('hint.saveLevel', { name, level: levels[id] + n });
    if (buys.length === 2 && name.length + other.length <= PAIR_LETTERS) return tr('hint.saveBoth', { name, other });
    return tr(buys.every(([id]) => !isTeam(id) && TAB_OF[elementOf(store.get().state, id).family] === 'services') ? 'hint.saveServices' : 'hint.saveMany', { n: buys.length });
  }

  return (
    <button type="button" class="hint auto-hint" onClick={onPilot}>
      <Icon name="autopilot" />
      {wait?.what ? (
        <span class="saving">
          <small>{tr('hint.save', { time: wait.time! })}</small>{' '}
          <b>{wait.what}</b>
          <span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${wait.part})` }} /></span>
        </span>
      ) : <span>{tr('hint.auto')}</span>}
    </button>
  );
}

/** Une phrase courte. Dans les services, elle dit toujours ce qui fera gagner plus, et la toucher y conduit. */
function Hint({ tab, onShow }: { tab: ListTab; onShow(id: ElementId): void }) {
  const { store, airport, tr, shortOf } = useEnv();
  const { slow, next, other, n, home, planes } = useShown(store, (v) => {
    if (v.state.airport !== airport) return null;
    const steps = nextUp(v), [next, other] = steps, last = steps.at(-1), tabOf = (id?: ElementId) => id && TAB_OF[elementOf(v.state, id).family];
    return { slow: v.alert, next, other, n: steps.length, home: tabOf(next), planes: tabOf(last) === 'planes' };
  }) ?? {};
  if (slow && (tab === 'services' || tab === home)) {
    return (
      <button type="button" class="hint slow-hint" onClick={() => onShow(slow)}>
        <i class="px" aria-hidden="true">!</i>
        <span>{tr(home === 'planes' ? 'hint.slowPlane' : 'hint.slowService')}<span class="sr"> {tr('hint.show')}</span></span>
      </button>
    );
  }
  if (tab === 'services' && next && n) {
    const name = shortOf(next);
    return (
      <button type="button" class="hint next" data-guide="next" onClick={() => onShow(next)}>
        <i class="px go" aria-hidden="true" />
        <span>{n === 1 ? tr(planes ? 'hint.planesNext' : 'hint.next', { name })
          : n === 2 ? (planes || !other ? tr('hint.bothPlanes', { name }) : tr('hint.both', { name, other: shortOf(other) }))
            : tr(planes ? 'hint.allPlanes' : 'hint.all', { n: planes ? n - 1 : n })}</span>
      </button>
    );
  }
  return <p class="hint">{tr(tab === 'shops' ? 'hint.shops' : 'hint.planes')}</p>;
}

const QTYS: readonly Qty[] = [1, 10, 'max'];
function QtyPicker() {
  const { store, tr } = useEnv(), { qty } = useShown(store, (v) => ({ qty: v.qty }))!;
  return (
    <div class="qty px" role="group" aria-label={tr('qty.label')}>
      {QTYS.map((q) => (
        <button key={q} type="button" aria-pressed={qty === q} onClick={() => store.setQty(q)}>
          <span class="px">{q === 'max' ? tr('qty.max') : `×${q}`}</span>
        </button>
      ))}
    </div>
  );
}

/** Le bas de la colonne, sur grand écran seulement. Une fois par seconde suffit. */
function Stats() {
  const { store, lang, tr } = useEnv();
  const s = useShown(store, ({ state, flow }) => ({
    out: count(flow.departures, lang), back: count(flow.arrivals, lang), pax: count(Math.floor(state.pax), lang), flights: count(Math.floor(state.flights), lang),
  }), 1000)!;
  return (
    <div class="stats">
      <h3>{tr('stats.title')}</h3>
      <dl>
        <div><dt>{tr('stats.departures')}</dt><dd>{tr('row.perMin', { n: s.out })}</dd></div>
        <div><dt>{tr('stats.arrivals')}</dt><dd>{tr('row.perMin', { n: s.back })}</dd></div>
        <div><dt>{tr('stats.pax')}</dt><dd>{s.pax}</dd></div>
        <div><dt>{tr('stats.flights')}</dt><dd>{s.flights}</dd></div>
      </dl>
    </div>
  );
}

/** Ce qu'on trouvera ici plus tard, et à partir d'où. */
function Locked({ tab }: { tab: 'team' | 'flight' }) {
  const { store, tr } = useEnv(), from = Object.values(AIRPORTS).find((a) => (tab === 'team' ? a.team : a.takeOff))!;
  // après un Envol, les Ailes offrent déjà une équipe : elle travaille avant de pouvoir progresser
  const { hired } = useShown(store, ({ state }) => ({ hired: Object.values(state.team).some((level) => level > 0) }))!;
  return (
    <div class="locked">
      <span class="tile px"><Icon name={tab} size={48} /></span>
      <div>
        <h2>{tr(`${tab}.title`)}</h2>
        <span class="tag px"><i class="padlock" aria-hidden="true" />{tr('locked.from', { name: tr(`the.${from.id}`) })}</span>
      </div>
      <p>{tab === 'team' ? tr(hired ? 'team.ready' : 'team.text') : tr('flight.text', { n: Math.round(WING_BONUS * 100) })}</p>
    </div>
  );
}

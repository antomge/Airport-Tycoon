/** Le panneau des fiches : phrase d'aide, quantité par achat, puis la liste. */
import type { RefObject } from 'preact';
import { AIRPORTS } from '../content/airports.ts';
import { elementOf } from '../sim/index.ts';
import type { ElementId, Qty } from '../sim/types.ts';
import { count } from './format.ts';
import { useEnv, useShown } from './env.ts';
import { Icon } from './parts.tsx';
import { Row } from './Row.tsx';
import { TAB_OF, isListTab, type ListTab, type TabId } from './tabs.ts';

export interface Picked { id: ElementId; n: number; fromMap: boolean }

interface SheetProps {
  tab: TabId;
  pick: Picked | null;
  list: RefObject<HTMLUListElement | null>;
  onPick(id: ElementId): void;
  onShow(id: ElementId): void;
  onBought(id: ElementId, before: number, after: number, wasSlow: boolean): void;
}

export function Sheet({ tab, pick, list, onPick, onShow, onBought }: SheetProps) {
  const { airport, tr } = useEnv();
  return (
    <section class="sheet" data-part="sheet" id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      <div class="sheet-in" key={`${airport}-${tab}`}>
        {isListTab(tab) ? (
          <>
            <div class="sheet-head">
              <h2>{tr(`tab.${tab}`)}</h2>
              <Hint tab={tab} onShow={onShow} />
              <QtyPicker />
            </div>
            <ul class="list" ref={list}>
              {AIRPORTS[airport].elements.filter((e) => TAB_OF[e.family] === tab).map((e) => (
                <Row key={e.id} def={e} open={pick?.id === e.id} lit={pick?.id === e.id && pick.fromMap ? pick.n : 0}
                  onPick={() => onPick(e.id)} onBought={(before, after, wasSlow) => onBought(e.id, before, after, wasSlow)} />
              ))}
            </ul>
            <Stats />
          </>
        ) : <Locked tab={tab} />}
      </div>
    </section>
  );
}

/** Une phrase courte. Un goulot : la toucher y conduit. Aucun : on le dit aussi, c'est une bonne nouvelle. */
function Hint({ tab, onShow }: { tab: ListTab; onShow(id: ElementId): void }) {
  const { store, tr } = useEnv();
  const { slow, home, plane } = useShown(store, ({ state, flow, alert }) => {
    const slow = alert ?? flow.bottleneck, home = slow && TAB_OF[elementOf(state, slow).family];
    return { slow: alert, home, plane: home === 'planes' ? slow : null };
  })!;
  if (slow && (tab === 'services' || tab === home)) {
    return (
      <button type="button" class="hint slow-hint" onClick={() => onShow(slow)}>
        <i class="px" aria-hidden="true">!</i>
        <span>{tr(home === 'planes' ? 'hint.slowPlane' : 'hint.slowService')}<span class="sr"> {tr('hint.show')}</span></span>
      </button>
    );
  }
  // Aucun service ne rapporte tant que les avions sont pleins : on indique où aller, sans alerte.
  if (tab === 'services' && plane) {
    return <button type="button" class="hint" onClick={() => onShow(plane)}><i class="px ok" aria-hidden="true" /><span>{tr('hint.planesNext')}</span></button>;
  }
  if (tab === 'services') return <p class="hint"><i class="px ok" aria-hidden="true" />{tr('hint.flowing')}</p>;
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

function Locked({ tab }: { tab: 'team' | 'flight' }) {
  const { tr } = useEnv();
  return (
    <div class="locked">
      <span class="tile px"><Icon name={tab} size={48} /></span>
      <div>
        <h2>{tr(`${tab}.title`)}</h2>
        <span class="tag px"><i class="padlock" aria-hidden="true" />{tr('locked.tag')}</span>
      </div>
      <p>{tr(`${tab}.text`)}</p>
    </div>
  );
}

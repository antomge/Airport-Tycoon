/** Une fiche : un service, une boutique ou un avion, et son bouton d'achat. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../app/types.ts';
import { t, type Lang } from '../content/i18n.ts';
import { computeFlow, costOf, countFor, gainOf, milestone, nextMilestone } from '../sim/index.ts';
import type { ElementDef, GameState } from '../sim/types.ts';
import { count, price, rate } from './format.ts';
import { useEnv, useShown } from './env.ts';
import { useHold } from './hold.ts';
import { Icon } from './parts.tsx';

/** durée d'affichage de « ×2 ! » et « Ouvert ! » */
const CHEER_MS = 1400;

/** Ce que l'achat apporte. Un service qui ne limite rien ne rapporte pas tout de suite : on montre la place qu'il gagne. */
function benefit(state: GameState, { id, family }: ElementDef, level: number, n: number, lang: Lang): string {
  const gain = gainOf(state, id, n);
  if (family !== 'service' || level === 0 || gain >= 0.01) return rate(gain, lang, level > 0);
  const capacity = (l: number) => computeFlow({ ...state, levels: { ...state.levels, [id]: l } }).capacity[id] ?? 0;
  return `+${t(lang, 'row.perMin', { n: count(capacity(level + n) - capacity(level), lang, true) })}`;
}

/** Tout ce que la fiche montre, déjà arrondi : tant que rien de ceci ne change, elle n'est pas redessinée. */
function shownOf({ state, flow, alert, qty }: View, def: ElementDef, lang: Lang) {
  const { id, family } = def;
  const level = state.levels[id] ?? 0, n = countFor(state, id, qty), cost = costOf(state, id, n), can = state.cash >= cost;
  return {
    level, n, can, slow: alert === id, cost: price(cost, lang), gain: benefit(state, def, level, n, lang),
    does: family === 'service' ? count(flow.capacity[id] ?? 0, lang) : rate(flow.byElement[id] ?? 0, lang),
    /** part du prix déjà en caisse, par pas de 5 % */
    part: can ? 100 : Math.floor((state.cash / cost) * 20) * 5,
  };
}

interface RowProps {
  def: ElementDef;
  /** fiche dépliée */
  open: boolean;
  /** change quand la carte désigne cette fiche : relance l'éclat */
  lit: number;
  onPick(): void;
  /** après un achat réussi */
  onBought(before: number, after: number, wasSlow: boolean): void;
}

export function Row({ def, open, lit, onPick, onBought }: RowProps) {
  const { store, airport, lang, tr, nameOf } = useEnv();
  const { id } = def, shown = useShown(store, (v) => (v.state.airport === airport ? shownOf(v, def, lang) : null));
  const [cheer, setCheer] = useState<{ text: string; n: number } | null>(null);
  const [bumps, setBumps] = useState(0);

  useEffect(() => {
    if (!cheer) return;
    const timer = setTimeout(() => setCheer(null), CHEER_MS);
    return () => clearTimeout(timer);
  }, [cheer]);
  if (!shown) return null;

  const { level, slow } = shown, next = nextMilestone(level);
  const does = def.family === 'service' ? tr('row.perMin', { n: shown.does }) : shown.does;
  const bought = (before: number, after: number, wasSlow: boolean) => {
    setBumps((n) => n + 1);
    const boost = 2 ** (milestone(after) - milestone(before));
    if (before === 0) setCheer({ text: tr('row.new'), n: after });
    else if (boost > 1) setCheer({ text: tr('row.boost', { n: boost }), n: after });
    else if (wasSlow && store.get().alert !== id) setCheer({ text: tr('row.freed'), n: after });
    onBought(before, after, wasSlow);
  };

  return (
    <li class="row" data-row={id} data-slow={slow || undefined} data-new={level === 0 || undefined} data-open={open || undefined}>
      {cheer ? <span key={`cheer${cheer.n}`} class="lit" /> : lit > 0 && <span key={lit} class="lit" />}
      <button type="button" class="row-main" aria-expanded={open} onClick={onPick}>
        <span class="tile px"><span key={bumps} class={bumps ? 'bump' : ''}><Icon name={id} size={48} /></span></span>
        <span class="info">
          <b class="name">{nameOf(id)}</b>
          {level === 0 ? (
            <>
              <span class="about">{tr(`about.${id}`)}</span>
              <span class="meta gain">{shown.gain}</span>
            </>
          ) : (
            <>
              <span class={does.length + String(level).length > 14 ? 'meta tight' : 'meta'}>
                <span>{tr('row.level', { level })} · </span><span>{does}</span>
                {slow && <span class="sr">, {tr('row.slow')}</span>}
              </span>
              <span class="track-line">
                <span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${level / next})` }} /></span>
                <span class="to" aria-hidden="true">{level}/{next}</span>
                <span class="sr">{tr('row.next', { level: next })}</span>
              </span>
            </>
          )}
        </span>
      </button>
      <span class="buy-spot">
        <BuyButton def={def} shown={shown} onBought={bought} />
        {slow && <span class="slow px" data-guide="slow" aria-hidden="true"><i>!</i>{tr('row.slow')}</span>}
      </span>
      {level > 0 && <p class="more">{tr(`about.${id}`)} {tr('row.next', { level: next })}</p>}
      {cheer && <span key={cheer.n} class="cheer px" aria-hidden="true">{cheer.text}</span>}
    </li>
  );
}

interface BuyProps { def: ElementDef; shown: ReturnType<typeof shownOf>; onBought: RowProps['onBought'] }

function BuyButton({ def: { id }, shown: { level, n, can, cost, gain, part }, onBought }: BuyProps) {
  const { store, lang, tr, nameOf, say } = useEnv();
  const button = useRef<HTMLButtonElement>(null), fresh = level === 0;

  const fire = () => {
    const { state, alert, qty } = store.get(), before = state.levels[id] ?? 0;
    if (store.buy(id)) return onBought(before, store.get().state.levels[id] ?? 0, alert === id);
    const missing = costOf(state, id, countFor(state, id, qty)) - state.cash;
    if (missing > 0) say(tr('buy.missing', { cash: price(missing, lang) }));
    const el = button.current;
    if (el && !el.dataset.no) {
      el.dataset.no = '1';
      setTimeout(() => { delete el.dataset.no; }, 300);
    }
  };
  const hold = useHold(fire, !fresh);

  return (
    <button {...hold} ref={button} type="button" class="buy btn px sun" aria-disabled={!can} data-guide={`buy-${id}`}
      style={{ '--part': `${part}%` }}>
      <span class="sr">{tr(fresh ? 'buy.openLabel' : 'buy.upLabel', { name: nameOf(id) })}{' '}</span>
      {fresh ? <b>{tr('buy.open')}</b> : <b>{cost}</b>}{' '}
      {fresh ? <small>{cost}</small> : (
        <small class={gain.length + String(n).length > 12 ? 'tight' : ''}>{n > 1 && <><em>×{n}</em>{' '}</>}{gain}</small>
      )}
    </button>
  );
}

/** Une fiche : un service, une boutique ou un avion, et son bouton d'achat. Son cadre sert aussi à l'équipe (TeamRow). */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../app/types.ts';
import { t, type Lang } from '../content/i18n.ts';
import { blockersOf, costOf, countFor, elementOf, gainOf, milestone, nextMilestone } from '../sim/index.ts';
import type { ElementDef } from '../sim/types.ts';
import { count, price, rate } from './format.ts';
import { useEnv, useShown } from './env.ts';
import { NOTHING, gainTogether, nextUp } from './gain.ts';
import { useHold } from './hold.ts';
import { Icon } from './parts.tsx';
import { CALM_MS } from './pilot.ts';

/** durée d'affichage de « ×2 ! » et « Ouvert ! » */
const CHEER_MS = 1400;

/** Ce que tout bouton d'achat annonce : un prix, et un gain en $/s même quand il est nul. */
export interface Offer {
  level: number;
  /** niveaux achetés d'un coup */
  n: number;
  can: boolean;
  cost: string;
  gain: string;
  /** le gain est commun à plusieurs services : « ×10 » n'a plus la place, et se lit déjà au-dessus de la liste */
  shared: boolean;
  /** possible, mais autre chose est à acheter d'abord : le bouton est pâle */
  idle: boolean;
  /** part du prix déjà en caisse, par pas de 5 % */
  part: number;
}
/** `by` : le gain est celui de ce nombre d'étapes, améliorées ensemble. `tended` : le pilote dépense l'argent à mesure qu'il rentre. Montrer ce qu'il y a en caisse ferait clignoter chaque bouton. */
export function offerOf(o: { level: number; n: number; cost: number; gain: number; by?: number; idle: boolean }, cash: number, lang: Lang, tended: boolean): Offer {
  const can = cash >= o.cost, gain = rate(o.gain, lang, o.level > 0);
  return {
    level: o.level, n: o.n, idle: o.idle, can, cost: price(o.cost, lang), gain: o.by ? t(lang, 'buy.together', { gain, n: o.by }) : gain, shared: !!o.by,
    part: can ? 100 : tended ? 0 : Math.floor((cash / o.cost) * 20) * 5,
  };
}

/** Tout ce que la fiche montre, déjà arrondi : tant que rien de ceci ne change, elle n'est pas redessinée. */
function shownOf({ state, flow, alert, qty }: View, { id, family }: ElementDef, lang: Lang, tended: boolean) {
  const level = state.levels[id] ?? 0, n = countFor(state, id, qty), service = family === 'service';
  // Parmi les services, la couleur dit la même chose que la phrase du haut : un petit gain ailleurs ne doit pas briller plus que le bon achat.
  const steps = service ? nextUp({ state, flow }) : [], named = steps.includes(id), by = named && steps.length > 1 ? steps.length : 0;
  const gain = by ? gainTogether(state, steps, qty) : gainOf(state, id, n), idle = service && !named && alert !== id;
  const held = service && (by || gain < NOTHING) ? blockersOf(state, flow, id) : null, first = held?.steps[0] ?? null;
  return {
    ...offerOf({ level, n, cost: costOf(state, id, n), gain, by, idle }, state.cash, lang, tended), slow: alert === id && !tended,
    /** « Max » à égalité : le bouton n'a plus la place de dire combien de niveaux il achète, la fiche dit où il mène ; sinon 0 */
    to: qty === 'max' && by && n > 1 ? level + n : 0,
    /** pourquoi l'achat ne rapporte rien : ce qu'il faut améliorer d'abord */
    first, planes: first !== null && elementOf(state, first).family === 'plane',
    /** étapes à égalité avec celle-ci, à améliorer avec elle ; 0 : elle n'a qu'à attendre */
    tied: held?.tied ? held.steps.length : 0,
    does: family === 'service' ? count(flow.capacity[id] ?? 0, lang) : rate(flow.byElement[id] ?? 0, lang),
  };
}

/** le goulot signalé, ou simplement l'étape à améliorer en premier */
export type Was = 'slow' | 'next' | null;

interface RowProps {
  def: ElementDef;
  /** fiche dépliée */
  open: boolean;
  /** le pilote s'en occupe : plus d'alerte, et une fiche qui ne change que deux fois par seconde */
  tended: boolean;
  /** change quand la carte désigne cette fiche : relance l'éclat */
  lit: number;
  onPick(): void;
  /** après un achat réussi ; `was` : ce que cette fiche était juste avant */
  onBought(before: number, after: number, was: Was): void;
}

export function Row({ def, open, tended, lit, onPick, onBought }: RowProps) {
  const { store, airport, lang, tr, nameOf, shortOf } = useEnv();
  const { id } = def, shown = useShown(store, (v) => (v.state.airport === airport ? shownOf(v, def, lang, tended) : null), tended ? CALM_MS : 0);
  const party = useParty();
  if (!shown) return null;

  const { level, slow, to } = shown, next = nextMilestone(level), name = nameOf(id);
  // « pass./min » quand il y a la place ; les grands nombres se contentent de « /min »
  const { does } = shown, long = does.length + String(level).length;
  const buy = () => {
    const { state, flow, alert } = store.get(), before = state.levels[id] ?? 0;
    // le pilote vient de déménager : ce toucher visait l'ancien aéroport
    if (state.airport !== airport) return true;
    const was: Was = alert === id ? 'slow' : flow.bottleneck === id ? 'next' : null;
    if (!store.buy(id)) return false;
    const after = store.get().state.levels[id] ?? 0, boost = 2 ** (milestone(after) - milestone(before));
    party.start(before === 0 ? tr('row.new') : boost > 1 ? tr('row.boost', { n: boost }) : was === 'slow' && store.get().alert !== id ? tr('row.freed') : null, after);
    onBought(before, after, was);
    return true;
  };
  const missing = () => {
    const { state, qty } = store.get();
    return costOf(state, id, countFor(state, id, qty)) - state.cash;
  };

  return (
    <Frame id={id} icon={id} name={name} fresh={level === 0} slow={slow} open={open} lit={lit} party={party} onPick={onPick}
      buy={<>
        <BuyButton id={id} offer={shown} verb={tr('buy.open')} label={tr(level === 0 ? 'buy.openLabel' : 'buy.upLabel', { name })} buy={buy} missing={missing} />
        {slow && <span class="slow px" data-guide="slow" aria-hidden="true"><i>!</i>{tr('row.slow')}</span>}
      </>}
      more={level > 0 && <>{shown.first ? tr(shown.tied > 1 ? 'row.tieMany' : shown.tied ? 'row.tie' : 'row.first', { name: nameOf(shown.first), n: shown.tied }) : tr(`about.${id}`)} {tr('row.next', { level: next })}</>}>
      {level === 0 ? (
        <>
          <span class="about">{tr(`about.${id}`)}</span>
          <span class="meta gain">{shown.gain}</span>
        </>
      ) : (
        <>
          <span class={long > 7 ? 'meta tight' : 'meta'}>
            {to ? <span>{tr('row.levelTo', { level, to })}</span> : <>
              <span>{tr('row.level', { level })} · </span>
              <span>{does}{def.family === 'service' && <>{long <= 7 && <i class="who">{' '}{tr('row.who')}</i>}{tr('row.perMin', { n: '' })}</>}</span>
            </>}
            {slow && <span class="sr">, {tr('row.slow')}</span>}
          </span>
          {/* sans gain, le prochain palier attendra : sa place sert à dire pourquoi */}
          {shown.first ? (
            <Wait>{shown.tied > 1 ? tr('row.tiedMany', { n: shown.tied }) : shown.planes ? tr(shown.tied ? 'row.tiedPlanes' : 'row.waitsPlanes') : tr(shown.tied ? 'row.tied' : 'row.waits', { name: shortOf(shown.first) })}</Wait>
          ) : (
            <span class="track-line">
              <span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${level / next})` }} /></span>
              <span class="to" aria-hidden="true">{level}/{next}</span>
              <span class="sr">{tr('row.next', { level: next })}</span>
            </span>
          )}
        </>
      )}
    </Frame>
  );
}

/** Ce que ce service attend, ou avec qui il est à égalité. */
export const Wait = ({ children }: { children: ComponentChildren }) => <span class="wait">{children}</span>;

/** Le petit saut de l'image à chaque achat, et parfois un mot : « Ouvert ! », « ×2 ! ». */
export function useParty() {
  const [cheer, setCheer] = useState<{ text: string; n: number } | null>(null), [bumps, setBumps] = useState(0);
  useEffect(() => {
    if (!cheer) return;
    const timer = setTimeout(() => setCheer(null), CHEER_MS);
    return () => clearTimeout(timer);
  }, [cheer]);
  return {
    cheer, bumps,
    start(text: string | null, n: number) {
      setBumps((b) => b + 1);
      if (text) setCheer({ text, n });
    },
  };
}

interface FrameProps {
  id: string;
  icon: string;
  name: string;
  /** pas encore ouvert, ou pas encore recruté */
  fresh: boolean;
  slow?: boolean;
  open: boolean;
  lit?: number;
  party: ReturnType<typeof useParty>;
  onPick(): void;
  buy: ComponentChildren;
  /** le détail, une fois la fiche dépliée */
  more: ComponentChildren;
  /** les lignes sous le nom */
  children: ComponentChildren;
}
export function Frame({ id, icon, name, fresh, slow, open, lit = 0, party: { cheer, bumps }, onPick, buy, more, children }: FrameProps) {
  return (
    <li class="row" data-row={id} data-slow={slow || undefined} data-new={fresh || undefined} data-open={open || undefined}>
      {cheer ? <span key={`cheer${cheer.n}`} class="lit" /> : lit > 0 && <span key={lit} class="lit" />}
      <button type="button" class="row-main" aria-expanded={open} onClick={onPick}>
        <span class="tile px"><span key={bumps} class={bumps ? 'bump' : ''}><Icon name={icon} size={48} /></span></span>
        <span class="info"><b class="name">{name}</b>{children}</span>
      </button>
      <span class="buy-spot">{buy}</span>
      {more && <p class="more">{more}</p>}
      {cheer && <span key={cheer.n} class="cheer px" aria-hidden="true">{cheer.text}</span>}
    </li>
  );
}

interface BuyProps {
  id: string;
  offer: Offer;
  /** le mot du premier achat : « Ouvrir », « Recruter » */
  verb: string;
  /** l'achat, pour le lecteur d'écran */
  label: string;
  /** faux si l'achat n'a pas pu se faire */
  buy(): boolean;
  /** l'argent qui manque encore */
  missing(): number;
}
export function BuyButton({ id, offer: { level, n, can, cost, gain, shared, idle, part }, verb, label, buy, missing }: BuyProps) {
  const { lang, tr, say, sound } = useEnv();
  const button = useRef<HTMLButtonElement>(null), fresh = level === 0, long = gain.length + String(n).length;

  const fire = (held: boolean) => {
    // la main reste posée et l'argent manque : on attend qu'il rentre, sans rien reprocher
    if (buy() || held) return;
    const cash = missing();
    sound('no');
    if (cash > 0) say(tr('buy.missing', { cash: price(cash, lang) }));
    const el = button.current;
    if (el && !el.dataset.no) {
      el.dataset.no = '1';
      setTimeout(() => { delete el.dataset.no; }, 300);
    }
  };
  const hold = useHold(fire, !fresh);

  return (
    <button {...hold} ref={button} type="button" class="buy btn px sun" aria-disabled={!can} data-idle={idle || undefined} data-guide={`buy-${id}`}
      style={{ '--part': `${part}%` }}>
      <span class="sr">{label}{' '}</span>
      <b>{fresh ? verb : cost}</b>{' '}
      {fresh ? <small>{cost}</small> : (
        <small class={long > 14 ? 'tight packed' : long > 12 ? 'tight' : ''}>{n > 1 && !shared && <><em>×{n}</em>{' '}</>}{gain}</small>
      )}
    </button>
  );
}

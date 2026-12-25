/** La Boutique : ce que les Miles achètent. Chaque bouton ne porte qu'un prix en Miles ; ce qu'on reçoit est écrit à côté. */
import { useEffect, useRef } from 'preact/hooks';
import type { View } from '../app/types.ts';
import type { Lang } from '../content/i18n.ts';
import { BOOST_FACTOR, BOOST_MAX_SEC, BOOSTS, DECORS } from '../content/market.ts';
import { adsLeft, canBoost, eventCash, owns, timedBoost } from '../sim/index.ts';
import type { BoostId, DecorDef, DecorId } from '../sim/types.ts';
import { AdButton, useAd, type AdTurn } from './Ad.tsx';
import type { Env } from './env.ts';
import { useEnv, useShown } from './env.ts';
import { count, duration, money } from './format.ts';
import { Icon } from './parts.tsx';
import { Item, useOnce } from './reward.tsx';
import { useParty, Wait } from './Row.tsx';

/** le temps de lire « Il arrive ! » avant de rendre la carte au joueur */
const VIP_MS = 700;

export function MarketPage({ onVip }: { onVip(): void }) {
  const { tr } = useEnv(), shelf = (slot: DecorDef['slot']) => Object.values(DECORS).filter((d) => d.slot === slot);
  return (
    <>
      <h3>{tr('market.boosts')}</h3>
      <ul class="items">{Object.values(BOOSTS).map(({ id }) => <BoostCard key={id} id={id} onVip={onVip} />)}</ul>
      {(['livery', 'style'] as const).map((slot) => (
        <section key={slot}>
          <h3>{tr(`market.${slot}`)}</h3>
          <ul class="shelf">{shelf(slot).map(({ id }) => <DecorCard key={id} id={id} />)}</ul>
        </section>
      ))}
    </>
  );
}

interface PriceProps {
  id: string;
  miles: number;
  can: boolean;
  /** Miles qui manquent encore */
  missing: number;
  label: string;
  /** faux si rien n'a été acheté */
  buy(): boolean;
  /** pourquoi c'est impossible */
  why(): string;
}
function PriceButton({ id, miles, can, missing, label, buy, why }: PriceProps) {
  const { lang, tr, trn, say, sound } = useEnv(), button = useRef<HTMLButtonElement>(null);
  const press = useOnce(() => {
    if (buy()) return true;
    sound('no');
    say(why());
    const el = button.current;
    if (el && !el.dataset.no) {
      el.dataset.no = '1';
      setTimeout(() => { delete el.dataset.no; }, 300);
    }
    return false;
  });
  return (
    <button type="button" class="btn px miles pay" data-buy={id} aria-disabled={!can} ref={button} onClick={press}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); /* touche tenue : un achat en Miles, pas dix */ }}
      style={{ '--part': `${missing ? Math.floor((1 - missing / miles) * 20) * 5 : 0}%` }}>
      <span class="sr">{tr('market.buyLabel', { name: label })}, {trn('miles.n', miles)}</span>
      <span class="pay-in" aria-hidden="true"><Icon name="miles" /><b class="price">{count(miles, lang)}</b></span>
    </button>
  );
}

/** L'effet exact de chaque boost, maintenant. `full` : l'acheter ne servirait à rien. */
function offerOf({ state, flow }: View, id: BoostId, lang: Lang, tr: Env['tr']) {
  const { sec } = BOOSTS[id], max = duration(BOOST_MAX_SEC, lang);
  if (id === 'warp') return { full: false, note: tr(timedBoost(state) > 1 ? 'boost.warp.plain' : 'boost.warp.gift', { cash: money(flow.income * sec, lang) }) };
  if (id === 'vip') return state.event ? { full: true, note: tr('boost.vip.busy') } : { full: false, note: tr('boost.vip.gift', { cash: `+${money(eventCash(state, 'vip'), lang)}` }) };
  const full = state.boost + sec > BOOST_MAX_SEC;
  return { full, note: state.boost > 0 ? tr(full ? 'boost.double.full' : 'boost.double.left', { time: duration(state.boost, lang), max }) : tr('boost.double.none', { max }) };
}

function BoostCard({ id, onVip }: { id: BoostId; onVip(): void }) {
  const { store, ads, lang, tr, trn, say, sound } = useEnv(), party = useParty(), { miles, sec } = BOOSTS[id];
  const shown = useShown(store, (v) => ({ ...offerOf(v, id, lang, tr), can: canBoost(v.state, id), missing: Math.max(0, Math.ceil(miles - v.state.miles)) }))!;
  const ad = useAd('boost', () => party.start(tr('boost.double.done'), 0));
  const name = tr(`boost.${id}`, { n: BOOST_FACTOR, time: duration(sec, lang) }), leave = useRef(0);
  useEffect(() => () => window.clearTimeout(leave.current), []);

  const buy = () => {
    const done = store.useBoost(id);
    if (!done) return false;
    sound('boost');
    const cheer = id === 'warp' ? `+${money(done.cash, lang)}` : tr(id === 'vip' ? 'boost.vip.done' : 'boost.double.done');
    party.start(cheer, 0);
    say(`${name}. ${cheer}`);
    // Le VIP n'attend pas longtemps : on rend la carte au joueur.
    if (id === 'vip') leave.current = window.setTimeout(onVip, VIP_MS);
    return true;
  };
  const why = () => { const v = store.get(), o = offerOf(v, id, lang, tr); return o.full ? o.note : trn('market.missing', Math.ceil(miles - v.state.miles)); };
  const price = <PriceButton id={id} miles={miles} can={shown.can} missing={shown.missing} label={name} buy={buy} why={why} />;
  return (
    <Item id={`boost-${id}`} icon={`boost-${id}`} party={party} side={id === 'double' && ads ? <><DoubleAd turn={ad} name={name} full={shown.full} why={why} />{price}</> : price}>
      <b class="name">{name}</b>
      <span class="about">{shown.note}</span>
      {id === 'double' && ads && <AdsToday turn={ad} />}
      {shown.missing > 0 && !shown.full && <Wait>{trn('market.missing', shown.missing)}</Wait>}
    </Item>
  );
}

/** Combien de pubs restent aujourd'hui, ou pourquoi la dernière n'a rien donné. */
function AdsToday({ turn }: { turn: AdTurn }) {
  const { store, tr, trn } = useEnv(), { left } = useShown(store, (v) => ({ left: adsLeft(v.state, v.today) }))!;
  return <span class="about">{turn.trouble ? tr(turn.trouble) : left ? trn('ad.today', left) : tr('ad.tomorrow')}</span>;
}
function DoubleAd({ turn, name, full, why }: { turn: AdTurn; name: string; full: boolean; why(): string }) {
  const { store, tr, say, sound } = useEnv(), { left } = useShown(store, (v) => ({ left: adsLeft(v.state, v.today) }))!;
  if (!left) return null;
  return (
    <>
      <AdButton id="boost" turn={turn} label={name} off={full} onOff={() => { sound('no'); say(why()); }}><b>{tr('ad.button')}</b></AdButton>
      <span class="ad-or">{tr('ad.or')}</span>
    </>
  );
}

function DecorCard({ id }: { id: DecorId }) {
  const { store, tr, trn, say, sound } = useEnv(), party = useParty(), { miles, slot } = DECORS[id], name = tr(`decor.${id}`);
  const { mine, worn, can, missing } = useShown(store, ({ state }) => ({
    mine: owns(state, id), worn: state.decor[slot] === id, can: state.miles >= miles, missing: Math.max(0, Math.ceil(miles - state.miles)),
  }))!;
  const buy = () => {
    if (!store.buyDecor(id)) return false;
    sound('decor');
    party.start(tr('market.yours'), 0);
    say(`${name}. ${tr('market.yours')}`);
    return true;
  };
  const put = useOnce(() => {
    if (worn || !store.wear(id)) return false;
    sound('decor');
    party.start(null, 0);
    say(`${name}. ${tr('market.worn')}.`);
    return true;
  });
  return (
    <li class="decor" tabIndex={-1} data-card={`decor-${id}`} data-worn={worn || undefined}>
      <span class="tile px"><span key={party.bumps} class={party.bumps ? 'bump' : ''}><Icon name={`decor-${id}`} size={48} /></span></span>
      <b class="name">{name}</b>
      {!mine ? <PriceButton id={id} miles={miles} can={can} missing={missing} label={name} buy={buy} why={() => trn('market.missing', missing)} />
        : worn ? <span class="worn" data-done><i class="check px" aria-hidden="true" />{tr('market.worn')}</span>
          : <button type="button" class="btn px plain" data-wear={id} onClick={put}>{tr('market.wear')}<span class="sr"> {name}</span></button>}
      {party.cheer && <span class="cheer px" aria-hidden="true">{party.cheer.text}</span>}
    </li>
  );
}

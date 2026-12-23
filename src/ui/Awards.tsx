/** Les succès : onze fiches à trois étoiles, qui racontent toute la partie. */
import { useState } from 'preact/hooks';
import type { View } from '../app/types.ts';
import { AIRPORTS } from '../content/airports.ts';
import { AWARDS } from '../content/goals.ts';
import type { Lang } from '../content/i18n.ts';
import { awardOf } from '../sim/index.ts';
import type { AwardId, GameState } from '../sim/types.ts';
import { useEnv, useShown } from './env.ts';
import { count, money } from './format.ts';
import { Claim, Item, Progress, Stars, step, useOnce, Worth } from './reward.tsx';
import { useParty } from './Row.tsx';

const IDS = Object.keys(AWARDS) as AwardId[];
/** des images déjà connues du joueur */
const ICON: Record<AwardId, string> = {
  pax: 'pax', flights: 'planes', earned: 'coin', airports: 'flight', vip: 'event-vip', bag: 'event-bag', rush: 'event-rush', service: 'services', shops: 'shops', team: 'team', takeoffs: 'wing',
};
const isReady = (s: GameState, id: AwardId): boolean => { const a = awardOf(s, id); return a.reached > a.stars; };
export const awardWaits = (s: GameState): boolean => IDS.some((id) => isReady(s, id));

export function AwardsPage() {
  const { store, trn } = useEnv();
  // L'ordre se décide en ouvrant la page : rien ne change de place sous le doigt.
  const [order] = useState(() => {
    const { state } = store.get(), rank = (id: AwardId) => (isReady(state, id) ? 0 : awardOf(state, id).next === null ? 2 : 1);
    return [...IDS].sort((a, b) => rank(a) - rank(b));
  });
  const { stars } = useShown(store, (v) => ({ stars: IDS.reduce((sum, id) => sum + v.state.stars[id], 0) }))!;
  return (
    <>
      <p class="page-head"><i class="medal" data-on aria-hidden="true" /><b>{trn('award.stars', stars, { all: IDS.length * 3 })}</b></p>
      <ul class="items">{order.map((id) => <AwardCard key={id} id={id} />)}</ul>
    </>
  );
}

/** Une étoile méritée se montre jusqu'à ce qu'on la prenne ; sinon, on montre la suivante. */
function shownOf({ state }: View, id: AwardId, lang: Lang) {
  const { value, stars, reached, next } = awardOf(state, id), { steps, miles } = AWARDS[id], ready = reached > stars, goal = ready ? steps[stars]! : next;
  const text = (n: number) => (id === 'earned' ? money(n, lang) : count(Math.floor(n), lang));
  return {
    stars, ready, n: goal ?? 0, goal: goal === null ? null : text(goal), part: goal === null ? 1 : step(value / goal), miles: miles[stars] ?? 0,
    tally: goal === null ? text(value) : `${text(Math.min(value, goal))} / ${text(goal)}`,
    // le jeu grandit : ce qui n'existe pas encore est dit
    soon: id === 'airports' && !ready && goal !== null && goal > Object.keys(AIRPORTS).length,
  };
}

function AwardCard({ id }: { id: AwardId }) {
  const { store, lang, tr, trn, say } = useEnv(), party = useParty(), name = tr(`award.${id}`);
  const a = useShown(store, (v) => shownOf(v, id, lang))!;
  const claim = useOnce(() => {
    const got = store.claimStar(id);
    if (got === null) return false;
    party.start(`+${trn('miles.n', got)}`, got);
    say(tr('award.said', { name, stars: trn('award.stars', store.get().state.stars[id], { all: 3 }), miles: trn('miles.n', got) }));
    return true;
  });
  const what = a.goal === null ? tr('award.done') : trn(`award.do.${id}`, a.n, { n: a.goal });
  return (
    <Item id={`award-${id}`} icon={ICON[id]} party={party} ready={a.ready} under={<Stars on={a.stars} />}
      side={a.ready ? <Claim id={id} miles={a.miles} what={`${name}, ${what}`} onClaim={claim} /> : a.goal !== null && <Worth miles={a.miles} />}>
      <b class="name">{name}</b>
      <span class="what">{what}</span>
      {a.soon ? <span class="about">{tr('award.soon')}</span> : <Progress part={a.part} tally={a.tally} />}
    </Item>
  );
}

/** La fenêtre des Objectifs : missions, succès, et ce qu'on s'offre avec les Miles. */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../app/types.ts';
import type { Lang } from '../content/i18n.ts';
import { dailyMiles, dailyReady, missionOf } from '../sim/index.ts';
import type { MissionKind } from '../sim/types.ts';
import { AwardsPage, awardWaits } from './Awards.tsx';
import { Dialog } from './Dialog.tsx';
import { useEnv, useShown } from './env.ts';
import { count, money, tally } from './format.ts';
import { MarketPage } from './Market.tsx';
import { Icon } from './parts.tsx';
import { Claim, Item, Progress, step, useOnce, Worth } from './reward.tsx';
import { useParty } from './Row.tsx';

const PAGES = ['missions', 'awards', 'market'] as const;
type Page = (typeof PAGES)[number];

/** Les pages où une récompense attend. La boutique ne réclame jamais rien. */
const waits = ({ state, today }: View): Record<Page, boolean> => ({
  missions: dailyReady(state, today) || state.missions.some((m) => missionOf(state, m).ready),
  awards: awardWaits(state), market: false,
});

/** Le second toucher d'un double toucher sur le bouton du haut tombe sur la croix, ou à côté de la fenêtre : il la refermerait aussitôt. */
const STAY_MS = 500;

export function GoalsScreen({ onClose }: { onClose(): void }) {
  const { store, lang, tr } = useEnv();
  const { miles, ...dots } = useShown(store, (v) => ({ ...waits(v), miles: tally(v.state.miles, lang) }))!;
  const [page, setPage] = useState<Page>(() => PAGES.find((p) => dots[p]) ?? 'missions');
  const panel = useRef<HTMLDivElement>(null), opened = useRef(performance.now());
  const close = () => { if (performance.now() - opened.current >= STAY_MS) onClose(); };
  useLayoutEffect(() => { panel.current!.parentElement!.scrollTop = 0; }, [page]);

  const onKeyDown = (e: KeyboardEvent) => {
    const at = PAGES.indexOf(page), last = PAGES.length - 1;
    const to = e.key === 'ArrowRight' ? (at === last ? 0 : at + 1) : e.key === 'ArrowLeft' ? (at === 0 ? last : at - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    const next = PAGES[to];
    if (!next) return;
    e.preventDefault();
    setPage(next);
    document.getElementById(`page-${next}`)?.focus();
  };

  return (
    <Dialog title={tr('goals.title')} onClose={close} cross big bar={<>
      <p class="balance"><Icon name="miles" /><b key={miles} class="bump">{miles}</b><span class="sr"> {tr('hud.miles')}</span></p>
      <div class="pages" role="tablist" aria-label={tr('goals.pages')} onKeyDown={onKeyDown}>
        {PAGES.map((id) => (
          <button key={id} id={`page-${id}`} type="button" role="tab" aria-selected={id === page} aria-controls="page" tabIndex={id === page ? 0 : -1} onClick={() => setPage(id)}>
            <span class="page-ico"><Icon name={id} />{dots[id] && <span class="dot px new" aria-hidden="true">+</span>}</span>
            <span>{tr(`goals.${id}`)}{dots[id] && <span class="sr">, {tr('goals.waits')}</span>}</span>
          </button>
        ))}
      </div>
    </>}>
      <div class="page" id="page" role="tabpanel" aria-labelledby={`page-${page}`} ref={panel} key={page}>
        {page === 'missions' ? <MissionsPage /> : page === 'awards' ? <AwardsPage /> : <MarketPage onVip={onClose} />}
      </div>
    </Dialog>
  );
}

function MissionsPage() {
  const { store, tr } = useEnv(), { n } = useShown(store, (v) => ({ n: v.state.missions.length }))!;
  return (
    <>
      <ul class="items">
        <DailyCard />
        {Array.from({ length: n }, (_, i) => <MissionCard key={i} index={i} />)}
      </ul>
      <p class="page-foot">{tr('mission.hint')}</p>
    </>
  );
}

function DailyCard() {
  const { store, tr, trn, say } = useEnv(), party = useParty();
  const { ready, miles } = useShown(store, (v) => ({ ready: dailyReady(v.state, v.today), miles: dailyMiles(v.state) }))!;
  const claim = useOnce(() => {
    const got = store.claimDaily();
    if (got === null) return false;
    party.start(`+${trn('miles.n', got)}`, got);
    say(tr('goals.said', { what: `${tr('daily.title')},`, miles: `+${trn('miles.n', got)}` }));
    return true;
  });
  return (
    <Item id="daily" icon="gift" party={party} ready={ready} side={ready ? <Claim id="daily" miles={miles} what={tr('daily.title')} onClaim={claim} /> : <Worth miles={miles} />}>
      <b class="name">{tr('daily.title')}</b>
      <span class="about">{tr(ready ? 'daily.text' : 'daily.after')}</span>
    </Item>
  );
}

/** des images déjà connues du joueur */
const MISSION_ICON: Record<MissionKind, string> = { earn: 'coin', pax: 'pax', flights: 'planes', buy: 'services', events: 'event-vip', milestones: 'star' };

function shownOf({ state }: View, index: number, lang: Lang) {
  const m = state.missions[index];
  if (!m) return null;
  const { done, part, ready } = missionOf(state, m), text = (n: number) => (m.kind === 'earn' ? money(n, lang) : count(Math.floor(n), lang));
  return { kind: m.kind, n: m.target, target: text(m.target), tally: `${text(done)} / ${text(m.target)}`, part: step(part), ready, miles: m.miles };
}

function MissionCard({ index }: { index: number }) {
  const { store, lang, tr, trn, say } = useEnv(), party = useParty();
  const m = useShown(store, (v) => shownOf(v, index, lang));
  // la mission suivante prend la même place : le second toucher d'un double toucher ne doit pas la viser
  const claim = useOnce(() => {
    const got = store.claimMission(index);
    if (got === null) return false;
    party.start(`+${trn('miles.n', got)}`, got);
    say(tr('goals.said', { what: tr('mission.done'), miles: `+${trn('miles.n', got)}` }));
    return true;
  });
  if (!m) return null;
  const what = trn(`mission.${m.kind}`, m.n, { n: m.target });
  return (
    <Item id={`mission-${index}`} icon={MISSION_ICON[m.kind]} party={party} ready={m.ready}
      side={m.ready ? <Claim id={`mission-${index}`} miles={m.miles} what={what} onClaim={claim} /> : <Worth miles={m.miles} />}>
      <b class="name what">{what}</b>
      {(m.kind === 'events' || m.kind === 'milestones') && <span class="about">{tr(`mission.help.${m.kind}`)}</span>}
      <Progress part={m.part} tally={m.tally} />
    </Item>
  );
}

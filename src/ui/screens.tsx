/** Les écrans qui s'ouvrent par-dessus le jeu. */
import { useState } from 'preact/hooks';
import { AIRPORTS } from '../content/airports.ts';
import { TEXTS } from '../content/i18n.ts';
import { adGift, autoOn, move, perk, takeOffOpen } from '../sim/index.ts';
import type { OfflineReport } from '../sim/types.ts';
import { AccountEntry } from './Account.tsx';
import { Art, Dialog } from './Dialog.tsx';
import { useCloud, useEnv, usePocket, useShown } from './env.ts';
import { AdButton, useAd } from './Ad.tsx';
import { CONTACT } from '../content/site.ts';
import { OpinionLink, PageLink, UpdateButton, UpdateText } from './outside.tsx';
import { count, duration, money, tally } from './format.ts';
import { goalOf } from './goal.ts';
import { Button, Icon, PLANE_OF, Prize, Switch, Volume } from './parts.tsx';


/** L'aéroport s'est arrêté faute de joueur : c'est le bon moment pour proposer d'être prévenu, une seule fois. */
function Reminder() {
  const { tr } = useEnv(), { pocket, habits } = usePocket(), [said, setSaid] = useState<'offline.rung' | 'settings.ringNo' | null>(null);
  if (!pocket || (habits!.ring && !said)) return null;
  if (said) return <p class="aside" role="status">{tr(said)}</p>;
  return <button type="button" class="link" onClick={() => void pocket.setRing(true).then((ok) => setSaid(ok ? 'offline.rung' : 'settings.ringNo'))}>{tr('offline.ring')}</button>;
}

/** `from` : la partie vient d'être reprise d'un autre appareil */
export function OfflineScreen({ report, from, onSeen }: { report: OfflineReport; from: string | null; onSeen(): void }) {
  const { store, airport, lang, tr, trn, sound } = useEnv(), { bought, moves, wings, miles } = report;
  // au toucher plutôt qu'à l'ouverture : avant un premier geste, aucun son n'est permis
  const { ads } = useEnv(), [won, setWon] = useState(0), earned = report.cash - won;
  const gift = useShown(store, ({ state, offline }) => ({ cash: offline ? adGift(state, offline) : 0 }))!.cash, ad = useAd('double', setWon);
  const offer = tr(gift < report.cash ? 'ad.more' : 'ad.double', { cash: money(gift, lang) });
  const time = duration(report.countedSec, lang), close = () => { store.closeOffline(); onSeen(); sound('welcome'); };
  return (
    <Dialog title={tr('offline.title')} onClose={close} art={<Art sky="night" icon={PLANE_OF[airport]} />}
      actions={<Button onClick={close}>{tr('offline.go')}</Button>}>
      {from && <p>{tr('offline.from', { device: from })}</p>}
      <p>{report.capped ? tr('offline.capped', { away: duration(report.awaySec, lang), time }) : tr('offline.text', { time })}</p>
      {report.capped && <Reminder />}
      <Prize key={won} label={tr(!won ? 'offline.cash' : won < earned ? 'offline.more' : 'offline.doubled')} value={`+${money(report.cash, lang)}`} />
      {ads && gift > 0 && <AdButton id="double" wide turn={ad} label={offer}><b>{offer}</b><small>{tr('ad.how')}</small></AdButton>}
      {ad.trouble && <p class="aside">{tr(ad.trouble)}</p>}
      <div class="facts">
        <ul>
          <li><Icon name="pax" /><span><b>{count(Math.floor(report.pax), lang)}</b>{tr('offline.pax')}</span></li>
          <li><Icon name="planes" /><span><b>{count(Math.floor(report.flights), lang)}</b>{tr('offline.flights')}</span></li>
        </ul>
        {bought + moves + wings + miles > 0 && (
          <div class="auto-facts">
            <h3><Icon name="autopilot" />{tr('offline.auto')}</h3>
            <ul>
              {bought > 0 && <li><Icon name="auto-build" /><span><b>{count(bought, lang)}</b>{trn('offline.bought', bought)}</span></li>}
              {wings > 0 && <li><Icon name="wing" /><span><b>+{tally(wings, lang)}</b>{trn('offline.wings', wings)}</span></li>}
              {miles > 0 && <li><Icon name="miles" /><span><b>+{count(miles, lang)}</b>{tr('offline.miles')}</span></li>}
              {moves + wings > 0 && <li class="here"><Icon name={PLANE_OF[airport]} /><span><b>{tr(`airport.${airport}`)}</b>{moves ? trn('offline.moves', moves) : tr('offline.here')}</span></li>}
            </ul>
          </div>
        )}
      </div>
    </Dialog>
  );
}

/** en dessous, l'objectif paraît hors de portée : on dit que c'est normal, et comment y arriver */
const FAR = 0.01;
/** L'objectif de l'aéroport : en cours, ou prêt à déménager. Le dernier, une fois atteint, a son propre écran : EndScreen. */
export function GoalScreen({ onClose, onMove, onFlight }: { onClose(): void; onMove(): void; onFlight(): void }) {
  const { store, airport, lang, tr } = useEnv();
  const goal = useShown(store, ({ state }) => {
    if (state.airport !== airport) return null;
    const g = goalOf(state);
    return {
      next: g.next, ready: g.ready, level: g.level, servicesReady: g.servicesReady, services: g.services,
      earned: money(g.earned, lang), target: money(g.target, lang), part: Math.floor(g.progress * 100) / 100,
      budget: money(g.ready ? move(state)?.cash ?? 0 : 0, lang), auto: autoOn(state, 'move'), far: takeOffOpen(state) && g.progress < FAR,
      team: Object.values(state.team).some((level) => level > 0), start: Math.max(1, perk(state, 'levels')),
    };
  });
  if (!goal) return null;
  const goals = (
    <ul class="goals">
      <GoalLine label={tr('move.goalCash')} value={`${goal.earned} / ${goal.target}`} part={goal.part} />
      <GoalLine label={tr('move.goalLevels', { level: goal.level })} value={`${goal.servicesReady} / ${goal.services}`} part={goal.servicesReady / goal.services} />
    </ul>
  );

  if (!goal.next) {
    return (
      <Dialog title={tr('end.titleSoon')} onClose={onClose} art={<Art sky="dusk" icon={PLANE_OF[airport]} />}
        actions={<><Button tone="plain" onClick={onFlight}>{tr('end.fly')}</Button><Button onClick={onClose}>{tr('ok')}</Button></>}>
        <p>{tr('end.textSoon')}{goal.far && ` ${tr('move.far')}`}</p>
        {goals}
      </Dialog>
    );
  }

  const name = tr(`the.${goal.next}`), here = AIRPORTS[airport], there = AIRPORTS[goal.next];
  const fresh = there.elements.filter((e) => !here.elements.some((h) => h.id === e.id));
  const news = (
    <div class="news">
      <h3>{tr('move.new')}</h3>
      <ul>
        {fresh.map((e) => <li key={e.id}><span class="tile px"><Icon name={e.id} size={48} /></span>{tr(`name.${e.id}`)}</li>)}
        {there.team && !here.team && <li><span class="tile px"><Icon name="team" size={48} /></span>{tr('team.title')}</li>}
        {there.takeOff && !here.takeOff && <li><span class="tile px"><Icon name="wing" size={48} /></span>{tr('flight.title')}</li>}
      </ul>
    </div>
  );
  if (!goal.ready) {
    return (
      <Dialog title={tr('move.titleSoon', { name })} onClose={onClose} art={<Art sky="day" icon={PLANE_OF[goal.next]} />}
        actions={<Button onClick={onClose}>{tr('ok')}</Button>}>
        <p>{tr(goal.auto ? 'move.auto' : 'move.textSoon')}{goal.far && ` ${tr('move.far')}`}</p>
        {goals}
        {news}
      </Dialog>
    );
  }
  return (
    <Dialog title={tr('move.title', { name })} onClose={onClose} art={<Art sky="dusk" icon={PLANE_OF[goal.next]} />}
      actions={<>
        <Button tone="plain" onClick={onClose}>{tr('later')}</Button>
        <Button onClick={onMove}>{tr('move.go')}</Button>
      </>}>
      {goal.next !== 'aerodrome' && <p>{tr(`move.${goal.next}`, { level: goal.start })}{goal.team && ` ${tr('move.team')}`}</p>}
      <Prize label={tr('move.budget')} value={goal.budget} />
      {news}
    </Dialog>
  );
}

function GoalLine({ label, value, part }: { label: string; value: string; part: number }) {
  const { tr } = useEnv(), done = part >= 1;
  return (
    <li data-done={done || undefined}>
      <i class="check px" aria-hidden="true" />
      <span class="goal-text">{label}{done && <span class="sr"> ({tr('move.done')})</span>}</span>
      <b>{value}</b>
      <span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(1, part)})` }} /></span>
    </li>
  );
}

export function MovedScreen({ onClose }: { onClose(): void }) {
  const { store, airport, lang, tr } = useEnv(), { cash } = useShown(store, (v) => ({ cash: money(v.state.cash, lang) }))!;
  return (
    <Dialog title={tr('moved.title')} onClose={onClose} art={<Art sky="day" icon={PLANE_OF[airport]} party />}
      actions={<Button onClick={onClose}>{tr('moved.go')}</Button>}>
      {airport !== 'aerodrome' && <p>{tr(`moved.${airport}`)}</p>}
      <Prize label={tr('moved.budget')} value={cash} />
    </Dialog>
  );
}

/** Une autre page fait tourner la partie : rien d'autre à faire ici que la reprendre. */
export function OtherTabScreen() {
  const { store, airport, tr } = useEnv();
  return (
    <Dialog title={tr('other.title')} art={<Art sky="night" icon={PLANE_OF[airport]} />}
      actions={<Button onClick={() => void store.takeOver()}>{tr('other.go')}</Button>}>
      <p>{tr('other.text')}</p>
    </Dialog>
  );
}

/** La partie vient d'une version plus récente : y toucher l'abîmerait, il faut la bonne version du jeu. */
export function NewerScreen() {
  const { airport, tr } = useEnv();
  return (
    <Dialog title={tr('newer.title')} art={<Art sky="dusk" icon={PLANE_OF[airport]} />} actions={<UpdateButton />}>
      <p><UpdateText /></p>
    </Dialog>
  );
}

export function NoSaveScreen({ onClose }: { onClose(): void }) {
  const { tr } = useEnv();
  return (
    <Dialog title={tr('nosave.title')} onClose={onClose} art={<Art sky="dusk" icon="alert" />}
      actions={<Button onClick={onClose}>{tr('nosave.go')}</Button>}>
      <p>{tr('nosave.text')}</p>
      <p class="aside">{tr('nosave.tip')}</p>
    </Dialog>
  );
}

/** Réglages, et la remise à zéro qui demande deux confirmations. */
export function SettingsScreen({ onClose, onReset, onAccount }: { onClose(): void; onReset(): void; onAccount(): void }) {
  const { store, tr, sound } = useEnv(), online = useCloud().view?.status === 'safe';
  const { settings, unsaved } = useShown(store, (v) => ({ settings: v.settings, unsaved: v.save === 'unavailable' }))!;
  const [asked, setAsked] = useState(0), { pocket, habits } = usePocket(), [blocked, setBlocked] = useState(false), [wrote, setWrote] = useState(false), { ads } = useEnv(), [noChoice, setNoChoice] = useState(false);

  if (asked === 1) {
    return (
      <Dialog key="1" title={tr('reset.title')} onClose={() => setAsked(0)} actions={<>
        <Button tone="plain" onClick={() => setAsked(0)}>{tr('reset.cancel')}</Button>
        <Button tone="danger" onClick={() => setAsked(2)}>{tr('reset.next')}</Button>
      </>}>
        <p>{tr('reset.text')}</p>
      </Dialog>
    );
  }
  if (asked === 2) {
    // Les boutons changent de côté : deux touchers rapides au même endroit n'effacent rien.
    return (
      <Dialog key="2" title={tr('reset.title2')} onClose={() => setAsked(0)} actions={<>
        <Button tone="danger" onClick={() => { void store.reset(); onReset(); }}>{tr('reset.go')}</Button>
        <Button tone="plain" onClick={() => setAsked(0)}>{tr('reset.keep')}</Button>
      </>}>
        <p>{tr(online ? 'reset.text2Safe' : 'reset.text2')}</p>
      </Dialog>
    );
  }
  return (
    <Dialog key="0" title={tr('settings.title')} onClose={onClose} cross>
      <AccountEntry onOpen={onAccount} />
      <div class="field">
        <b id="lang-label">{tr('settings.lang')}</b>
        <div class="qty px" role="group" aria-labelledby="lang-label">
          {(['fr', 'en'] as const).map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={settings.lang === l} onClick={() => store.setSettings({ lang: l })}>
              <span class="px">{TEXTS[l]['settings.self']}</span>
            </button>
          ))}
        </div>
      </div>
      <Volume icon="music" label={tr('settings.music')} value={settings.music} onChange={(music) => store.setSettings({ music })} />
      {/* un achat, au nouveau volume : le bruit qu'on entendra le plus */}
      <Volume icon="sound" label={tr('settings.sound')} value={settings.sound} onChange={(v) => { store.setSettings({ sound: v }); sound('buy'); }} />
      {habits && <>
        <Switch on={habits.buzz} label={tr('settings.buzz')} text={tr('settings.buzzText')} onPress={() => { pocket!.setBuzz(!habits.buzz); sound('switch'); }} />
        <Switch on={habits.ring} label={tr('settings.ring')} text={tr('settings.ringText')} onPress={() => { sound('switch'); void pocket!.setRing(!habits.ring).then((ok) => setBlocked(!ok)); }} />
        {blocked && <p class="aside" data-alert role="alert">{tr('settings.ringNo')}</p>}
      </>}
      <Switch on={settings.reducedMotion} label={tr('settings.motion')} text={tr('settings.motionText')}
        onPress={() => { store.setSettings({ reducedMotion: !settings.reducedMotion }); sound('switch'); }} />
      <Switch on={settings.eco} label={tr('settings.eco')} text={tr('settings.ecoText')}
        onPress={() => { store.setSettings({ eco: !settings.eco }); sound('switch'); }} />
      <p class="aside" data-alert={unsaved || undefined}>{tr(unsaved ? 'settings.unsaved' : online ? 'settings.savedBoth' : 'settings.saved')}</p>
      {ads && <button type="button" class="link" onClick={() => void ads.choices().then((shown) => setNoChoice(!shown))}>{tr('ad.choices')}</button>}
      {noChoice && <p class="aside" role="status">{tr('ad.noChoices')}</p>}
      <OpinionLink onAsk={() => setWrote(true)} />
      {wrote && <p class="aside wrote" role="status">{tr('opinion.none', { mail: CONTACT })}</p>}
      <div class="links">
        <PageLink id="legal.privacy" />
        <PageLink id="legal.terms" />
        <button type="button" class="link" onClick={() => setAsked(1)}>{tr('settings.reset')}</button>
      </div>
    </Dialog>
  );
}

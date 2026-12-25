/** Le compte : protéger sa partie, choisir entre deux parties, reprendre une partie mise de côté, supprimer son compte. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CloudView, Kept } from '../cloud/sync.ts';
import type { GameState } from '../sim/types.ts';
import { Art, Dialog } from './Dialog.tsx';
import { useCloud, useEnv } from './env.ts';
import { duration, money, tally } from './format.ts';
import { PrivacyLink, UpdateButton, UpdateText } from './outside.tsx';
import { Button, Icon, PLANE_OF } from './parts.tsx';

const TEXT = { off: 'account.busy', out: 'account.off', busy: 'account.busy', safe: 'account.safe', waiting: 'account.waiting', choose: 'account.two', clock: 'account.clock', newer: 'account.newer' } as const;
/** ce qui demande au joueur de faire quelque chose */
const WRONG: readonly CloudView['status'][] = ['choose', 'clock', 'newer'];

/** assez pour reconnaître son adresse, pas assez pour qu'un voisin la lise */
export const masked = (email: string): string => email.replace(/^(.{1,2})[^@]*(?=@)/, '$1•••');

function useAgo() {
  const { lang, tr } = useEnv();
  return (at: number) => tr('account.ago', { time: duration(Math.max(0, Date.now() - at) / 1000, lang) });
}

/** La ligne des réglages. */
export function AccountEntry({ onOpen }: { onOpen(): void }) {
  const { tr } = useEnv(), { view } = useCloud(), ago = useAgo();
  if (!view) return null;
  return (
    <button type="button" class="auto-card px account" data-status={view.status} onClick={onOpen}>
      <Icon name="account" />
      <span>
        <b>{tr(view.status === 'out' ? 'account.protect' : 'account.title')}</b>
        <small data-alert={WRONG.includes(view.status) || undefined}>{view.status === 'safe' && view.at ? tr('account.safeAt', { ago: ago(view.at) }) : tr(TEXT[view.status])}</small>
      </span>
      <i class="to-right" aria-hidden="true" />
    </button>
  );
}

/** Une action qui passe par le réseau : un seul toucher à la fois, et une phrase si elle échoue. */
function useNetwork() {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  return {
    busy, failed,
    clear: () => setFailed(false),
    run(work: () => Promise<boolean>, then?: () => void) {
      if (busy) return;
      setBusy(true);
      setFailed(false);
      void work().then((ok) => {
        // la partie a pu changer : la suite compte même si cette fenêtre s'est fermée entre-temps
        if (ok) then?.();
        if (!alive.current) return;
        setBusy(false);
        setFailed(!ok);
      });
    },
  };
}
const Alert = ({ children }: { children: ComponentChildren }) => <p class="aside" data-alert role="alert">{children}</p>;

function GoogleButton({ busy, onClick }: { busy: boolean; onClick(): void }) {
  const { tr } = useEnv();
  return (
    <button type="button" class="google" aria-disabled={busy || undefined} onClick={onClick}>
      <svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      <span>{tr(busy ? 'account.opening' : 'account.google')}</span>
    </button>
  );
}

/** Ce qui permet de reconnaître une partie d'un coup d'œil. */
function Game({ state, where, when, children }: { state: GameState; where: string; when: string; children: ComponentChildren }) {
  const { lang, tr, trn } = useEnv();
  return (
    <>
      <span class="tile px"><Icon name={PLANE_OF[state.airport]} size={48} /></span>
      <span class="game-text">
        <b>{tr(`airport.${state.airport}`)}</b>
        <span>{tr('account.earned', { cash: money(state.earnedTotal, lang) })}</span>
        <span>{trn('wings.n', state.wings, { n: tally(state.wings, lang) })}</span>
        <span>{tr('account.played', { time: duration(state.playedSec, lang) })}</span>
        <small>{where}<br />{when}</small>
      </span>
      {children}
    </>
  );
}

type Page = 'home' | 'shelf' | 'delete' | 'delete2' | Kept;
export function AccountScreen({ onClose, onChoose }: { onClose(): void; onChoose(): void }) {
  const { tr, sound } = useEnv(), { cloud, view } = useCloud(), ago = useAgo(), net = useNetwork();
  const [page, setPage] = useState<Page>('home');
  const go = (to: Page) => { net.clear(); setPage(to); };
  // sans compte, il n'y a presque jamais de partie mise de côté : le lien n'apparaît que s'il mène quelque part
  const [some, setSome] = useState(false);
  useEffect(() => { if (view?.status === 'out') void cloud?.shelved().then((list) => setSome(!!list?.length)); }, [view?.status]);
  if (!cloud || !view) return null;
  const { status, player, news } = view;

  if (page === 'shelf') return <Shelf onBack={() => go('home')} onPick={go} />;
  if (typeof page === 'object') {
    return (
      <Dialog key="restore" title={tr('shelf.sure')} onClose={() => go('shelf')} actions={<>
        <Button tone="plain" onClick={() => go('shelf')}>{tr('reset.cancel')}</Button>
        <Button onClick={() => net.run(() => cloud.restore(page), () => { sound('welcome'); onClose(); })}>{tr(net.busy ? 'account.busy' : 'shelf.go')}</Button>
      </>}>
        <div class="one-game"><Game state={page.file.state} where={page.device} when={ago(page.at)}>{null}</Game></div>
        <p>{tr('shelf.sureText')}</p>
        {net.failed && <Alert>{tr('account.failed')}</Alert>}
      </Dialog>
    );
  }
  if (page === 'delete') {
    return (
      <Dialog key="delete" title={tr('delete.title')} onClose={() => go('home')} actions={<>
        <Button tone="plain" onClick={() => go('home')}>{tr('reset.cancel')}</Button>
        <Button tone="danger" onClick={() => go('delete2')}>{tr('reset.next')}</Button>
      </>}>
        <p>{tr('delete.text')}</p>
        <p>{tr('delete.stays')}</p>
      </Dialog>
    );
  }
  if (page === 'delete2') {
    // Les boutons changent de côté, comme pour « Recommencer à zéro » : deux touchers rapides au même endroit n'effacent rien.
    return (
      <Dialog key="delete2" title={tr('delete.title2')} onClose={() => go('home')} actions={<>
        <Button tone="danger" onClick={() => net.run(() => cloud.remove(), () => go('home'))}>{tr(net.busy ? 'account.busy' : 'delete.go')}</Button>
        <Button tone="plain" onClick={() => go('home')}>{tr('delete.keep')}</Button>
      </>}>
        <p>{tr('delete.text2')}</p>
        {net.failed && <Alert>{tr('delete.failed')}</Alert>}
      </Dialog>
    );
  }

  const shelf = <button type="button" class="link" onClick={() => go('shelf')}>{tr('shelf.open')}</button>;
  // version PC : la page de Google est dans le navigateur, et le joueur peut y passer du temps ou ne pas revenir
  if (view.outside) {
    return (
      <Dialog key="out" title={tr('account.protect')} onClose={onClose} cross art={<Art sky="day" icon="account" />}>
        <div class="state px" role="status"><Icon name="account" /><span><b>{tr('account.outside')}</b></span></div>
        <p>{tr('account.outsideText')}</p>
        <Button tone="plain" onClick={() => cloud.cancel()}>{tr('reset.cancel')}</Button>
      </Dialog>
    );
  }
  // pas encore de compte, ou la page de Google est en train de s'ouvrir
  const busy = status === 'busy' && !player && view.at === null;
  if (status === 'out' || busy) {
    return (
      <Dialog key="out" title={tr('account.protect')} onClose={onClose} cross art={<Art sky="day" icon="account" />}>
        {(news === 'failed' || news === 'unsent') && <Alert>{tr(news === 'failed' ? 'account.notDone' : 'account.unsent')}</Alert>}
        <p>{tr('account.why')}</p>
        <GoogleButton busy={busy} onClick={() => { if (!busy) void cloud.signIn(); }} />
        <p class="aside">{tr('account.privacy')}</p>
        <div class="links"><PrivacyLink id="legal.how" />{some && shelf}<button type="button" class="link" onClick={onClose}>{tr('later')}</button></div>
      </Dialog>
    );
  }
  return (
    <Dialog key="in" title={tr('account.title')} onClose={onClose} cross>
      <div class="state px" data-status={status}>
        <Icon name="account" />
        <span><b>{tr(TEXT[status])}</b><small>{[player && masked(player.email), view.at && tr('account.sent', { ago: ago(view.at) })].filter(Boolean).join(' · ')}</small></span>
      </div>
      {status === 'safe' && <p>{tr('account.safeText')}</p>}
      {status === 'waiting' && <p>{tr('account.waitingText')}</p>}
      {status === 'clock' && <p>{tr('account.clockText')}</p>}
      {status === 'newer' && <><p><UpdateText /></p><UpdateButton /></>}
      {status === 'choose' && <Button onClick={onChoose}>{tr('account.compare')}</Button>}
      <div class="links">
        {status !== 'choose' && shelf}
        <button type="button" class="link" onClick={() => net.run(async () => { await cloud.signOut(); return true; })}>{tr('account.signOut')}</button>
        <button type="button" class="link" onClick={() => go('delete')}>{tr('delete.open')}</button>
      </div>
    </Dialog>
  );
}

/** Les parties mises de côté ces trente derniers jours. */
function Shelf({ onBack, onPick }: { onBack(): void; onPick(item: Kept): void }) {
  const { tr } = useEnv(), { cloud } = useCloud(), ago = useAgo();
  const [list, setList] = useState<Kept[] | 'busy' | null>('busy');
  const read = () => { setList('busy'); void cloud!.shelved().then(setList); };
  useEffect(read, []);
  return (
    <Dialog key="shelf" title={tr('shelf.title')} onClose={onBack} cross>
      <p>{tr('shelf.text')}</p>
      {list === 'busy' ? <p class="aside">{tr('account.busy')}</p>
        : list === null ? <><Alert>{tr('account.failed')}</Alert><Button tone="plain" onClick={read}>{tr('shelf.retry')}</Button></>
        : list.length === 0 ? <p class="aside">{tr('shelf.empty')}</p>
        : (
          <ul class="kept">
            {list.map((item) => (
              <li key={item.id} data-kept={item.id}>
                <Game state={item.file.state} where={item.device} when={tr('shelf.since', { ago: ago(item.at) })}>
                  <Button onClick={() => onPick(item)}>{tr('shelf.go')}</Button>
                </Game>
              </li>
            ))}
          </ul>
        )}
    </Dialog>
  );
}

/** Deux parties pour un compte : le joueur seul sait laquelle garder. Aucune n'est mise en avant. `foreign` : celle d'ici vient d'un autre compte. */
export function ChoiceScreen({ there, foreign, onLater }: { there: Kept; foreign: boolean; onLater(): void }) {
  const { store, tr, sound } = useEnv(), { cloud } = useCloud(), ago = useAgo(), net = useNetwork();
  // la partie d'ici avance pendant qu'on lit : on la montre telle qu'elle était à l'ouverture
  const [here] = useState(() => store.get().state);
  const [side, setSide] = useState<'here' | 'there' | null>(null);
  const keep = (which: 'here' | 'there') => { setSide(which); net.run(() => cloud!.choose(which), () => sound('welcome')); };
  const card = (which: 'here' | 'there', state: GameState, where: string, when: string) => (
    <li data-side={which}>
      <Game state={state} where={where} when={when}>
        <Button onClick={() => keep(which)}>{tr(net.busy && side === which ? 'account.busy' : 'two.keep')}</Button>
      </Game>
    </li>
  );
  return (
    <Dialog title={tr('two.title')} onClose={onLater} shield={400}>
      <p>{tr(foreign ? 'two.textOther' : 'two.text')}</p>
      <ul class="two">
        {card('here', here, tr('two.here'), tr('two.now'))}
        {there.id === 'new' ? card('there', there.file.state, tr('two.new'), tr('two.newText')) : card('there', there.file.state, tr('two.there', { device: there.device }), ago(there.at))}
      </ul>
      {net.failed && <Alert>{tr('account.failed')}</Alert>}
      <p class="aside">{tr(foreign ? 'two.safeOther' : 'two.safe')}</p>
      <button type="button" class="link" onClick={onLater}>{tr('two.later')}</button>
    </Dialog>
  );
}

/** Ce que le compte a fait sans que le joueur le demande : une seule fois, et sans rien exiger. */
export function AccountNews({ news, from, onClose, onSignIn }: { news: 'taken' | 'gone' | 'lost'; from: string | null; onClose(): void; onSignIn(): void }) {
  const { airport, tr } = useEnv();
  return (
    <Dialog title={tr(`news.${news}`)} onClose={onClose} art={<Art sky={news === 'taken' ? 'day' : 'dusk'} icon={news === 'taken' ? PLANE_OF[airport] : 'account'} />}
      actions={news === 'lost' ? <><Button tone="plain" onClick={onClose}>{tr('later')}</Button><Button onClick={onSignIn}>{tr('news.again')}</Button></> : <Button onClick={onClose}>{tr('news.ok')}</Button>}>
      <p>{tr(`news.${news}Text`, { device: from ?? '' })}</p>
    </Dialog>
  );
}

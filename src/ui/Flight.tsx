/** L'Envol : l'onglet qui le conseille, la fenêtre qui le confirme, et l'arrivée. */
import { useRef } from 'preact/hooks';
import type { View } from '../app/types.ts';
import { ADVISED, PERKS, WING_BONUS, WING_UNIT } from '../content/envol.ts';
import type { Lang } from '../content/i18n.ts';
import { AIRPORTS } from '../content/airports.ts';
import { autoOn, AUTOS, bonusOf, perk, takeOffAdvised, takeOffHold, takeOffOpen, wingsAhead } from '../sim/index.ts';
import type { GameState, PerkDef, PerkKind } from '../sim/types.ts';
import { Art, Dialog } from './Dialog.tsx';
import type { Env } from './env.ts';
import { useEnv, useShown } from './env.ts';
import { count, money, price, tally } from './format.ts';
import { Button, Prize } from './parts.tsx';
import { PilotCard } from './Pilot.tsx';
import { step } from './reward.tsx';

/** « 120 », pour +120 % */
const bonusText = (wings: number, lang: Lang): string => count(Math.round((bonusOf(wings) - 1) * 100), lang);
/** Le nombre d'Ailes à gagner pour que l'Envol soit conseillé : le même calcul que `takeOffAdvised`. */
export function wingsWanted(wings: number): number {
  const goal = ADVISED * bonusOf(wings);
  let n = Math.max(1, Math.floor((goal - bonusOf(wings)) / WING_BONUS) - 1);
  // au-delà, une Aile de plus ne se voit plus dans un si grand nombre
  while (n < 1e9 && bonusOf(wings + n) < goal) n++;
  return n;
}
const KINDS: PerkKind[] = ['cash', 'levels', 'team', 'offline', 'auto'];
/** Les avantages en vigueur, dans un ordre stable : pour un même genre, seul le meilleur compte. */
const perksOf = (s: GameState): PerkDef[] => KINDS.flatMap((kind) => PERKS.find((p) => p.kind === kind && p.wings <= s.wings && p.value === perk(s, kind)) ?? []);

export const perkText = ({ kind, value }: PerkDef, { trn, lang }: Pick<Env, 'trn' | 'lang'>): string => trn(`perk.${kind}`, value, { n: tally(value, lang), all: AUTOS.length });
/** Le prochain avantage. Pour le pilote, c'est la tâche qu'il apprend qui compte. */
const nextText = (p: PerkDef, env: Pick<Env, 'tr' | 'trn' | 'lang'>): string =>
  (p.kind === 'auto' ? env.tr('perk.autoNext', { name: env.tr(`auto.${AUTOS[p.value - 1]!}`) }) : perkText(p, env));

/** Pourquoi maintenant, ou pourquoi pas encore. */
function advice({ state }: View, lang: Lang, { tr, trn }: Pick<Env, 'tr' | 'trn'>): string {
  const hold = takeOffHold(state), wanted = wingsWanted(state.wings);
  if (!hold) return tr('flight.good');
  if (hold === 'closed') return tr('flight.far', { name: tr(`the.${Object.values(AIRPORTS).find((a) => a.takeOff)!.id}`) });
  if (hold !== 'wings') return tr(hold === 'new' ? 'flight.settle' : 'flight.near');
  if (autoOn(state, 'fly')) return trn('flight.auto', wanted);
  if (!wingsAhead(state)) return tr('flight.zero', { cash: price(WING_UNIT * (state.wings + 1) ** 2 - state.earnedTotal, lang) });
  return trn('flight.wait', wanted);
}

export function Flight({ onFly, onPilot }: { onFly(): void; onPilot(): void }) {
  const env = useEnv(), { store, lang, tr, trn, say, sound } = env;
  const s = useShown(store, (v) => ({
    open: takeOffOpen(v.state), good: takeOffAdvised(v.state), text: advice(v, lang, env), wings: v.state.wings, ahead: takeOffOpen(v.state) ? wingsAhead(v.state) : 0,
  }))!;
  const button = useRef<HTMLButtonElement>(null), { wings, ahead } = s, next = PERKS.find((p) => p.wings > wings), mine = perksOf(store.get().state);
  const press = () => {
    if (ahead) return onFly();
    sound('no');
    say(s.text);
    const el = button.current;
    if (el && !el.dataset.no) {
      el.dataset.no = '1';
      setTimeout(() => { delete el.dataset.no; }, 300);
    }
  };
  const side = (n: number, label: string, name: string) => (
    <div class={`wings-side px ${name}`}><small>{label}</small><b>{trn('wings.n', n)}</b><span>{tr('wings.bonus', { n: bonusText(n, lang) })}</span></div>
  );
  return (
    <>
      <div class="sheet-head">
        <h2>{tr('tab.flight')}</h2>
        <p class="hint" data-good={s.good || undefined}>{s.good && <i class="px go up" aria-hidden="true" />}<span>{s.text}</span></p>
      </div>
      <div class="list flight">
        <div class="wings-duo">
          {side(wings, tr('flight.now'), 'wings-now')}
          {s.open && <><i class="to-right" aria-hidden="true" />{side(wings + ahead, tr('flight.after'), 'wings-after')}</>}
        </div>
        {s.open && (
          <button type="button" class="btn px sun fly" data-guide="fly" aria-disabled={!ahead} data-idle={(ahead > 0 && !s.good) || undefined} ref={button} onClick={press}>
            <b>{tr('flight.go')}</b>{' '}<small>+{trn('wings.n', ahead)}</small>
          </button>
        )}
        <PilotCard onOpen={onPilot} />
        <p class="about">{tr('flight.each', { n: Math.round(WING_BONUS * 100) })}</p>
        {next ? (
          <div class="perk-next">
            <h3>{tr('flight.next')}</h3>
            <b>{nextText(next, env)}</b>
            <span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${step(wings / next.wings)})` }} /></span>
            <span class="tally">{wings + ahead >= next.wings ? tr('flight.soon') : trn('flight.missing', next.wings - wings)}</span>
          </div>
        ) : <p class="perk-next"><b>{tr('flight.all')}</b></p>}
        {mine.length > 0 && (
          <div class="perks">
            <h3>{tr('flight.perks')}</h3>
            <Gifts list={mine.map((p) => [perkText(p, env), false])} />
          </div>
        )}
      </div>
    </>
  );
}

/** `fresh` : gagné avec cet Envol. */
function Gifts({ list }: { list: [text: string, fresh: boolean][] }) {
  const { tr } = useEnv();
  return <ul class="gifts">{list.map(([text, fresh]) => <li key={text} data-done><i class="check px" aria-hidden="true" /><span>{text}</span>{fresh && <span class="tag px">{tr('flight.fresh')}</span>}</li>)}</ul>;
}

/** Un départ se décide : les touchers restent sans effet le temps que la fenêtre soit vue. */
const FLY_SHIELD_MS = 700;

export function FlyScreen({ onClose, onTakeOff }: { onClose(): void; onTakeOff(): void }) {
  const env = useEnv(), { store, lang, tr, trn } = env;
  const s = useShown(store, (v) => {
    const ahead = wingsAhead(v.state);
    return ahead && takeOffOpen(v.state) ? { ahead, wings: v.state.wings, boost: v.state.boost > 0, wait: takeOffAdvised(v.state) ? '' : advice(v, lang, env) } : null;
  });
  if (!s) return null;
  const from = `+${bonusText(s.wings, lang)}`, to = `+${bonusText(s.wings + s.ahead, lang)}`;
  const keep = (['wings', 'miles', 'awards', 'decor', 'boost'] as const).filter((id) => id !== 'boost' || s.boost);
  return (
    <Dialog title={tr('fly.title')} onClose={onClose} shield={FLY_SHIELD_MS} art={<Art sky="dusk" icon="wing" />} actions={<>
      <Button tone="plain" onClick={onClose}>{tr('fly.no')}</Button>
      <button type="button" class="btn px sun" data-fly="go" onClick={onTakeOff}>{tr('flight.go')}</button>
    </>}>
      <Prize tone="wings" icon="wing" label={tr('fly.gain')} value={`+${trn('wings.n', s.ahead)}`} note={tr('fly.bonus', { from, to })} />
      {s.wait && <p class="aside">{s.wait}</p>}
      <div class="fate">
        <div><h3>{tr('fly.lose')}</h3><ul>{(['airport', 'cash', 'levels', 'team'] as const).map((id) => <li key={id}><i class="again" aria-hidden="true" />{tr(`fly.lose.${id}`)}</li>)}</ul></div>
        <div><h3>{tr('fly.keep')}</h3><ul>{keep.map((id) => <li key={id} data-done><i class="check px" aria-hidden="true" />{tr(`fly.keep.${id}`)}</li>)}</ul></div>
      </div>
    </Dialog>
  );
}

/** De retour à l'aérodrome : ce qu'on a gagné pour toujours, et de quoi repartir. */
export function FlownScreen({ gain, onClose }: { gain: number; onClose(): void }) {
  const env = useEnv(), { store, lang, tr, trn } = env;
  // la partie tourne derrière : on montre l'argent du départ, pas un compteur qui file
  const start = useRef(store.get().state).current;
  return (
    <Dialog title={tr('flown.title')} onClose={onClose} shield={FLY_SHIELD_MS} art={<Art sky="day" icon="tourism" party />}
      actions={<Button onClick={onClose}>{tr('flown.go')}</Button>}>
      <p>{trn('flown.text', gain)}</p>
      <Prize tone="wings" icon="wing" label={tr('flown.bonus')} value={`+${bonusText(start.wings, lang)}${lang === 'fr' ? '\u202f' : ''}%`} />
      <div class="perks">
        <h3>{tr('flown.start')}</h3>
        <Gifts list={[[tr('flown.cash', { cash: money(start.cash, lang) }), false], ...perksOf(start).map((p): [string, boolean] => [perkText(p, env), p.wings > start.wings - gain])]} />
      </div>
    </Dialog>
  );
}

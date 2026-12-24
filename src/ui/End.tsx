/** La fin du jeu, ou plutôt ses deux fêtes : tout est construit, puis tout est terminé. Et le chemin qu'il reste jusque-là. */
import { useEffect } from 'preact/hooks';
import { AIRPORTS } from '../content/airports.ts';
import { AWARDS } from '../content/goals.ts';
import { DECORS } from '../content/market.ts';
import { completion, owns, takeOffAdvised } from '../sim/index.ts';
import type { AwardId, GameState } from '../sim/types.ts';
import { Art, Dialog } from './Dialog.tsx';
import { useEnv, useShown } from './env.ts';
import { money, percent } from './format.ts';
import { GUIDE, GUIDE_DONE } from './guide.ts';
import { Button, Icon, Prize } from './parts.tsx';
import { step } from './reward.tsx';

/** Ces fêtes s'ouvrent toutes seules : les touchers en cours visaient autre chose. */
const PARTY_SHIELD_MS = 700;
const AWARD_IDS = Object.keys(AWARDS) as AwardId[], SOLD = Object.values(DECORS).filter((d) => d.miles > 0), PLACES = Object.keys(AIRPORTS).length;

/** Ce que `completion` compte, un nombre à la fois. L'aérodrome est offert : il se montre mais ne compte pas. */
export const shares = (s: GameState): Record<'stars' | 'decor' | 'airports', [done: number, all: number]> => ({
  stars: [AWARD_IDS.reduce((sum, id) => sum + s.stars[id], 0), AWARD_IDS.reduce((sum, id) => sum + AWARDS[id].steps.length, 0)],
  decor: [SOLD.filter((d) => owns(s, d.id)).length, SOLD.length],
  airports: [Math.min(PLACES, s.stats.airports), PLACES],
});

/** Le pourcentage de jeu terminé, et ce qui compte dedans. */
export function Whole() {
  const { store, lang, tr } = useEnv();
  const { part, fill, full, ...counts } = useShown(store, ({ state }) => {
    const { part } = completion(state), { stars, decor, airports } = shares(state);
    return { part: percent(part, lang), fill: step(part), full: part >= 1, stars: stars.join(' / '), decor: decor.join(' / '), airports: airports.join(' / ') };
  })!;
  return (
    <div class="whole" data-full={full || undefined}>
      <Icon name="complete" size={48} />
      <span class="info"><b class="name">{full ? tr('full.title') : tr('full.part', { percent: part })}</b><span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${fill})` }} /></span></span>
      <ul>{(['stars', 'decor', 'airports'] as const).map((id) => <li key={id}><b>{counts[id]}</b> {tr(`full.${id}`)}</li>)}</ul>
    </div>
  );
}

/** Le dernier objectif est atteint. Rien ici ne dépend de l'aéroport : le pilote peut s'envoler derrière. */
export function EndScreen({ sudden, onClose, onFlight }: { sudden: boolean; onClose(): void; onFlight(): void }) {
  const { store, lang, tr, sound } = useEnv(), { total, fly } = useShown(store, ({ state }) => ({ total: money(state.earnedTotal, lang), fly: takeOffAdvised(state) }))!;
  useEffect(() => {
    // vue une fois, elle ne s'ouvrira plus jamais toute seule
    store.setTutorialStep(Math.max(store.get().state.tutorialStep, GUIDE.full));
    if (sudden) sound('star');
  }, []);
  const go = <Button key="go" tone={fly ? 'plain' : 'sun'} onClick={onClose}>{tr('end.go')}</Button>;
  const away = <Button key="fly" tone={fly ? 'sun' : 'plain'} onClick={onFlight}>{tr('end.fly')}</Button>;
  return (
    <Dialog title={tr('end.title')} onClose={onClose} shield={sudden ? PARTY_SHIELD_MS : 0} art={<Art sky="dusk" icon="supersonic" party />}
      actions={fly ? [go, away] : [away, go]}>
      <p>{tr('end.text')}</p>
      <Prize label={tr('end.earned')} value={total} />
      <Whole />
    </Dialog>
  );
}

export function FullScreen({ onClose }: { onClose(): void }) {
  const { store, tr, sound } = useEnv();
  useEffect(() => {
    store.setTutorialStep(GUIDE_DONE);
    sound('star');
  }, []);
  return (
    <Dialog title={tr('full.title')} onClose={onClose} shield={PARTY_SHIELD_MS} art={<Art sky="night" icon="complete" party />}
      actions={<Button onClick={onClose}>{tr('end.go')}</Button>}>
      <p>{tr('full.text')}</p>
      <p class="aside">{tr('full.next')}</p>
    </Dialog>
  );
}

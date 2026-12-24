/** Bandeau du haut : argent, Ailes, Miles, réglages et objectif. */
import type { RefObject } from 'preact';
import type { View } from '../app/types.ts';
import { autoOn, completion, dailyReady, goalsOpen, rewardWaits, timedBoost } from '../sim/index.ts';
import { goalOf } from './goal.ts';
import { countdown, percent, rate, tally } from './format.ts';
import { useEnv, useShown } from './env.ts';
import { Counter, Icon } from './parts.tsx';

interface HudProps {
  /** le montant lu à voix haute, écrit par App toutes les 10 secondes au plus */
  purse: RefObject<HTMLSpanElement | null>;
  onSettings(): void;
  onGoal(): void;
  onWings(): void;
  /** ouvre les Objectifs */
  onMiles(): void;
}

/** Ce qui rentre vraiment chaque seconde, rush et boost compris. */
export const incomeOf = ({ state, flow }: View): number => flow.income * timedBoost(state);

export function Hud({ purse, onSettings, onGoal, onWings, onMiles }: HudProps) {
  const { store, lang, tr } = useEnv();
  const { income, unsaved, wings, miles, waits, full } = useShown(store, (v) => ({
    income: rate(incomeOf(v), lang), unsaved: v.save === 'unavailable', wings: tally(v.state.wings, lang),
    miles: goalsOpen(v.state) ? tally(v.state.miles, lang) : null, waits: rewardWaits(v.state, v.today) && (!autoOn(v.state, 'chores') || dailyReady(v.state, v.today)), full: completion(v.state).part >= 1,
  }))!;
  return (
    <header class="hud" data-part="hud" aria-label={tr('hud.label')}>
      <div class="pill px cash">
        <Coin />
        <span class="purse" aria-hidden="true">
          <b><Counter /></b>
          <small>{income}</small>
        </span>
        <span class="sr" aria-live="polite" ref={purse} />
      </div>
      <button type="button" class="pill px mini wings-pill" onClick={onWings} aria-label={tr('hud.wingsLabel', { n: wings })}>
        <Icon name="wing" />
        <span><b>{wings}</b><small>{tr('hud.wings')}</small></span>
      </button>
      {miles !== null && (
        <button type="button" class="pill px mini miles-pill" data-guide="goals" onClick={onMiles} aria-label={tr(waits ? 'hud.milesWait' : full ? 'hud.milesFull' : 'hud.milesLabel', { n: miles })}>
          <Icon name="miles" />
          <span><b>{miles}</b><small>{tr('hud.miles')}</small></span>
          {/* le jeu terminé à 100 % : cette étoile ne s'en va plus */}
          {full && <i class="medal" data-on aria-hidden="true" />}
          {waits && <span class="dot px new" aria-hidden="true">+</span>}
        </button>
      )}
      <button type="button" class="pill px gear" onClick={onSettings} aria-label={tr(unsaved ? 'hud.settingsAlert' : 'hud.settings')}>
        <Icon name="settings" />
        {unsaved && <span class="dot px" aria-hidden="true">!</span>}
      </button>
      <GoalBar onOpen={onGoal} />
    </header>
  );
}

/** La pièce laisse sa place à « ×2 » ou « ×4 » et au temps qui reste à ce rythme : le premier des deux qui s'arrête le fait changer. */
function Coin() {
  const { store } = useEnv(), { times, left } = useShown(store, ({ state }) => {
    const running = [state.rush, state.boost].filter((sec) => sec > 0);
    return { times: timedBoost(state), left: running.length ? countdown(Math.min(...running)) : '' };
  })!;
  if (!left) return <Icon name="coin" />;
  return <span class="rush px" aria-hidden="true"><b>×{times}</b>{' '}<small>{left}</small></span>;
}

function GoalBar({ onOpen }: { onOpen(): void }) {
  const { store, lang, tr } = useEnv();
  // La barre avance avec le pourcentage affiché : elle ne bouge que cent fois par aéroport.
  const goal = useShown(store, (v) => {
    const g = goalOf(v.state), levels = g.progress >= 1 && !g.ready;
    return {
      // le pilote déménagera tout seul dans un instant : inutile d'agiter un gros bouton
      next: g.next, ready: g.ready, call: g.ready && g.next !== null && !autoOn(v.state, 'move'), levels, level: g.level, part: percent(g.progress, lang), tally: `${g.servicesReady}/${g.services}`,
      fill: levels ? g.servicesReady / g.services : Math.floor(g.progress * 100) / 100,
    };
  })!;
  const name = tr(goal.next ? `airport.${goal.next}` : 'hud.goalLast');
  if (goal.call) {
    return (
      <button type="button" class="goal go btn px sun" data-guide="goal" onClick={onOpen}>
        {tr('hud.goalMove')}<small>{name}</small>
      </button>
    );
  }
  const left = goal.ready ? tr('hud.goalDone') : goal.levels ? tr('hud.goalLevels', { level: goal.level }) : name;
  const right = goal.levels ? goal.tally : goal.part;
  return (
    <button type="button" class="goal" data-guide="goal" data-done={goal.ready || undefined} onClick={onOpen}
      aria-label={goal.ready || goal.levels || !goal.next ? `${left} ${right}` : tr('hud.goalLabel', { name, percent: goal.part })}>
      <span class="goal-bar px">
        <i style={{ transform: `scaleX(${goal.fill})` }} />
        <span>{left}</span><span>{right}</span>
      </span>
    </button>
  );
}

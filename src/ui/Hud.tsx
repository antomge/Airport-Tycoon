/** Bandeau du haut : argent, Ailes, réglages et objectif. */
import type { RefObject } from 'preact';
import type { View } from '../app/types.ts';
import { RUSH_BOOST } from '../content/events.ts';
import { goalOf } from './goal.ts';
import { percent, rate } from './format.ts';
import { useEnv, useShown } from './env.ts';
import { Counter, Icon } from './parts.tsx';

interface HudProps {
  /** le montant lu à voix haute, écrit par App toutes les 10 secondes au plus */
  purse: RefObject<HTMLSpanElement | null>;
  onSettings(): void;
  onGoal(): void;
  onWings(): void;
}

/** Ce qui rentre vraiment chaque seconde : le double pendant un rush. */
export const incomeOf = ({ state, flow }: View): number => flow.income * (state.rush > 0 ? RUSH_BOOST : 1);

export function Hud({ purse, onSettings, onGoal, onWings }: HudProps) {
  const { store, lang, tr } = useEnv();
  const { income, unsaved } = useShown(store, (v) => ({ income: rate(incomeOf(v), lang), unsaved: v.save === 'unavailable' }))!;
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
      <button type="button" class="pill px wings" onClick={onWings} aria-label={tr('hud.wingsLabel')}>
        <Icon name="wing" />
        <span><b>0</b><small>{tr('hud.wings')}</small></span>
      </button>
      <button type="button" class="pill px gear" onClick={onSettings} aria-label={tr(unsaved ? 'hud.settingsAlert' : 'hud.settings')}>
        <Icon name="settings" />
        {unsaved && <span class="dot px" aria-hidden="true">!</span>}
      </button>
      <GoalBar onOpen={onGoal} />
    </header>
  );
}

/** La pièce laisse sa place à « ×2 » et au temps qui reste : le rush se lit à côté du revenu, sans rien déplacer. */
function Coin() {
  const { store, tr } = useEnv(), { left } = useShown(store, (v) => ({ left: Math.ceil(v.state.rush) }))!;
  if (!left) return <Icon name="coin" />;
  return <span class="rush px" aria-hidden="true"><b>×{RUSH_BOOST}</b>{' '}<small>{tr('hud.rush', { time: left })}</small></span>;
}

function GoalBar({ onOpen }: { onOpen(): void }) {
  const { store, lang, tr } = useEnv();
  // La barre avance avec le pourcentage affiché : elle ne bouge que cent fois par aéroport.
  const goal = useShown(store, (v) => {
    const g = goalOf(v.state), levels = g.progress >= 1 && !g.ready;
    return {
      next: g.next, ready: g.ready, levels, level: g.level, part: percent(g.progress, lang), tally: `${g.servicesReady}/${g.services}`,
      fill: levels ? g.servicesReady / g.services : Math.floor(g.progress * 100) / 100,
    };
  })!;
  const name = tr(goal.next ? `airport.${goal.next}` : 'airport.international');
  if (goal.ready && goal.next) {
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
      aria-label={goal.ready || goal.levels ? `${left} ${right}` : tr('hud.goalLabel', { name, percent: goal.part })}>
      <span class="goal-bar px">
        <i style={{ transform: `scaleX(${goal.fill})` }} />
        <span>{left}</span><span>{right}</span>
      </span>
    </button>
  );
}

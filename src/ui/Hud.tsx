/** Bandeau du haut : argent, Ailes, réglages et objectif. */
import type { RefObject } from 'preact';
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

export function Hud({ purse, onSettings, onGoal, onWings }: HudProps) {
  const { store, lang, tr } = useEnv();
  const { income, unsaved } = useShown(store, (v) => ({ income: rate(v.flow.income, lang), unsaved: v.save === 'unavailable' }))!;
  return (
    <header class="hud" data-part="hud" aria-label={tr('hud.label')}>
      <div class="pill px cash">
        <Icon name="coin" />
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
  const name = tr(goal.next ? `airport.${goal.next}` : 'airport.national');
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

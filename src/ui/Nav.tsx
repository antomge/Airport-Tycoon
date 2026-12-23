/** Les cinq onglets : en bas sur téléphone, à gauche sur grand écran. */
import type { View } from '../app/types.ts';
import { TEAM } from '../content/team.ts';
import { airportOf, autoOn, costOf, elementOf, takeOffAdvised, teamCost, teamOpen } from '../sim/index.ts';
import { useEnv, useShown } from './env.ts';
import { Icon } from './parts.tsx';
import { tends } from './pilot.ts';
import { TABS, TAB_OF, isLocked, type TabId } from './tabs.ts';

/** Ce que les onglets signalent : une nouveauté à portée de bourse, le bon moment pour s'envoler, et l'endroit du goulot. Rien de ce que le pilote fait déjà. */
function signs({ state, alert }: View) {
  const opens = (id: TabId) => !tends(state, id) && airportOf(state).elements.some((e) =>
    TAB_OF[e.family] === id && !state.levels[e.id] && costOf(state, e.id, 1) <= state.cash);
  const team = teamOpen(state) && !tends(state, 'team') && Object.values(TEAM).some(({ id }) => !state.team[id] && teamCost(state, id) <= state.cash);
  return { shops: opens('shops'), planes: opens('planes'), team, flight: takeOffAdvised(state) && !autoOn(state, 'fly'), teamShut: isLocked('team', state), flightShut: isLocked('flight', state), slow: alert && !autoOn(state, 'build') && TAB_OF[elementOf(state, alert).family] };
}

/** `seen` : le conseil de s'envoler a déjà été vu, inutile d'insister. */
export function Nav({ tab, seen, onTab }: { tab: TabId; seen: boolean; onTab(tab: TabId): void }) {
  const { store, tr } = useEnv();
  const { slow, teamShut, flightShut, ...news } = useShown(store, signs)!;
  const opens = (id: TabId) => id in news && news[id as keyof typeof news] && !(id === 'flight' && seen);

  const onKeyDown = (e: KeyboardEvent) => {
    const at = TABS.indexOf(tab), last = TABS.length - 1;
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (at === last ? 0 : at + 1)
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (at === 0 ? last : at - 1)
      : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    const next = TABS[to];
    if (!next) return;
    e.preventDefault();
    onTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div class="nav" data-part="nav" role="tablist" aria-label={tr('tab.label')} onKeyDown={onKeyDown}>
      {TABS.map((id) => {
        const locked = id === 'team' ? teamShut : id === 'flight' && flightShut, fresh = !locked && id !== tab && opens(id);
        const note = locked ? 'tab.locked' : fresh ? (id === 'team' ? 'tab.hire' : id === 'flight' ? 'tab.fly' : 'tab.new') : id === slow && id !== tab ? 'tab.slow' : null;
        return (
          <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={id === tab} aria-controls="panel"
            tabIndex={id === tab ? 0 : -1} data-guide={`tab-${id}`} data-locked={locked || undefined} onClick={() => onTab(id)}>
            <Icon name={id} />
            <span class="tab-name">{tr(`tab.${id}`)}</span>
            {note && <span class="sr">, {tr(note)}</span>}
            {fresh && <span class="dot px new" aria-hidden="true">+</span>}
            {note === 'tab.slow' && <span class="dot px" aria-hidden="true">!</span>}
            {locked && <span class="padlock" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

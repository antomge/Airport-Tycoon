/** Les cinq onglets : en bas sur téléphone, à gauche sur grand écran. */
import type { View } from '../app/types.ts';
import { airportOf, costOf, elementOf } from '../sim/index.ts';
import { useEnv, useShown } from './env.ts';
import { Icon } from './parts.tsx';
import { TABS, TAB_OF, isListTab, type TabId } from './tabs.ts';

/** Ce que les onglets signalent : une nouveauté à portée de bourse, et l'endroit du goulot. */
function signs({ state, flow }: View) {
  const opens = (id: TabId) => airportOf(state).elements.some((e) =>
    TAB_OF[e.family] === id && !state.levels[e.id] && costOf(state, e.id, 1) <= state.cash);
  return { shops: opens('shops'), planes: opens('planes'), slow: flow.bottleneck && TAB_OF[elementOf(state, flow.bottleneck).family] };
}

export function Nav({ tab, onTab }: { tab: TabId; onTab(tab: TabId): void }) {
  const { store, tr } = useEnv();
  const { shops, planes, slow } = useShown(store, signs)!;
  const opens = (id: TabId) => (id === 'shops' && shops) || (id === 'planes' && planes);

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
        const locked = !isListTab(id), note = locked ? 'tab.locked' : id === tab ? null : opens(id) ? 'tab.new' : id === slow ? 'tab.slow' : null;
        return (
          <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={id === tab} aria-controls="panel"
            tabIndex={id === tab ? 0 : -1} data-guide={`tab-${id}`} data-locked={locked || undefined} onClick={() => onTab(id)}>
            <Icon name={id} />
            <span class="tab-name">{tr(`tab.${id}`)}</span>
            {note && <span class="sr">, {tr(note)}</span>}
            {note === 'tab.new' && <span class="dot px new" aria-hidden="true">+</span>}
            {note === 'tab.slow' && <span class="dot px" aria-hidden="true">!</span>}
            {locked && <span class="padlock" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

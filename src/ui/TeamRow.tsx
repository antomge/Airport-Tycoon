/** La fiche d'un responsable : l'effet qu'il a déjà, son prix et ce qu'il rapportera, comme partout ailleurs. */
import { HELP_SHARE } from '../content/events.ts';
import { TEAM } from '../content/team.ts';
import type { View } from '../app/types.ts';
import type { Lang } from '../content/i18n.ts';
import { teamCost, teamGain } from '../sim/index.ts';
import type { TeamId } from '../sim/types.ts';
import { count } from './format.ts';
import { useEnv, useShown } from './env.ts';
import { NOTHING } from './gain.ts';
import { CALM_MS } from './pilot.ts';
import { BuyButton, Frame, Wait, offerOf, useParty } from './Row.tsx';
import { TAB_OF } from './tabs.ts';

function shownOf({ state }: View, id: TeamId, lang: Lang, tended: boolean) {
  const gain = teamGain(state, id);
  return offerOf({ level: state.team[id], n: 1, cost: teamCost(state, id), gain, idle: gain < NOTHING }, state.cash, lang, tended);
}

export function TeamRow({ id, open, tended, onPick }: { id: TeamId; open: boolean; tended: boolean; onPick(): void }) {
  const { store, lang, tr, say, sound } = useEnv(), { family, perLevel } = TEAM[id];
  const shown = useShown(store, (v) => shownOf(v, id, lang, tended), tended ? CALM_MS : 0)!, party = useParty();
  const { level, idle } = shown, name = tr(`team.${id}`);
  const help = tr(`team.help.${id}`, { n: count(Math.round(HELP_SHARE * 100), lang) });
  const effect = (at: number) => tr('team.effect', { what: tr(`tab.${TAB_OF[family]}`), n: count(Math.round(perLevel * at * 100), lang) });

  const hire = () => {
    if (!store.hire(id)) return false;
    party.start(level === 0 ? tr('row.hired') : null, level + 1);
    sound(level === 0 ? 'hire' : 'buy');
    say(level === 0 ? tr('buy.hired', { name }) : tr('buy.done', { name, level: store.get().state.team[id] }));
    return true;
  };
  const missing = () => teamCost(store.get().state, id) - store.get().state.cash;

  return (
    <Frame id={id} icon={`team-${id}`} name={name} fresh={level === 0} open={open} party={party} onPick={onPick}
      buy={<BuyButton id={id} offer={shown} verb={tr('buy.hire')} label={tr(level === 0 ? 'buy.hireLabel' : 'buy.upLabel', { name })} buy={hire} missing={missing} />}
      more={<>
        {idle && <>{tr(family === 'shop' ? 'team.noShop' : 'team.fullPlanes')} </>}
        {tr('team.next', { level: level + 1, effect: effect(level + 1) })} {idle && `${help} `}{tr('team.share')}
      </>}>
      {level > 0 && <span class="meta effect"><span>{tr('row.level', { level })} · </span><span>{effect(level)}</span></span>}
      {idle ? <Wait>{tr(family === 'shop' ? 'row.waitsShop' : 'row.waitsPlanes')}</Wait> : <span class="about">{help}</span>}
      {level === 0 && <span class="meta gain">{shown.gain}</span>}
    </Frame>
  );
}

/** Prise en main : quelle étape afficher, et quel bouton montrer. Rien ici ne touche à l'écran. */
import type { View } from '../app/types.ts';
import type { Key } from '../content/i18n.ts';
import { airportOf, autoOpen, costOf, elementOf, goalsOpen, takeOffAdvised } from '../sim/index.ts';
import type { ElementId } from '../sim/types.ts';
import { nextUp, pays } from './gain.ts';
import { TAB_OF, type TabId } from './tabs.ts';

/** Les cinq étapes, dans l'ordre où le joueur en a besoin, puis trois découvertes, bien plus tard : une phrase chacune, une seule fois. `end` et `full` n'ont pas de bulle : ce sont les deux fêtes, le dernier objectif puis les 100 %, à ne montrer qu'une fois elles aussi. */
export const GUIDE = { checkin: 0, plane: 1, goal: 2, slow: 3, vending: 4, goals: 5, flight: 6, auto: 7, end: 8, full: 9 } as const;
/** la prise en main est finie */
export const GUIDE_END = GUIDE.goals;
/** il n'y a plus rien à découvrir ni à fêter */
export const GUIDE_DONE = GUIDE.full + 1;

/** L'étape en cours, en sautant ce que le joueur a déjà fait, dans n'importe quel ordre. */
export function guideStep({ state: s, alert }: Pick<View, 'state' | 'alert'>): number {
  if (s.tutorialStep >= GUIDE_END) {
    const step = Math.min(s.tutorialStep, GUIDE_DONE);
    // des Ailes : il s'est déjà envolé, conseillé ou non
    return step === GUIDE.flight && s.wings > 0 ? GUIDE.auto : step;
  }
  if (s.airport !== 'aerodrome') return GUIDE_END;
  const improved = (id: ElementId) => (s.levels[id] ?? 0) > elementOf(s, id).startLevel;
  // La règle du plus lent s'explique au premier goulot ou au premier « +0 $/s ». S'ils ne sont pas venus à temps, on ne retient pas la boutique pour lui.
  const smooth = !alert && s.cash >= costOf(s, 'vending', 1);
  const done = [improved('checkin'), improved('tourism'), false, smooth || improved('vending'), improved('vending')];
  let step = Math.max(0, s.tutorialStep);
  while (done[step]) step++;
  return Math.min(step, GUIDE_END);
}

export interface Cue {
  text: Key;
  /** valeur de l'attribut data-guide du vrai bouton */
  target: string;
  /** l'étape s'explique et se termine par « Compris ! » */
  ok: boolean;
}

/** La bulle à afficher selon l'étape et l'onglet ouvert. Rien tant que le joueur ne peut pas agir. */
export function guideCue({ state, flow, alert }: Pick<View, 'state' | 'flow' | 'alert'>, step: number, tab: TabId): Cue | null {
  const affords = (id: ElementId) => state.cash >= costOf(state, id, 1);
  if (step === GUIDE.checkin) {
    return tab === 'services'
      ? { text: 'tuto.checkin', target: 'buy-checkin', ok: false }
      : { text: 'tuto.checkinTab', target: 'tab-services', ok: false };
  }
  if (step === GUIDE.slow && alert) {
    const home = TAB_OF[elementOf(state, alert).family];
    if (home === 'planes') return { text: 'tuto.slowPlane', target: tab === home ? 'slow' : 'tab-planes', ok: true };
    return tab === home
      ? { text: 'tuto.slow', target: 'slow', ok: true }
      : { text: 'tuto.slowTab', target: 'tab-services', ok: false };
  }
  // Pas de goulot, mais un bouton n'annonce aucun gain : c'est le moment de dire pourquoi, sans changer d'onglet.
  // La phrase du haut doit nommer le plus lent, puisque la bulle le montre.
  if (step === GUIDE.slow && tab === 'services' && flow.bottleneck && elementOf(state, flow.bottleneck).family === 'service' && nextUp({ state, flow })[0] === flow.bottleneck
    && airportOf(state).elements.some((e) => e.family === 'service' && !pays(state, e.id))) return { text: 'tuto.rule', target: 'next', ok: true };
  if (step === GUIDE.plane && affords('tourism')) {
    return tab === 'planes'
      ? { text: 'tuto.plane', target: 'buy-tourism', ok: false }
      : { text: 'tuto.planeTab', target: 'tab-planes', ok: false };
  }
  if (step === GUIDE.goal) return { text: 'tuto.goal', target: 'goal', ok: true };
  if (step === GUIDE.goals && goalsOpen(state)) return { text: 'tuto.goals', target: 'goals', ok: true };
  if (step === GUIDE.flight && tab !== 'flight' && takeOffAdvised(state)) return { text: 'tuto.flight', target: 'tab-flight', ok: true };
  if (step === GUIDE.auto && autoOpen(state, 'build')) return { text: 'tuto.auto', target: tab === 'flight' ? 'auto' : 'tab-flight', ok: true };
  if (step === GUIDE.vending && affords('vending')) {
    return tab === 'shops'
      ? { text: 'tuto.vending', target: 'buy-vending', ok: false }
      : { text: 'tuto.vendingTab', target: 'tab-shops', ok: false };
  }
  return null;
}

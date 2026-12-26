import { describe, expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { AUTO_SEC, PERKS, WING_UNIT } from '../content/envol.ts';
import { EVENTS } from '../content/events.ts';
import { AWARDS } from '../content/goals.ts';
import { TEAM } from '../content/team.ts';
import { AUTOS, autoOn, autoOpen, autoStep, computeFlow, costOf, createState, incomeOf, live, move, offline, perk, play, playBot, readyToFly, refill, savingFor, secondsToEarn, setAuto, startLevels, takeOff, takeOffHold, tick } from './index.ts';
import type { AirportId, AutoId, ElementId, GameState, Mission } from './index.ts';
import { bestDeal } from './deals.ts';
import { testState, useRoundNumbers } from './fixture.ts';

/** Ailes qui débloquent `n` étages. */
const winged = (n: number): number => PERKS.find((p) => p.kind === 'auto' && p.value === n)!.wings;
const on = (...ids: AutoId[]): GameState['auto'] => Object.fromEntries(AUTOS.map((id) => [id, ids.includes(id)])) as GameState['auto'];
/** L'aéroport d'essai, 106 $ par minute sans les Ailes, avec ces étages allumés et tous débloqués jusqu'au dernier d'entre eux. */
const state = (ids: AutoId[], patch: Partial<GameState> = {}, levels: GameState['levels'] = {}, cash = 100): GameState =>
  testState(levels, cash, { auto: on(...ids), wings: winged(Math.max(...ids.map((id) => AUTOS.indexOf(id) + 1))), nextEvent: 1e9, ...patch });
const changed = (a: GameState, b: GameState) => (Object.keys(b.levels) as ElementId[]).filter((id) => a.levels[id] !== b.levels[id]);
const FAMILY = (s: GameState, id: ElementId) => AIRPORTS[s.airport].elements.find((e) => e.id === id)!.family;
/** Un pas du pilote. */
const beat = (s: GameState) => live(s, AUTO_SEC);

describe('les étages', () => {
  useRoundNumbers();

  test('un par un avec les Ailes ; un interrupteur seul ne suffit pas, les Ailes seules non plus', () => {
    for (const [i, id] of AUTOS.entries()) {
      const at = (wings: number): GameState => ({ ...createState(0), wings });
      expect([autoOpen(at(winged(i + 1) - 1), id), autoOpen(at(winged(i + 1)), id)], id).toEqual([false, true]);
      expect(setAuto(at(winged(i + 1) - 1), id, true)).toBeNull();
      const lit = setAuto(at(winged(i + 1)), id, true)!;
      expect(lit.auto).toEqual(on(id));
      expect([autoOn(lit, id), autoOn(at(winged(i + 1)), id), autoOn({ ...lit, wings: 0 }, id)]).toEqual([true, false, false]);
    }
  });

  test('éteint, ou allumé mais pas encore débloqué : la partie avance exactement comme sans pilote', () => {
    const s = state(AUTOS.slice(), { earnedHere: 1000, event: { kind: 'bag', left: 4 }, missions: [] }, { checkin: 2, baggage: 2, gate: 2 }, 1e6);
    for (const idle of [{ ...s, auto: on() }, { ...s, wings: winged(1) - 1 }]) {
      expect(autoStep(idle)).toEqual(refill(idle));
      expect(live(idle, 30)).toEqual(refill(play(idle, 30)));
      expect(offline(idle, 3_600_000).state).toEqual({ ...tick(idle, 3600), playedSec: 0, event: null });
    }
  });

  test('« build » : la meilleure affaire parmi services et avions, et jamais une boutique', () => {
    // turbopropulseur : 40 $ pour 80 $ par minute de plus, aucune autre affaire n'est remboursée plus tôt
    const s = state(['build']), after = beat(s);
    expect(changed(s, after)).toEqual(['turboprop']);
    expect(after.cash).toBeCloseTo(100 - 40 + computeFlow(s).income * AUTO_SEC, 6);
    // la boutique serait de loin le meilleur achat : il continue avec le reste au lieu de l'attendre
    const rich = state(['build'], {}, { checkin: 60, baggage: 60, gate: 60, tourism: 60, turboprop: 60 }, 0);
    expect(incomeOf(rich, { ...rich.levels, vending: 1 }) - incomeOf(rich)).toBeGreaterThan(0.05 * incomeOf(rich));
    const later = live(rich, 6 * 3600), bought = changed(rich, later);
    expect(bought.length).toBeGreaterThan(2);
    expect(bought.map((id) => FAMILY(later, id))).not.toContain('shop');
    expect(later.team).toEqual(rich.team);
  });

  test('« grow » : boutiques et équipe, et rien d’autre, même sans « build »', () => {
    // le distributeur coûte 60 $ et rapporte 28 $ par minute ; pas d'équipe à l'aérodrome
    const s = state(['grow']), after = beat(s);
    expect(changed(s, after)).toEqual(['vending']);
    expect(after.cash).toBeCloseTo(100 - 60 + computeFlow(s).income * AUTO_SEC, 6);
    const later = live(state(['grow'], { airport: 'regional' }), 3600);
    expect(changed(s, later)).toEqual(['vending']);
    // l'équipe se recrute quand elle rapporte plus que la boutique, et compte dans les records
    expect(later.team.services + later.team.shops + later.team.runway).toBeGreaterThan(2);
    expect(later.stats.team).toBe(later.team.services + later.team.shops + later.team.runway);
  });

  test('une nouveauté devenue dérisoire s’ouvre aussitôt, même si autre chose rapporte plus ; mais jamais celle d’un étage éteint', () => {
    // un étage de plus donne des Ailes : tout l'aérodrome tient dans une seconde de revenu
    const old = { checkin: 150, baggage: 150, gate: 150, tourism: 150 }, s = state(['build', 'grow'], { wings: winged(5) }, old, 0);
    const shown = live(s, 3 * AUTO_SEC);
    expect(Math.min(shown.levels.turboprop!, shown.levels.vending!)).toBeGreaterThan(0);
    expect(live(state(['build'], { wings: winged(5) }, old, 0), 3 * AUTO_SEC).levels.vending ?? 0).toBe(0);
    expect(live(state(['grow'], { wings: winged(5) }, old, 0), 3 * AUTO_SEC).levels.turboprop ?? 0).toBe(0);
  });

  test('goulots à égalité : il les améliore ensemble, ou pas du tout', () => {
    // enregistrement 24, bagages 24, porte 24, avions 30 : un seul des trois ne rapporterait rien
    const s = state(['build'], {}, { checkin: 4, baggage: 3, gate: 2, tourism: 3 }, 0);
    let now = s;
    while (now.levels === s.levels) now = beat(now);
    if (changed(s, now).some((id) => FAMILY(s, id) === 'service')) expect(changed(s, now)).toEqual(expect.arrayContaining(['checkin', 'baggage', 'gate']));
    expect(incomeOf(now)).toBeGreaterThan(incomeOf(s));
    // sans avion à acheter, c'est bien le lot des trois qu'il choisit
    const planes = { turboprop: 200, tourism: 200 }, tied = state(['build'], {}, { checkin: 4, baggage: 3, gate: 2, ...planes }, 60);
    expect(changed(tied, beat(tied))).toEqual(['checkin', 'baggage', 'gate']);
  });

  test('« chores » : la petite action, une fois que le joueur a eu la moitié du temps pour la faire', () => {
    const { stays, worth } = EVENTS.bag, s = state(['chores'], { event: { kind: 'bag', left: stays } }), waiting = live(s, stays / 2 - 1);
    expect(waiting.event).toEqual({ kind: 'bag', left: stays / 2 + 1 });
    const done = live(waiting, AUTO_SEC + 1);
    expect([done.event, done.stats.bag, countGain(done, s)]).toEqual([null, 1, expect.closeTo(computeFlow(s).income * (worth + stays / 2 + AUTO_SEC), 4)]);
    // autoStep, lui, n'attend rien
    expect(autoStep(s)).toMatchObject({ event: null, stats: { bag: 1 } });
  });
  const countGain = (after: GameState, before: GameState) => after.cash - before.cash;

  test('« chores » : missions et étoiles, chacune payée une fois ; d’autres missions prennent la suite', () => {
    const mission: Mission = { kind: 'pax', from: 0, target: 10, miles: 3 };
    const base = state(['chores'], { missions: [mission, { ...mission, kind: 'flights', target: 1e9 }], miles: 7, pax: 10, earnedTotal: 1e5 });
    const s = { ...base, stats: { ...base.stats, bag: AWARDS.bag.steps[1] } }, after = beat(s);
    // deux étoiles de bagagiste, celle des passagers n'est pas encore là
    expect(after.miles).toBe(7 + 3 + AWARDS.bag.miles[0] + AWARDS.bag.miles[1]);
    expect(after.stars).toEqual({ ...s.stars, bag: 2 });
    expect(after.missions).toHaveLength(3);
    expect(after.missions[1]).toEqual(s.missions[1]);
    expect(beat(after).miles).toBe(after.miles);
    // ni achat, ni déménagement
    expect(after.levels).toBe(s.levels);
  });

  const ready = { earnedHere: 1000 }, grown = { checkin: 2, baggage: 2, gate: 2 };
  test('« move » : dès que l’objectif est atteint, et seulement là', () => {
    const s = state(['move'], ready, grown, 50), after = beat(s);
    expect(after.airport).toBe('regional');
    expect(after).toEqual(refill(move(play(s, AUTO_SEC))!));
    // les Ailes de cet étage rapportent des millions par seconde : un objectif à leur taille, mille secondes de revenu
    const rate = computeFlow(s).income;
    AIRPORTS.aerodrome = { ...AIRPORTS.aerodrome, goal: 1000 * rate };
    for (const early of [state(['move'], { earnedHere: 500 * rate }, grown), state(['move'], { earnedHere: 2000 * rate }, { ...grown, gate: 1 })]) expect(beat(early).airport).toBe('aerodrome');
    // le moment exact : il manque 100 secondes de revenu
    const soon = state(['move'], { earnedHere: 900 * rate }, grown);
    expect(live(soon, 99).airport).toBe('aerodrome');
    expect(live(soon, 100 + AUTO_SEC).stats.airports).toBeGreaterThan(1);
  });

  test('« fly » : quand le jeu le conseille, et seulement là', () => {
    const wings = winged(5), at = (times: number, patch: Partial<GameState> = {}) =>
      state(['fly'], { airport: 'regional', earnedTotal: (wings * times) ** 2 * WING_UNIT, earnedRun: 1, ...patch }, {}, 0);
    const go = beat(at(3));
    expect([go.airport, go.stats.takeoffs, go.auto.fly]).toEqual(['aerodrome', 1, true]);
    expect(go.wings / (3 * wings)).toBeCloseTo(1, 9);
    expect(beat(at(2)).stats.takeoffs).toBe(0);
    expect(beat(at(3, { airport: 'aerodrome' })).stats.takeoffs).toBe(0);
  });

  test('« fly », prochain aéroport tout proche : il attend s’il sait y déménager, services compris, sinon il s’envole ; et on peut le savoir avant de l’allumer', () => {
    const wings = winged(5), { goal } = AIRPORTS.hub;
    for (const [ids, leaves] of [[['move', 'build'], false], [['move'], true], [['build'], true], [[], true]] as [AutoId[], boolean][]) {
      const s: GameState = { ...createState(0), airport: 'hub', wings, levels: Object.fromEntries(AIRPORTS.hub.elements.map((e) => [e.id, 150])), earnedTotal: (3 * wings) ** 2 * WING_UNIT, earnedHere: goal, cash: 0, nextEvent: 1e9, auto: on(...ids) };
      expect(takeOffHold(s)).toBe('next');
      expect(readyToFly(s), ids.join()).toBe(leaves);
      expect(beat({ ...s, auto: on(...ids, 'fly') }).stats.takeoffs, ids.join()).toBe(leaves ? 1 : 0);
    }
  });

  test('allumé alors que tout est déjà prêt : le geste tombe au battement suivant, pas une minute plus tard', () => {
    const wings = winged(5), missions: Mission[] = [{ kind: 'pax', from: 0, target: 1, miles: 3 }];
    const cases: [AutoId, Partial<GameState>, (s: GameState) => boolean][] = [
      ['move', ready, (s) => s.airport === 'regional'],
      ['fly', { airport: 'regional', earnedTotal: (3 * wings) ** 2 * WING_UNIT }, (s) => s.stats.takeoffs === 1],
      ['chores', { missions, pax: 5 }, (s) => s.miles > 0],
      ['build', {}, (s) => s.stats.bought > 0],
      ['grow', {}, (s) => s.stats.bought > 0],
    ];
    for (const [id, patch, done] of cases) for (const at of [0, 1234, 58_900]) {
      // une minute de jeu, interrupteur éteint, puis le joueur l'allume ; la boucle avance par dixièmes de seconde
      let s = live(testState(grown, 100, { ...patch, wings, nextEvent: 1e9, lastSeen: at }), 60);
      s = setAuto(s, id, true)!;
      let steps = 0;
      while (!done(s) && steps < 1000) { s = live(s, 0.1); steps++; }
      expect(steps, `${id} à ${at}`).toBeLessThanOrEqual(AUTO_SEC * 10 + 1);
    }
  });
});

/** De vraies parties : chaque aéroport, avec les Ailes et les niveaux qu'on peut y avoir. */
const ALL = Object.keys(AIRPORTS) as AirportId[];
let seed = 11;
const dice = (n: number): number => (seed = (seed * 48_271) % 2_147_483_647) % n;
const anywhere = (airport: AirportId, wings: number, ids: readonly AutoId[]): GameState => {
  const { elements, startCash } = AIRPORTS[airport], about = 1 + dice(150);
  return {
    ...createState(0), airport, wings, earnedTotal: wings ** 2 * WING_UNIT, cash: startCash * 10 ** dice(4), auto: on(...ids), seed: 1 + dice(1e6),
    levels: Object.fromEntries(elements.map((e) => [e.id, e.family === 'service' || e.startLevel > 0 ? about + dice(9) : dice(3) * dice(40)])),
    team: { services: dice(40), shops: dice(40), runway: dice(40) },
  };
};

describe('dans les vrais aéroports', () => {
  test('jamais un achat sans gain, jamais d’argent négatif, jamais un Mile dépensé', () => {
    for (const ids of [['build'], ['grow'], ['build', 'grow'], ['build', 'grow', 'chores']] as AutoId[][]) for (const airport of ALL) for (let k = 0; k < 4; k++) {
      let s = anywhere(airport, airport === 'megahub' ? 1e14 : winged(5), ids), bought = 0;
      for (let i = 0; i < 40; i++) {
        const after = offline(s, s.lastSeen + 60_000).state;
        if (after.stats.bought > s.stats.bought) {
          bought++;
          expect(incomeOf(after), `${ids} ${airport}`).toBeGreaterThan(incomeOf(s));
        }
        expect(after.cash).toBeGreaterThanOrEqual(0);
        expect(after.miles).toBeGreaterThanOrEqual(s.miles);
        const touched = changed(s, after).map((id) => FAMILY(s, id));
        if (!ids.includes('grow')) { expect(touched).not.toContain('shop'); expect(after.team).toEqual(s.team); }
        if (!ids.includes('build')) expect(touched.every((f) => f === 'shop')).toBe(true);
        s = after;
      }
      expect(bought, `${ids} ${airport}`).toBeGreaterThan(0);
    }
  });

  test('jamais bloqué par un arrondi : aucun lot ne contient un achat de zéro niveau, et chacun passe', () => {
    let deals = 0;
    // des services au même palier, une équipe quelconque, des avions à foison : c'est là que les débits tombent juste
    for (const airport of ALL) for (let k = 0; k < 200; k++) {
      const level = { service: [10, 25, 50, 100, 200][k % 5]!, shop: 30, plane: 400 };
      const s: GameState = { ...createState(0), airport, wings: 100, team: { services: k % 40, shops: 0, runway: 0 }, levels: Object.fromEntries(AIRPORTS[airport].elements.map((e) => [e.id, level[e.family]])) };
      const deal = bestDeal(s, true, false);
      if (!deal) continue;
      deals++;
      expect(deal.buys.length, airport).toBeGreaterThan(0);
      for (const [id, count] of deal.buys) expect(count, `${airport} ${id} ${k}`).toBeGreaterThan(0);
    }
    expect(deals).toBeGreaterThan(1000);
  });

  test('arrivé au grand hub avec 548 Ailes, il ne s’arrête jamais d’acheter : le cas qui le bloquait', () => {
    const wings = 548, base: GameState = { ...createState(0), airport: 'hub', wings, earnedTotal: wings ** 2 * WING_UNIT, stats: { ...createState(0).stats, takeoffs: 1 } }, hired = perk(base, 'team');
    const s: GameState = { ...base, cash: AIRPORTS.hub.startCash * perk(base, 'cash'), levels: startLevels('hub', perk(base, 'levels')), team: { services: hired, shops: hired, runway: hired }, auto: on('build', 'grow') };
    const [one, two] = [4, 8].map((h) => offline(s, h * 3_600_000).report.bought);
    expect(two! - one!).toBeGreaterThan(100);
  });

  test('quand la caisse déborde, un geste achète en gros plutôt que des miettes', () => {
    const s: GameState = { ...createState(0), airport: 'megahub', wings: winged(5), nextEvent: 1e9, auto: on('build', 'grow'), levels: Object.fromEntries(AIRPORTS.megahub.elements.map((e) => [e.id, 100])) }, rich = beat({ ...s, cash: 1e60 });
    expect(rich.stats.bought - s.stats.bought).toBeGreaterThan(20);
  });

  test('un interrupteur touché change son prochain achat, même s’il en attendait déjà un autre', () => {
    const s = anywhere('national', winged(2), ['build']), waiting = live({ ...s, cash: 0 }, 1);
    const after = live({ ...waiting, auto: on('grow'), cash: 1e12 }, 60);
    const touched = changed(waiting, after).map((id) => FAMILY(waiting, id));
    expect(after.stats.bought).toBeGreaterThan(waiting.stats.bought);
    expect(touched.every((f) => f === 'shop')).toBe(true);
  });

  test('à mi-chemin de l’objectif, il ne monte pas encore les services sans gain', () => {
    const air = AIRPORTS.regional, low = 'checkin', levels = Object.fromEntries(air.elements.map((e) => [e.id, e.family === 'shop' ? 0 : 200]));
    const s: GameState = { ...anywhere('regional', winged(1), ['build']), levels: { ...levels, [low]: air.goalServiceLevel - 1 }, earnedHere: 0 };
    // seul ce qui rapporte l'intéresse tant que l'objectif est loin
    const after = beat({ ...s, cash: costOf(s, low, 1) * 1.001 });
    if (after.stats.bought > s.stats.bought) expect(incomeOf(after)).toBeGreaterThan(incomeOf(s));
  });

  test('l’objectif atteint, il monte les services qui manquent, sans gain mais pas plus haut', () => {
    for (const airport of ALL) {
      const air = AIRPORTS[airport];
      if (!air.next) continue;
      const levels = Object.fromEntries(air.elements.map((e) => [e.id, e.family === 'shop' ? 0 : 120])), low = air.departures[0]!, high = Math.max(120, air.goalServiceLevel);
      const s: GameState = { ...anywhere(airport, winged(4), ['build']), levels: { ...levels, ...Object.fromEntries(air.elements.filter((e) => e.family === 'service').map((e) => [e.id, high])), [low]: 5 }, earnedHere: air.goal, cash: 0 };
      // tout juste de quoi monter le service en retard
      const after = beat({ ...s, cash: costOf(s, low, air.goalServiceLevel - 5) * 1.001 });
      expect(after.levels[low], airport).toBe(air.goalServiceLevel);
      expect(changed(s, after), airport).toEqual([low]);
    }
  });
});

const HOUR = 3_600_000, near = (a: number, b: number) => Math.abs(a / b - 1);
/** Une partie qui sort d'un Envol, avec ces Ailes. */
const flown = (wings: number, ids: readonly AutoId[] = AUTOS): GameState =>
  ({ ...takeOff({ ...createState(0), airport: 'international', earnedTotal: wings ** 2 * WING_UNIT })!, auto: on(...ids), seed: 4242 });

describe('le temps', () => {
  test('mille petits pas valent un grand : mêmes gestes, mêmes récompenses, aux mêmes moments', () => {
    const games = [anywhere('national', winged(5), ['build', 'grow']), anywhere('hub', winged(5), ['build', 'grow', 'chores']), anywhere('megahub', 1e14, ['build', 'chores']), flown(300, ['build', 'grow', 'chores']), flown(1e14)];
    // une partie déjà commencée : trois missions en cours, et une petite action qui n'arrive pas pile sur un battement
    for (const [i, game] of games.entries()) {
      const s = { ...refill(game), nextEvent: 33.7 + i }, big = live(s, 1800);
      for (const step of [0.1, 7.2, 90]) {
        let small = s;
        for (let n = 0; n < Math.round(1800 / step); n++) small = live(small, step);
        expect(small.levels, `partie ${i}, pas de ${step} s`).toEqual(big.levels);
        expect([small.airport, small.team, small.stats, small.stars, small.miles, small.seed]).toEqual([big.airport, big.team, big.stats, big.stars, big.miles, big.seed]);
        for (const k of ['earnedHere', 'earnedRun', 'pax', 'flights'] as const) expect(near(small[k], big[k]), `${k}, pas de ${step} s`).toBeLessThan(1e-3);
      }
    }
  });

  test('une absence en vaut deux : partir une heure, puis sept, ou huit d’un coup', () => {
    for (const s of [anywhere('hub', winged(5), ['build', 'grow']), flown(1e14)]) {
      const once = offline(s, 8 * HOUR).state, twice = offline(offline(s, HOUR).state, 8 * HOUR).state;
      expect([twice.airport, twice.levels, twice.miles]).toEqual([once.airport, once.levels, once.miles]);
      expect(near(twice.earnedRun, once.earnedRun)).toBeLessThan(1e-3);
    }
  });

  test('la même partie donne le même résultat, quoi que le pilote ait calculé avant', () => {
    const s = anywhere('hub', winged(5), AUTOS), first = live(s, 600);
    live(flown(1e12), 600);
    live({ ...s, auto: on('grow') }, 600);
    expect(live(s, 600)).toEqual(first);
    expect(live(structuredClone(s), 600)).toEqual(first);
  });

  test('au repos, un pas de la boucle ne cherche rien : les niveaux ne bougent pas, la caisse avance comme sans pilote', () => {
    const s = { ...anywhere('hub', winged(5), ['build', 'grow']), cash: 0, lastSeen: 1000 }, step = live(s, 0.1);
    expect(step.levels).toBe(s.levels);
    expect(step).toEqual(refill(play(s, 0.1)));
  });

  test('durée nulle, négative ou illisible : rien ne se passe et rien ne se bloque', () => {
    const s = refill(flown(1e12));
    for (const dt of [0, -5, NaN, Infinity]) expect(live(s, dt)).toEqual(s);
    const lost = live({ ...s, lastSeen: NaN }, 5);
    expect(lost.cash).toBeGreaterThan(s.cash);
  });
});

describe('pendant l’absence', () => {
  test('le bilan est exact : tout l’argent gagné, même dépensé, et ce qui a été acheté', () => {
    const s = anywhere('national', winged(3), ['build', 'grow']), { state: after, report } = offline(s, 6 * HOUR);
    const elements = Object.keys(after.levels) as ElementId[];
    const spent = elements.reduce((sum, id) => sum + (after.levels[id]! > s.levels[id]! ? costOf(s, id, after.levels[id]! - s.levels[id]!) : 0), 0);
    const hired = Object.values(TEAM).reduce((sum, m) => { for (let n = s.team[m.id]; n < after.team[m.id]; n++) sum += m.baseCost * m.growth ** n; return sum; }, 0);
    expect(near(report.cash, after.cash + spent + hired - s.cash)).toBeLessThan(1e-9);
    expect(near(report.cash, after.earnedHere - s.earnedHere)).toBeLessThan(1e-9);
    expect(report.cash).toBeGreaterThan(2 * after.cash);
    const levels = elements.reduce((sum, id) => sum + after.levels[id]! - s.levels[id]!, 0), team = (x: GameState) => x.team.services + x.team.shops + x.team.runway;
    expect(report).toMatchObject({ bought: levels + team(after) - team(s), moves: 0, wings: 0, countedSec: 6 * 3600, capped: false, pax: after.pax - s.pax, flights: after.flights - s.flights });
    expect(report.bought).toBeGreaterThan(20);
    expect([after.playedSec, after.lastSeen]).toEqual([s.playedSec, 6 * HOUR]);
  });

  test('déménagements et Envols sont comptés, et l’argent gagné avant eux aussi', () => {
    const wings = 1e14, s = flown(wings), { state: after, report } = offline(s, 24 * HOUR);
    expect(after.airport).toBe('megahub');
    expect(report.moves).toBe(5 * (1 + after.stats.takeoffs - s.stats.takeoffs));
    expect(report.wings).toBe(after.wings - s.wings);
    expect(near(report.cash, after.earnedTotal - s.earnedTotal)).toBeLessThan(1e-6);
    // un Envol pendant l'absence : les Ailes au bilan, et l'argent d'avant compté
    const ripe: GameState = { ...anywhere('megahub', wings, AUTOS), earnedTotal: (3 * wings) ** 2 * WING_UNIT, earnedHere: 1e70, cash: 0 };
    const gone = offline(ripe, HOUR);
    expect(gone.state.stats.takeoffs).toBe(1);
    expect(gone.report.wings).toBe(gone.state.wings - wings);
    expect(gone.report.wings).toBeGreaterThanOrEqual(2 * wings);
    expect(gone.report.cash).toBeGreaterThan(gone.state.earnedRun);
  });

  test('le plafond se calcule au départ : le pilote s’arrête avec lui', () => {
    const s = flown(winged(2), ['build', 'grow']), cap = offline(s, 100 * HOUR);
    expect(cap.report).toMatchObject({ countedSec: 12 * 3600, capped: true, awaySec: 100 * 3600 });
    const exact = offline(s, 12 * HOUR);
    expect({ ...cap.state, lastSeen: 0 }).toEqual({ ...exact.state, lastSeen: 0 });
  });

  test('un boost sert tant qu’il dure, puis plus', () => {
    const s = { ...anywhere('hub', winged(5), ['build', 'grow']), boost: 7200 }, away = offline(s, 8 * HOUR), none = offline({ ...s, boost: 0 }, 8 * HOUR);
    expect(away.state.boost).toBe(0);
    expect(offline(s, HOUR).state.boost).toBeCloseTo(3600, 6);
    expect(away.report.cash).toBeGreaterThan(none.report.cash);
  });

  test('horloge reculée ou illisible : rien gagné, rien perdu, rien acheté', () => {
    const s = refill(flown(1e12));
    for (const now of [s.lastSeen - 1e9, NaN]) {
      const { state: after, report } = offline(s, now);
      expect(after).toEqual({ ...s, lastSeen: Number.isNaN(now) ? s.lastSeen : now });
      expect(report).toMatchObject({ cash: 0, bought: 0, moves: 0, wings: 0 });
    }
    expect(offline({ ...s, lastSeen: NaN }, 5000).state).toEqual({ ...s, lastSeen: 5000 });
  });

  test('missions et étoiles continuent d’être prises, sans petite action', () => {
    const s = refill({ ...anywhere('hub', winged(5), ['build', 'grow', 'chores']), pax: 1e9 }), after = offline(s, 24 * HOUR).state;
    expect(after.miles).toBeGreaterThan(s.miles + 20);
    expect(offline(s, 24 * HOUR).report.miles).toBe(after.miles - s.miles);
    expect(after.missions).toHaveLength(3);
    expect([after.stats.vip, after.stats.rush, after.stats.bag]).toEqual([0, 0, 0]);
  });

  test('vingt-quatre heures avec tout allumé se calculent en un clin d’œil', () => {
    // un téléphone lent met six fois plus longtemps qu'ici ; large, car d'autres tests tournent en même temps
    for (const wings of [5_000, 2e6, 1e14, 1e25]) {
      const s = flown(wings), took = Array.from({ length: 4 }, () => { const from = performance.now(); offline(s, 24 * HOUR); return performance.now() - from; });
      expect(Math.min(...took), `${wings} Ailes`).toBeLessThan(process.env.CI ? 400 : 100);
    }
  });
});

test('jouer à la main reste au moins aussi rapide que regarder le pilote', () => {
  for (const wings of [160, 2e6, 1e14]) {
    // une heure de jeu : le pilote seul, puis un joueur qui décide toutes les trois secondes et fait les petites actions
    const s = { ...flown(wings), nextEvent: 60 }, alone = live(s, 3600);
    let hand = s;
    playBot({ from: { ...s, auto: on() }, until: 1 / 24, decisionSec: 3, events: true, bulk: true, envol: true, habits: (now) => (hand = now) });
    expect(hand.earnedRun / alone.earnedRun, `${wings} Ailes`).toBeGreaterThan(0.95);
  }
});

test('des mois de pilote : tous les montants restent très loin de la limite des nombres', () => {
  let s = flown(1e28);
  for (let day = 1; day <= 180; day++) s = offline(s, s.lastSeen + 24 * HOUR).state;
  expect(s.airport).toBe('megahub');
  for (const n of [s.cash, s.earnedHere, s.earnedTotal, s.earnedRun, s.pax, s.wings ** 2, incomeOf(s) * 1e9]) expect(n).toBeLessThan(1e150);
  for (const e of AIRPORTS.megahub.elements) expect(costOf(s, e.id, 100), e.id).toBeLessThan(1e150);
});

describe('ce qu’il attend de pouvoir payer', () => {
  /** la partie d'un testeur : Bagages et Embarquement freinent tout, et ne valent le coup que montés ensemble au palier 100 */
  const tester = (patch: Partial<GameState> = {}): GameState => ({
    ...createState(1.7982e12), airport: 'national', wings: 15, cash: 6.97e15, boost: 25_440, nextEvent: 1e9, auto: on('build'), missions: [],
    levels: { parking: 112, checkin: 110, baggage: 87, security: 100, gate: 90, carousel: 108, tourism: 66, turboprop: 70, jet: 50, vending: 41, coffee: 11, press: 13, cafe: 0, souvenirs: 0 },
    team: { services: 17, shops: 15, runway: 17 }, ...patch,
  });

  test('le lot entier et son prix, puis il l’achète à l’heure dite', () => {
    const s = tester(), deal = savingFor(s)!;
    expect(deal.buys).toEqual([['baggage', 13], ['gate', 10]]);
    expect(deal.cost).toBeCloseTo(costOf(s, 'baggage', 13) + costOf(s, 'gate', 10), -8);
    const sec = secondsToEarn(s, deal.cost - s.cash);
    expect(sec).toBeGreaterThan(240);
    expect(changed(s, live(s, sec - 1))).toEqual([]);
    const after = live(s, sec + AUTO_SEC);
    expect([after.levels.baggage, after.levels.gate]).toEqual([100, 100]);
  });

  test('rien quand il peut payer, quand il est éteint, ou pas encore débloqué', () => {
    expect(savingFor(tester({ cash: 1e17 }))).toBeNull();
    expect(savingFor(tester({ auto: on() }))).toBeNull();
    expect(savingFor(tester({ auto: on('grow') }))).toBeNull();
    expect(savingFor(tester({ wings: winged(1) - 1 }))).toBeNull();
  });

  test('un achat fait à la main ne change pas son but, il le repousse', () => {
    const s = tester(), spent = { ...s, cash: s.cash / 2 };
    expect(savingFor(spent)).toEqual(savingFor(s));
    expect(secondsToEarn(spent, savingFor(spent)!.cost - spent.cash)).toBeGreaterThan(secondsToEarn(s, savingFor(s)!.cost - s.cash));
  });

  test('le temps annoncé compte la fin du rush et du boost', () => {
    const plain = tester({ boost: 0 }), { income } = computeFlow(plain);
    for (const [rush, boost] of [[0, 0], [30, 0], [0, 45], [30, 45], [45, 30]] as const) {
      const s = { ...plain, rush, boost };
      for (const sec of [1, 30, 40, 45, 200]) expect(secondsToEarn(s, tick(s, sec).cash - s.cash), `${rush}/${boost}/${sec}`).toBeCloseTo(sec, 5);
    }
    expect(secondsToEarn(plain, 0)).toBe(0);
    expect(secondsToEarn(plain, -income)).toBe(0);
    expect(secondsToEarn({ ...plain, levels: {} }, 1)).toBe(Infinity);
  });
});

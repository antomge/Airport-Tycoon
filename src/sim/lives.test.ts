/** Des semaines de jeu : premier Envol, retours, Miles, étoiles, pour un joueur qui passe cinq fois par jour. */
import { expect, test } from 'vitest';
import { AIRPORTS } from '../content/airports.ts';
import { DECORS } from '../content/market.ts';
import { bonusOf } from './index.ts';
import type { AwardId } from './index.ts';
import { openings, record, regular, VISITS } from './fixture.ts';
import type { Step } from './fixture.ts';

const calm = regular('decor'), busy = regular('decor');
// un mois sans jamais toucher une petite action, ni un boost : le joueur le moins aidé
const month = record({ until: 30, decisionSec: 5, visits: VISITS, envol: true, habits: calm.habits });
const active = record({ until: 7, decisionSec: 5, visits: VISITS, envol: true, events: true, habits: busy.habits });
const flights = (steps: Step[]) => steps.flatMap((s, i) => (!s.id && s.state.airport === 'aerodrome' ? [{ at: s.at / 60, before: steps[i - 1]!.state, after: s.state }] : []));
const hours = (min: number) => min / 60;

test('premier Envol conseillé au jour 2 à 3, sans boost', () => {
  for (const { leaving } of [month, active]) {
    expect(hours(leaving('international'))).toBeGreaterThan(48 * 0.7);
    expect(hours(leaving('international'))).toBeLessThan(72 * 1.3);
  }
});

test('après un Envol, revenir à l’international prend nettement moins de la moitié du temps, et de moins en moins', () => {
  for (const { arrival, leaving } of [month, active]) {
    const back = [1, 2].map((lap) => arrival('international', lap) - leaving('international', lap - 1));
    expect(back[0]).toBeLessThan(0.45 * arrival('international'));
    expect(back[1]).toBeLessThan(back[0]!);
  }
});

test('le premier retour reste une vraie partie : la puissance se sent aussitôt, sans que tout soit donné', () => {
  for (const { inside, arrival, leaving } of [month, active]) {
    const from = leaving('international');
    // au bout d'une minute, bien plus que le seul bonus des Ailes : l'argent et les niveaux offerts comptent aussi
    const minute = (lap: number, start: number) => inside('aerodrome', lap).filter((s) => s.at <= start + 1).at(-1)!.income;
    expect(minute(1, from) / minute(0, 0)).toBeGreaterThan(50);
    for (const airport of ['aerodrome', 'regional', 'national'] as const) expect(inside(airport, 1).length, airport).toBeGreaterThanOrEqual(15);
    expect(arrival('international', 1) - from).toBeGreaterThan(3 * 60);
  }
});

test('chaque visite à l’international a de quoi occuper, et n’ouvre jamais tout d’un coup', () => {
  for (const { inside, leaving } of [month, active]) {
    const byVisit: Step[][] = [];
    for (const s of inside('international')) {
      const visit = byVisit.at(-1);
      if (visit && s.at - visit[0]!.at < 10) visit.push(s); else byVisit.push([s]);
    }
    const all = byVisit.filter((visit) => visit[0]!.at < leaving('international'));
    expect(all.length).toBeGreaterThanOrEqual(5);
    for (const visit of all) {
      expect(visit.length).toBeGreaterThanOrEqual(16);
      expect(openings(visit).length).toBeLessThanOrEqual(2);
    }
  }
});

test('un Envol conseillé rapporte plus que rester : il coûte d’abord, puis dépasse largement', () => {
  for (const { at, before } of [flights(month.steps)[0]!, flights(month.steps)[2]!]) {
    const until = at / 24 + 5, stay = record({ until, decisionSec: 5, visits: VISITS, from: before }).steps.at(-1)!;
    const gone = month.steps.filter((s) => s.at <= until * 1440).at(-1)!;
    expect((gone.state.earnedTotal - before.earnedTotal) / (stay.state.earnedTotal - before.earnedTotal), `Envol à ${at} h`).toBeGreaterThan(2);
  }
});

test('le grand hub en fin de première semaine, après un ou deux Envols ; le mégahub en deux à quatre semaines', () => {
  const day = (game: typeof month, airport: 'hub' | 'megahub') => game.steps.find((s) => s.state.airport === airport)!;
  for (const game of [month, active]) {
    expect(hours(day(game, 'hub').at) / 24).toBeGreaterThan(4.5);
    expect(hours(day(game, 'hub').at) / 24).toBeLessThan(8);
    expect([1, 2]).toContain(day(game, 'hub').state.stats.takeoffs);
  }
  expect(hours(day(month, 'megahub').at) / 24).toBeGreaterThan(12);
  expect(hours(day(month, 'megahub').at) / 24).toBeLessThan(28);
});

test('un mois d’Envols conseillés : ni emballement, ni impasse', () => {
  const all = flights(month.steps), last = month.steps.at(-1)!.state;
  expect(all.length).toBeGreaterThanOrEqual(8);
  expect(all.length).toBeLessThanOrEqual(20);
  for (const [i, { before, after }] of all.entries()) {
    const times = bonusOf(after.wings) / bonusOf(before.wings);
    // conseillé veut dire au moins ×2,5, et une absence ne le fait pas exploser
    expect(times).toBeGreaterThanOrEqual(2.5);
    if (before.airport === 'international') expect(times).toBeLessThan(5);
    // chaque nouvel aéroport fait faire un bond, puis les Envols redeviennent mesurés : le dernier ne vaut plus dix fois le précédent
    if (i === all.length - 1) expect(times).toBeLessThan(10);
  }
  expect(last.earnedTotal).toBeLessThan(1e100);
  // au bout d'un mois sans pilote, il reste à acheter à chaque visite, et le jeu n'est pas fini
  for (let day = 0; day < 30; day++) expect(month.steps.filter((s) => s.id && Math.floor(s.at / 1440) === day).length, `jour ${day + 1}`).toBeGreaterThanOrEqual(60);
  expect(last.earnedHere).toBeLessThan(AIRPORTS.megahub.goal);
});

test('les missions tombent à chaque visite au début, puis ralentissent sans jamais se bloquer', () => {
  const perDay = (gains: typeof calm.gains, day: number) => gains.filter((g) => g.from === 'mission' && Math.floor(g.at / 24) === day).length;
  for (const { gains } of [calm, busy]) for (let day = 0; day < 7; day++) {
    // par visite : deux à six, puis au moins une ; un peu plus le jour où l'on arrive au grand hub
    expect(perDay(gains, day) / 5, `jour ${day + 1}`).toBeGreaterThanOrEqual(day < 5 ? 2 : 1);
    expect(perDay(gains, day) / 5, `jour ${day + 1}`).toBeLessThanOrEqual(7);
  }
  for (let day = 7; day < 30; day++) expect(perDay(calm.gains, day), `jour ${day + 1}`).toBeGreaterThanOrEqual(1);
});

test('une décoration tous les deux ou trois jours, et il en reste à désirer après deux semaines', () => {
  const paid = Object.values(DECORS).filter((d) => d.miles).length, by = (day: number) => calm.bought.filter((b) => b.at < day * 24).length;
  expect(calm.bought[0]!.at).toBeLessThan(24 * 1.5);
  expect(by(7)).toBeGreaterThanOrEqual(3);
  expect(by(14)).toBeGreaterThanOrEqual(6);
  expect(by(14)).toBeLessThan(paid);
});

test('les étoiles : la première le premier jour, la deuxième en quelques jours, la troisième en semaines', () => {
  const when = (gains: typeof calm.gains, award: AwardId, star: number) => (gains.find((g) => g.award === award && g.star === star)?.at ?? Infinity) / 24;
  for (const award of ['pax', 'flights', 'earned', 'airports', 'service', 'shops', 'team'] as const) {
    expect(when(calm.gains, award, 1), award).toBeLessThan(1);
    expect(when(calm.gains, award, 2), award).toBeGreaterThan(1);
    expect(when(calm.gains, award, 2), award).toBeLessThan(5);
  }
  for (const award of ['vip', 'bag', 'rush'] as const) {
    expect(when(busy.gains, award, 1), award).toBeLessThan(1);
    expect(when(busy.gains, award, 2), award).toBeLessThan(7);
    expect(when(busy.gains, award, 3), award).toBe(Infinity);
  }
  expect(when(calm.gains, 'takeoffs', 1)).toBeLessThan(4);
  for (const award of ['airports', 'shops', 'team'] as const) {
    expect(when(calm.gains, award, 3), award).toBeGreaterThan(10);
    expect(when(calm.gains, award, 3), award).toBeLessThan(30);
  }
  // un mois ne suffit pas pour tout : il reste de quoi revenir
  for (const award of ['pax', 'flights', 'earned', 'service', 'takeoffs'] as const) expect(when(calm.gains, award, 3), award).toBe(Infinity);
});

test('les boosts aident sans vider le jeu, et « maintenant » ne bat jamais « deux heures »', () => {
  const first = (spend: 'double' | 'warp') => record({ until: 4, decisionSec: 5, visits: VISITS, envol: true, habits: regular(spend).habits }).leaving('international');
  const none = month.leaving('international'), double = first('double'), warp = first('warp');
  expect(double).toBeLessThanOrEqual(warp);
  for (const at of [double, warp]) { expect(at).toBeLessThan(none); expect(at).toBeGreaterThan(0.6 * none); }
});

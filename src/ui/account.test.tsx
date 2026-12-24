// @vitest-environment happy-dom
import { act } from 'preact/test-utils';
import { describe, expect, test } from 'vitest';
import { V3 } from '../app/fake.ts';
import { decode } from '../app/save.ts';
import type { CloudStatus, CloudView, Kept } from '../cloud/sync.ts';
import { AIRPORTS } from '../content/airports.ts';
import { createState } from '../sim/index.ts';
import type { OfflineReport } from '../sim/types.ts';
import { masked } from './Account.tsx';
import { demoCloud } from './demoCloud.ts';
import { levels, setup } from './harness.ts';

const { mount: place, unmount, dialog, all, $, click, wait, settle, key } = setup();
/** chaque montage repart d'un écran neuf */
const mount = (...a: Parameters<typeof place>) => { unmount(); return place(...a); };
const text = () => dialog()?.textContent ?? '';
const button = (label: string) => all('[role=dialog] button').find((b) => b.textContent!.includes(label))!;
const player = { id: 'a', email: 'ana.martin@example.com' };
const SAFE: Partial<CloudView> = { status: 'safe', player, at: Date.now() - 120_000 };
const kept = (id: string, wings = 12): Kept => { const file = decode(V3)!; return { id, file: { ...file, state: { ...file.state, wings } }, device: 'iPhone', at: Date.now() - 7_200_000 }; };
const CHOOSE: Partial<CloudView> = { status: 'choose', player, there: kept('account') };
const AWAY: OfflineReport = { awaySec: 7200, countedSec: 7200, cash: 500, pax: 10, flights: 1, capped: false, bought: 0, moves: 0, wings: 0, miles: 0, double: 0 };
function open(cloud = demoCloud()) {
  const m = mount({ cloud });
  click($('[aria-label="Réglages"]'));
  wait(600);
  click($('.account'));
  wait(600);
  return { ...m, cloud };
}

describe('dans les réglages', () => {
  test('une version sans comptes n’en parle pas', () => {
    mount();
    click($('[aria-label="Réglages"]'));
    expect($('.account')).toBeNull();
    expect(text()).toContain('sur cet appareil');
  });

  test.each<[CloudStatus, string, boolean]>([
    ['out', 'Protéger ma progression', false], ['safe', 'Partie protégée, il y a 2', false], ['waiting', 'En attente du réseau', false],
    ['choose', 'à toi de choisir', true], ['clock', 'heure', true], ['newer', 'mise à jour', true],
  ])('%s : « %s »', (status, said, alert) => {
    mount({ cloud: demoCloud({ ...SAFE, status }) });
    click($('[aria-label="Réglages"]'));
    expect($('.account').textContent).toContain(said);
    expect($('.account small').hasAttribute('data-alert')).toBe(alert);
  });

  test('l’adresse se reconnaît sans se lire', () => {
    expect(['ana.martin@example.com', 'a@b.fr', 'jo@b.fr'].map(masked)).toEqual(['an•••@example.com', 'a•••@b.fr', 'jo•••@b.fr']);
    open(demoCloud(SAFE));
    expect(text()).toContain('an•••@example.com');
    expect(text()).not.toContain('martin');
  });

  test('recommencer à zéro dit la vérité, avec ou sans compte', () => {
    for (const [cloud, said] of [[demoCloud(SAFE), 'mise de côté 30 jours'], [demoCloud(), 'ne pourra pas être récupérée']] as const) {
      mount({ cloud });
      click($('[aria-label="Réglages"]'));
      click(button('Recommencer à zéro'));
      click(button('Continuer'));
      expect(text()).toContain(said);
    }
  });
});

describe('se connecter', () => {
  test('un seul départ vers Google, même en touchant deux fois', async () => {
    const { cloud } = open();
    click($('.google'));
    await settle();
    expect($('.google').textContent).toContain('Ouverture de Google');
    click($('.google'));
    await settle();
    expect(cloud.asked.filter((a) => a === 'signIn')).toEqual(['signIn']);
  });

  test('version PC : la page de Google est dans le navigateur, on le dit et on peut renoncer', async () => {
    // `at` : ce compte a déjà servi ici, ce n'est pas une première fois
    const { cloud } = open(demoCloud({ at: Date.now() }));
    act(() => cloud.show({ status: 'busy', outside: true }));
    await settle();
    expect(text()).toContain('Continue dans ton navigateur');
    expect($('.google')).toBeNull();
    click(button('Annuler'));
    await settle();
    expect(cloud.asked).toContain('cancel');
    expect($('.google').textContent).toContain('Continuer avec Google');
  });

  test('au retour, la fenêtre du compte s’ouvre toute seule et dit où on en est', async () => {
    const cloud = demoCloud({ status: 'off' });
    mount({ cloud, back: true });
    expect(text()).toContain('Un instant');
    act(() => cloud.show({ status: 'out', news: 'failed' }));
    await settle();
    expect(text()).toContain('n’a pas abouti');
    act(() => cloud.show({ ...SAFE, news: null }));
    expect(text()).toContain('Partie protégée');
  });

  test('les parties mises de côté ne sont proposées sans compte que s’il y en a', async () => {
    open();
    await settle();
    expect(button('Parties mises de côté')).toBeUndefined();
    const cloud = demoCloud();
    cloud.answer.list = [kept('aside')];
    open(cloud);
    await settle();
    expect(button('Parties mises de côté')).toBeDefined();
  });

  const READY = { airport: 'aerodrome', levels: levels('aerodrome', 60), earnedHere: AIRPORTS.aerodrome.goal * 2, cash: 1e9 } as const;
  function moveOut(cloud: ReturnType<typeof demoCloud>) {
    mount({ cloud, state: READY });
    click($('[data-guide="goal"]'));
    wait(600);
    click(button('Déménager'));
    wait(600);
    expect(text()).toContain('Bienvenue');
    click(button('Au travail'));
    wait(600);
  }
  test('proposé une seule fois, après un déménagement', () => {
    const cloud = demoCloud({ asked: false });
    moveOut(cloud);
    expect(text()).toContain('Protéger ma progression');
    expect(cloud.asked).toContain('ask');
    click(button('Plus tard'));
    expect(dialog()).toBeNull();
  });
  test.each([['déjà proposé', { asked: true }], ['déjà connecté', { ...SAFE, asked: false }]])('%s : rien', (_, view) => {
    moveOut(demoCloud(view));
    expect(dialog()).toBeNull();
  });
});

describe('deux parties', () => {
  test('montrées côte à côte, aucune mise en avant, et rien ne part avant le choix', async () => {
    const cloud = demoCloud(CHOOSE);
    mount({ cloud, state: { wings: 34 } });
    const cards = all('.two li').map((li) => li.textContent!);
    expect(cards[0]).toMatch(/Aérodrome.*34\sAiles.*Cet appareil/s);
    expect(cards[1]).toMatch(/Aéroport national.*12\sAiles.*Ton compte \(iPhone\).*il y a 2/s);
    expect(new Set(all('.two .btn').map((b) => b.className)).size).toBe(1);
    expect(cloud.asked).toEqual([]);
    wait(600);
    click($('[data-side="there"] .btn'));
    // une seule réponse, même en touchant l'autre dans la foulée
    click($('[data-side="here"] .btn'));
    await settle();
    expect(cloud.asked).toEqual(['choose there']);
    expect(dialog()).toBeNull();
  });

  test('la partie d’ici vient d’un autre compte : on le dit, et on propose d’en commencer une', async () => {
    const start = kept('new');
    const cloud = demoCloud({ ...CHOOSE, foreign: true, there: { ...start, device: '', file: { ...start.file, state: createState(0) } } });
    mount({ cloud, state: { wings: 34 } });
    expect(text()).toContain('vient d’un autre compte');
    expect($('[data-side="there"]').textContent).toContain('Une nouvelle partie');
    expect(text()).toContain('l’autre compte retrouvera sa partie');
    expect(text()).not.toContain('()');
    wait(600);
    click($('[data-side="there"] .btn'));
    await settle();
    expect(cloud.asked).toEqual(['choose there']);
  });

  test('tant que la question attend, on ne propose pas d’en reprendre une troisième', () => {
    const cloud = demoCloud(CHOOSE);
    mount({ cloud });
    wait(600);
    click(button('Décider plus tard'));
    click($('[aria-label="Réglages"]'));
    wait(600);
    click($('.account'));
    expect(button('Comparer')).toBeDefined();
    expect(button('Parties mises de côté')).toBeUndefined();
  });

  test('sans réseau, on le dit et la question reste', async () => {
    const cloud = demoCloud(CHOOSE);
    cloud.answer.ok = false;
    mount({ cloud });
    wait(600);
    click($('[data-side="here"] .btn'));
    await settle();
    expect(text()).toContain('rien n’a changé');
    cloud.answer.ok = true;
    click($('[data-side="here"] .btn'));
    await settle();
    expect(dialog()).toBeNull();
  });

  test('« Décider plus tard » laisse jouer ; la question se retrouve dans le compte', () => {
    const cloud = demoCloud(CHOOSE);
    mount({ cloud });
    wait(600);
    click(button('Décider plus tard'));
    expect(dialog()).toBeNull();
    click($('[aria-label="Réglages"]'));
    wait(600);
    click($('.account'));
    wait(600);
    click(button('Comparer'));
    expect(text()).toContain('Quelle partie garder');
    expect(cloud.asked).toEqual([]);
  });

  test('passe avant le bilan de l’absence, mais n’interrompt pas une fenêtre ouverte', () => {
    mount({ cloud: demoCloud(CHOOSE), offline: AWAY });
    expect(text()).toContain('Quelle partie garder');
    const cloud = demoCloud(SAFE);
    mount({ cloud });
    click($('[data-guide="goal"]'));
    const before = text();
    act(() => cloud.show(CHOOSE));
    expect(text()).toBe(before);
    wait(600);
    key(dialog()!, 'Escape');
    expect(text()).toContain('Quelle partie garder');
  });
});

describe('ce que le compte a fait', () => {
  test('partie reprise après une absence : une seule fenêtre, qui dit d’où elle vient', () => {
    const cloud = demoCloud({ ...SAFE, news: 'taken', from: 'iPhone' });
    mount({ cloud, offline: AWAY });
    expect(text()).toMatch(/Te revoilà.*Tu as joué ailleurs \(iPhone\)/s);
    click(button('')!);
    expect(dialog()).toBeNull();
    expect(cloud.get().news).toBeNull();
  });
  test('partie reprise sans absence', () => {
    mount({ cloud: demoCloud({ ...SAFE, news: 'taken', from: 'PC' }) });
    expect(text()).toMatch(/Ta partie est là.*PC/s);
    click(button('C’est parti'));
    expect(dialog()).toBeNull();
  });
  test('compte supprimé ailleurs, ou connexion expirée : la partie est toujours là', () => {
    mount({ cloud: demoCloud({ news: 'gone' }) });
    expect(text()).toContain('toujours là');
    const cloud = demoCloud({ news: 'lost' });
    mount({ cloud });
    click(button('Se reconnecter'));
    expect(text()).toContain('Protéger ma progression');
    expect(cloud.get().news).toBeNull();
  });
});

describe('reprendre, se déconnecter, supprimer', () => {
  test('reprendre une partie demande une confirmation', async () => {
    const cloud = demoCloud(SAFE);
    cloud.answer.list = [kept('un', 5), kept('deux', 6)];
    open(cloud);
    click(button('Parties mises de côté'));
    await settle();
    expect(all('[data-kept]')).toHaveLength(2);
    click($('[data-kept="deux"] .btn'));
    expect(text()).toMatch(/Reprendre cette partie.*6\sAiles/s);
    expect(cloud.asked.some((a) => a.startsWith('restore'))).toBe(false);
    cloud.answer.ok = false;
    click(button('Reprendre'));
    await settle();
    expect(text()).toContain('rien n’a changé');
    cloud.answer.ok = true;
    click(button('Reprendre'));
    await settle();
    expect(cloud.asked.at(-1)).toBe('restore deux');
    expect(dialog()).toBeNull();
  });

  test('la liste vide et la liste injoignable se distinguent', async () => {
    const cloud = demoCloud(SAFE);
    cloud.answer.list = null;
    open(cloud);
    click(button('Parties mises de côté'));
    await settle();
    expect(text()).toContain('Pas de réseau');
    cloud.answer.list = [];
    click(button('Réessayer'));
    await settle();
    expect(text()).toContain('Aucune');
  });

  test('supprimer son compte : deux confirmations, jamais au même endroit', async () => {
    const { cloud } = open(demoCloud(SAFE)), side = (label: string) => all('.actions .btn').findIndex((b) => b.textContent === label);
    click(button('Supprimer mon compte'));
    const first = side('Continuer');
    click(button('Continuer'));
    expect(side('Supprimer')).not.toBe(first);
    expect(cloud.asked).not.toContain('remove');
    cloud.answer.ok = false;
    click(button('Supprimer'));
    await settle();
    expect(text()).toContain('Pas de réponse');
    cloud.answer.ok = true;
    click(button('Supprimer'));
    await settle();
    expect(text()).toContain('Protéger ma progression');
  });

  test('se déconnecter sans réseau prévient que les derniers progrès restent ici', async () => {
    const { cloud } = open(demoCloud(SAFE));
    act(() => cloud.show({ status: 'out', player: null, news: 'unsent' }));
    await settle();
    expect($('[role=alert]').textContent).toContain('restent sur cet appareil');
    expect($('.google')).not.toBeNull();
  });

  test('se déconnecter', async () => {
    const { cloud } = open(demoCloud(SAFE));
    click(button('Se déconnecter'));
    await settle();
    expect(cloud.asked).toContain('signOut');
    expect(text()).toContain('Protéger ma progression');
  });
});

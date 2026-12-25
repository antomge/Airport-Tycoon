// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from 'vitest';

const app = vi.hoisted(() => ({ back: () => {}, minimized: 0, data: new Map<string, string>(), reply: { token: null } as { token: string | null; why?: string }, asked: [] as unknown[], opened: 0, felt: [] as unknown[], pieces: ['Ads'], calls: [] as unknown[], display: 'denied' }));
vi.mock('@capacitor/app', () => ({ App: { addListener: async (_: string, fn: () => void) => { app.back = fn; }, minimizeApp: async () => { app.minimized++; } } }));
vi.mock('@capacitor/preferences', () => ({ Preferences: {
  get: async ({ key }: { key: string }) => ({ value: app.data.get(key) ?? null }),
  set: async ({ key, value }: { key: string; value: string }) => { app.data.set(key, value); },
  remove: async ({ key }: { key: string }) => { app.data.delete(key); },
} }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isPluginAvailable: (name: string) => app.pieces.includes(name) }, registerPlugin: () => ({ ready: async () => ({ why: 'réseau' }), show: async () => ({ end: 'left' }), choices: async () => ({ shown: true }), play: async (o: unknown) => { app.felt.push(o); }, done: async () => { app.opened++; }, signIn: async (o: unknown) => { app.asked.push(o); return app.reply; } }) }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: {
  createChannel: async (o: { id: string; name: string }) => { app.calls.push(['sujet', o.id, o.name]); },
  schedule: async (o: { notifications: object[] }) => { app.calls.push(['prévoir', ...o.notifications]); },
  cancel: async (o: { notifications: object[] }) => { app.calls.push(['annuler', ...o.notifications]); },
  removeAllDeliveredNotifications: async () => { app.calls.push(['effacer']); },
  checkPermissions: async () => ({ display: app.display }), requestPermissions: async () => ({ display: app.display }),
} }));
const { ads, google, hands, onBack, opened, storage } = await import('./phone.ts');
const { webPlatform } = await import('./web.ts');

beforeEach(() => { document.body.innerHTML = ''; app.data.clear(); app.minimized = 0; app.asked = []; });

describe('le bouton retour d’Android', () => {
  test('sans fenêtre, le jeu passe derrière', () => {
    onBack();
    app.back();
    expect(app.minimized).toBe(1);
  });
  test('avec une fenêtre, il la ferme comme la touche Échap et le jeu reste devant', () => {
    document.body.innerHTML = '<div id="fond"><div role="dialog"></div></div>';
    const keys: string[] = [];
    document.querySelector('#fond')!.addEventListener('keydown', (e) => keys.push((e as KeyboardEvent).key));
    onBack();
    app.back();
    expect(keys).toEqual(['Escape']);
    expect(app.minimized).toBe(0);
  });
});

test('la partie est rangée par le téléphone, pas par la page', async () => {
  const { storage: mine } = webPlatform(undefined, storage), { storage: trial } = webPlatform('essai-hub', storage);
  await mine.set('airport-tycoon:save', 'ma partie');
  await trial.set('airport-tycoon:save', 'un essai');
  expect(await mine.get('airport-tycoon:save')).toBe('ma partie');
  expect([...app.data.keys()]).toEqual(['airport-tycoon:save', 'essai-hub/airport-tycoon:save']);
  await mine.remove('airport-tycoon:save');
  expect(await mine.get('airport-tycoon:save')).toBeNull();
  expect(localStorage.length).toBe(0);
});

test('un seul message à la fois, à l’heure dite, et retiré au retour', async () => {
  await hands.ring(1_800_000_000_000, 'Pleine !', 'Viens', 'Caisse pleine');
  await hands.hush();
  expect(app.calls).toEqual([
    ['sujet', 'caisse', 'Caisse pleine'],
    ['prévoir', { id: 1, title: 'Pleine !', body: 'Viens', channelId: 'caisse', isExactNotification: false, schedule: { at: new Date(1_800_000_000_000), allowWhileIdle: true } }],
    ['annuler', { id: 1 }], ['effacer'],
  ]);
  expect([await hands.allowed(), await hands.ask()]).toEqual([false, false]);
  app.display = 'granted';
  expect([await hands.allowed(), await hands.ask()]).toEqual([true, true]);
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  hands.update();
  expect(open).toHaveBeenCalledWith('https://play.google.com/store/apps/details?id=com.pockettarmac.game', '_blank');
  hands.buzz('strong');
  expect(app.felt).toEqual([{ force: 'strong' }]);
});

test('les pubs : ce que répond le téléphone arrive tel quel', async () => {
  expect(await ads!.ready()).toBe('réseau');
  expect(await ads!.show()).toBe('left');
  expect(await ads!.choices()).toBe(true);
});

test('une application fabriquée sans pubs n’en propose pas', async () => {
  app.pieces = [];
  vi.resetModules();
  expect((await import('./phone.ts')).ads).toBeNull();
});

test('l’icône d’ouverture s’efface une fois l’image à l’écran, pas avant', async () => {
  opened();
  expect(app.opened).toBe(0);
  await expect.poll(() => app.opened).toBe(1);
});

test('Google : le jeton, ou rien et la raison dans la console', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  app.reply = { token: 'jeton' };
  expect(await google('client', 'empreinte')).toBe('jeton');
  expect(app.asked).toEqual([{ client: 'client', nonce: 'empreinte' }]);
  expect(warn).not.toHaveBeenCalled();
  app.reply = { token: null, why: 'clé inconnue' };
  expect(await google('client', 'empreinte')).toBeNull();
  expect(warn).toHaveBeenCalledWith('Connexion interrompue :', 'clé inconnue');
});

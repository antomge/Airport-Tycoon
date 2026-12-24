// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { TRIAL, webAds } from './web-ads.ts';

interface Break { beforeReward(show: () => void): void; adViewed(): void; adDismissed(): void; adBreakDone(i: { breakStatus: string }): void }
const page = globalThis as unknown as { adsbygoogle?: unknown; googlefc?: unknown };
/** le programme de Google, de théâtre */
let asked: Break[] = [], start: (() => void) | null = null;
let tags: HTMLScriptElement[] = [];
const script = () => tags.at(-1) ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  asked = []; start = null;
  page.adsbygoogle = { push(o: Break & { onReady?: () => void }) { if (o.onReady) start = o.onReady; else asked.push(o); } };
  // la balise n'entre pas dans la page : elle irait vraiment chercher le programme
  tags = [];
  vi.spyOn(document.head, 'append').mockImplementation((node) => { const tag = node as HTMLScriptElement; tags.push(tag); tag.remove = () => { tags = tags.filter((t) => t !== tag); }; });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); delete page.adsbygoogle; delete page.googlefc; });
const settle = () => vi.advanceTimersByTimeAsync(0);

test('rien de Google avant le premier toucher ; fausses pubs à l’essai, vraies sinon, et un seul chargement', async () => {
  const trial = webAds(TRIAL);
  expect(script()).toBeNull();
  void trial.ready().catch(() => {});
  expect(script()!.dataset.adbreakTest).toBe('on');
  void trial.ready().catch(() => {});
  expect(tags).toHaveLength(1);
  void webAds('ca-pub-42').ready().catch(() => {});
  expect(script()!.dataset.adbreakTest).toBeUndefined();
  expect(script()!.src).toContain('client=ca-pub-42');
});

/** va jusqu'à une pub prête, pas encore montrée */
async function prepare(ads = webAds(TRIAL)) {
  const ready = ads.ready(), show = vi.fn();
  start!();
  await settle();
  asked.at(-1)!.beforeReward(show);
  expect(await ready).toBeNull();
  return { ads, show, ad: asked.at(-1)! };
}

test.each([['viewed', 'seen'], ['dismissed', 'left']] as const)('Google répond « %s » : %s, et elle ne se montre que sur demande', async (breakStatus, end) => {
  const { ads, show, ad } = await prepare();
  expect(show).not.toHaveBeenCalled();
  const watching = ads.show();
  expect(show).toHaveBeenCalledOnce();
  // une longue pub n'est pas un retard
  await vi.advanceTimersByTimeAsync(60_000);
  if (end === 'seen') ad.adViewed(); else ad.adDismissed();
  ad.adBreakDone({ breakStatus });
  expect(await watching).toBe(end);
  expect(await ads.show()).toBe('none');
});

test('le joueur a changé d’avis : la pub prête attend le prochain toucher, sans en redemander une', async () => {
  const { ads, show } = await prepare();
  expect(await ads.ready()).toBeNull();
  expect(asked).toHaveLength(1);
  void ads.show();
  expect(show).toHaveBeenCalledOnce();
});

test('aucune pub à montrer : la raison de Google', async () => {
  const ads = webAds(TRIAL), ready = ads.ready();
  start!();
  await settle();
  asked[0]!.adBreakDone({ breakStatus: 'noAdPreloaded' });
  expect(await ready).toBe('noAdPreloaded');
  expect(await ads.show()).toBe('none');
});

test('bloqué par le navigateur : on le sait tout de suite, et le toucher suivant réessaie', async () => {
  const ads = webAds(TRIAL), ready = expect(ads.ready()).rejects.toThrow('injoignable');
  script()!.onerror!(new Event('error'));
  await ready;
  expect(script()).toBeNull();
  void ads.ready().catch(() => {});
  expect(script()).not.toBeNull();
});

test('Google ne répond jamais, ou trop tard : on n’attend pas sans fin, et la pub en retard sert au toucher suivant', async () => {
  const mute = expect(webAds(TRIAL, 1000).ready()).rejects.toThrow('ne répond pas');
  await vi.advanceTimersByTimeAsync(1000);
  await mute;
  const ads = webAds(TRIAL, 1000), ready = ads.ready(), show = vi.fn();
  start!();
  await settle();
  await vi.advanceTimersByTimeAsync(1000);
  expect(await ready).toBe('aucune pub à temps');
  asked[0]!.beforeReward(show);
  expect(show).not.toHaveBeenCalled();
  expect(await ads.ready()).toBeNull();
});

test('revoir ses choix : rouvre la fenêtre de Google là où elle existe', async () => {
  const again = vi.fn(), ads = webAds(TRIAL), first = ads.choices();
  start!();
  expect(await first).toBe(false);
  page.googlefc = { callbackQueue: { push: (fn: () => void) => fn() }, showRevocationMessage: again };
  expect(await ads.choices()).toBe(true);
  expect(again).toHaveBeenCalledOnce();
});

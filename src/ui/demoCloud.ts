/** Un compte de théâtre, sans serveur : pour les tests des menus. */
import type { Cloud, CloudView, Kept } from '../cloud/sync.ts';

export interface DemoCloud extends Cloud {
  show(next: Partial<CloudView>): void;
  /** les demandes reçues, dans l'ordre */
  asked: string[];
  /** ce que répondent les demandes qui passent par le réseau */
  answer: { ok: boolean; list: Kept[] | null; wait: Promise<void> | null };
}
export function demoCloud(first: Partial<CloudView> = {}): DemoCloud {
  let view: CloudView = { status: 'out', player: null, at: null, there: null, foreign: false, news: null, from: null, asked: true, outside: false, trouble: null, ...first };
  const fns = new Set<() => void>(), asked: string[] = [], answer: DemoCloud['answer'] = { ok: true, list: [], wait: null };
  const show = (next: Partial<CloudView>) => { view = { ...view, ...next }; for (const fn of [...fns]) fn(); };
  const did = async (what: string) => { asked.push(what); await answer.wait; return answer.ok; };
  return {
    asked, answer, show,
    get: () => view,
    subscribe(fn) { fns.add(fn); return () => void fns.delete(fn); },
    async start() {}, stop() {}, async sync() {},
    async signIn() { await did('signIn'); show({ status: 'busy' }); },
    cancel() { asked.push('cancel'); show({ status: 'out', outside: false }); },
    async signOut() { await did('signOut'); show({ status: 'out', player: null, at: null }); },
    choose: async (side) => { const ok = await did(`choose ${side}`); if (ok) show({ status: 'safe', there: null }); return ok; },
    restore: (item) => did(`restore ${item.id}`),
    remove: async () => { const ok = await did('remove'); if (ok) show({ status: 'out', player: null, at: null }); return ok; },
    async shelved() { asked.push('shelved'); await answer.wait; return answer.list; },
    clearNews: () => show({ news: null }),
    ask() { asked.push('ask'); show({ asked: true }); },
  };
}

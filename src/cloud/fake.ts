/** Un serveur des comptes en mémoire, avec les mêmes réponses que la vraie base : `contract.test.ts` les compare. */
import type { Player, Remote, Server, Shelved, Written } from './types.ts';

const DAY = 86_400_000;
interface Account { player: Player; remote: (Remote & { stamp: string }) | null; shelf: Shelved[] }

/** `now` : l'horloge du serveur, pas celle des appareils. */
export function fakeAccounts(now: () => number = Date.now) {
  const all = new Map<string, Account>();
  let n = 0;
  const join = (email: string): Player => { const player = { id: `joueur-${++n}`, email }; all.set(player.id, { player, remote: null, shelf: [] }); return player; };

  function refusal(save: string): 'invalid' | 'future' | null {
    if (new TextEncoder().encode(save).length > 65_536) return 'invalid';
    try {
      const { v, savedAt, state } = (JSON.parse(save) as { data: { v: unknown; savedAt: unknown; state: { airport: unknown; lastSeen: unknown } } }).data;
      if (typeof v !== 'number' || typeof savedAt !== 'number' || typeof state.airport !== 'string' || typeof state.lastSeen !== 'number') return 'invalid';
      return Math.max(savedAt, state.lastSeen) > now() + DAY ? 'future' : null;
    } catch {
      return 'invalid';
    }
  }
  const store = (a: Account, save: string, device: string) => { a.shelf = [{ id: `ecartee-${++n}`, save, device, at: now() }, ...a.shelf].slice(0, 10); };

  /** Un appareil. `fault` : la panne du prochain appel, avant d'arriver au serveur ou une fois le travail fait. */
  function device(who: Player, on = true, fault: () => 'before' | 'after' | null = () => null): Server {
    async function call<T>(work: (a: Account | undefined) => T): Promise<T> {
      const broken = fault();
      if (broken === 'before') throw new Error('réseau');
      if (!on) throw new Error('not signed in');
      const answer = structuredClone(work(all.get(who.id)));
      if (broken) throw new Error('réponse perdue');
      return answer;
    }
    const put = (swap: boolean) => (save: string, base: number, name: string, stamp: string) => call<Written>((a) => {
      // un paramètre absent n'est pas envoyé, et Supabase ne trouve alors aucune fonction de ce nom
      if ([save, base, name, stamp].includes(undefined as never)) throw new Error('404 PGRST202');
      if (a?.remote?.stamp === stamp) return { ok: true, rev: a.remote.rev };
      const why = refusal(save), rev = a?.remote?.rev ?? 0;
      if (why) return { ok: false, why };
      if (rev !== base) return { ok: false, why: 'behind', rev };
      if (!a) return { ok: false, why: 'gone' };
      if (swap && a.remote) store(a, a.remote.save, a.remote.device);
      a.remote = { rev: rev + 1, save, device: name, at: now(), stamp };
      return { ok: true, rev: rev + 1 };
    });
    return {
      async player() { return on ? who : null; },
      async signIn() { on = true; },
      async signOut() { on = false; },
      read: () => call((a) => { if (!a?.remote) return null; const { stamp: _, ...rest } = a.remote; return rest; }),
      write: put(false),
      replace: put(true),
      shelve: (save, name) => call((a) => { if (refusal(save) === 'invalid') return false; if (!a) throw new Error('compte disparu'); store(a, save, name); return true; }),
      shelved: () => call((a) => (a?.shelf ?? []).filter((s) => now() - s.at <= 30 * DAY)),
      remove: async () => { await call(() => void all.delete(who.id)); on = false; },
    };
  }
  return { join, device, all };
}

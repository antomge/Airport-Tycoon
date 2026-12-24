/** Le faux serveur répond comme la vraie base : ce qui est prouvé avec lui vaut pour elle. */
import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { V3 } from '../app/fake.ts';
import { decode, encode } from '../app/save.ts';
import { fakeAccounts } from './fake.ts';
import { database, pgServer } from './pg.ts';
import type { Server } from './types.ts';

const file = (cash: number, late = 0) => { const f = decode(V3)!, at = Date.now() + late; return encode({ ...f, savedAt: at, state: { ...f.state, cash, lastSeen: at } }); };

/** suite d'appels au hasard, toujours la même pour une graine donnée */
function script(seed: number) {
  let x = seed;
  const roll = (n: number) => { x = (Math.imul(x, 1_103_515_245) + 12_345) & 0x7fffffff; return (x >> 8) % n; };
  const stamps = Array.from({ length: 12 }, () => randomUUID());
  let rev = 0;
  return async (servers: [Server, Server]) => {
    const s = servers[roll(2)]!, save = [file(roll(1000)), file(1), file(2, 26 * 3_600_000), 'cassé'][Math.max(0, roll(8) - 4)]!, base = Math.max(0, rev - (roll(4) ? 0 : 1)), stamp = stamps[roll(12)]!;
    const what = roll(40);
    const out = what < 16 ? await s.write(save, base, 'PC', stamp) : what < 26 ? await s.replace(save, base, 'iPhone', stamp) : what < 30 ? await s.shelve(save, 'PC')
      : what < 39 ? await s.read() : roll(3) ? await s.shelved() : await s.remove().catch(() => 'refusé');
    if (out && typeof out === 'object' && 'rev' in out) rev = out.rev;
    // identifiants et heures diffèrent forcément : on compare le reste
    return JSON.parse(JSON.stringify({ what, out: out ?? null }, (k, v: unknown) => (k === 'save' ? decode(String(v))?.state.cash : k === 'at' || k === 'id' ? typeof v : v))) as unknown;
  };
}

test('mêmes réponses, appel après appel', async () => {
  const base = await database(), kinds = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const accounts = fakeAccounts(), me = accounts.join('a@example.com'), real = await base.join(`a${seed}@example.com`);
    const one = script(seed), two = script(seed);
    const fake: [Server, Server] = [accounts.device(me), accounts.device(me)], pg: [Server, Server] = [pgServer(base, real), pgServer(base, real)];
    for (let i = 0; i < 60; i++) {
      const [a, b] = [await one(fake).catch(() => 'échec'), await two(pg).catch(() => 'échec')];
      expect(a, `graine ${seed}, appel ${i}`).toEqual(b);
      // la base des tests compte en millisecondes, la vraie en microsecondes : dans la même, l'ordre des écartées serait tiré au sort
      const now = Date.now();
      while (Date.now() === now) await null;
      kinds.add(JSON.stringify(a).match(/"why":"\w+"|"ok":true|échec/)?.[0] ?? 'autre');
    }
  }
  // la comparaison n'a de sens que si chaque réponse possible est sortie
  expect([...kinds]).toEqual(expect.arrayContaining(['"ok":true', '"why":"behind"', '"why":"future"', '"why":"invalid"', '"why":"gone"', 'échec']));
});

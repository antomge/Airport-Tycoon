import { describe, expect, it } from 'vitest';
import { createState } from '../sim/index.ts';
import { memory } from './fake.ts';
import { BACKUP_KEY, MAIN_KEY, decode, encode, load, write, type SaveFile } from './save.ts';

const file = (earned = 0, savedAt = 1000): SaveFile => ({
  v: 1, savedAt,
  state: { ...createState(savedAt), earnedTotal: earned, cash: 50 },
  settings: { lang: 'fr', reducedMotion: false, eco: false },
});

describe('encode et decode', () => {
  it('fait un aller-retour fidèle', () => {
    expect(decode(encode(file(12)))).toEqual(file(12));
  });
  it('refuse l’absent, le tronqué, le modifié et le non-JSON', () => {
    const raw = encode(file(12));
    expect(decode(null)).toBeNull();
    expect(decode('')).toBeNull();
    expect(decode(raw.slice(0, raw.length - 7))).toBeNull();
    expect(decode(raw.replace('"cash":50', '"cash":51'))).toBeNull();
    expect(decode('null')).toBeNull();
    expect(decode('{"sum":1}')).toBeNull();
  });
  it('refuse un contenu invalide même avec une somme juste', () => {
    const bad = (patch: object) => decode(encode({ ...file(), state: { ...file().state, ...patch } }));
    expect(bad({ cash: Number.NaN })).toBeNull();
    expect(bad({ cash: Infinity })).toBeNull();
    expect(bad({ cash: -1 })).toBeNull();
    expect(bad({ airport: 'lune' })).toBeNull();
    expect(bad({ levels: { checkin: 'beaucoup' } })).toBeNull();
    expect(decode(encode({ ...file(), settings: { lang: 'xx' } as never }))).toBeNull();
    expect(decode(encode({ ...file(), v: 2 as never }))).toBeNull();
  });
});

describe('load et write', () => {
  it('rien d’enregistré : from none', async () => {
    expect(await load(memory().kv)).toEqual({ file: null, from: 'none' });
  });
  it('write garde l’ancienne principale en secours', async () => {
    const { kv, data } = memory();
    await write(kv, file(1));
    await write(kv, file(2));
    expect(decode(data.get(MAIN_KEY)!)?.state.earnedTotal).toBe(2);
    expect(decode(data.get(BACKUP_KEY)!)?.state.earnedTotal).toBe(1);
  });
  it('principale écrite à moitié : la secours est lue et n’est pas écrasée', async () => {
    const { kv, data } = memory();
    await write(kv, file(1));
    await write(kv, file(2));
    data.set(MAIN_KEY, data.get(MAIN_KEY)!.slice(0, 20));
    expect((await load(kv)).from).toBe('backup');
    await write(kv, file(3));
    expect(decode(data.get(BACKUP_KEY)!)?.state.earnedTotal).toBe(1);
    expect((await load(kv)).file?.state.earnedTotal).toBe(3);
  });
  it('une principale moins avancée ne remplace pas une secours plus avancée', async () => {
    const { kv, data } = memory();
    data.set(BACKUP_KEY, encode(file(500, 10)));
    data.set(MAIN_KEY, encode(file(1, 9999)));
    await write(kv, file(2));
    expect(decode(data.get(BACKUP_KEY)!)?.state.earnedTotal).toBe(500);
  });
  it('coupure entre la secours et la principale : la partie reste lisible', async () => {
    const mem = memory();
    await write(mem.kv, file(1));
    const cut = { ...mem.kv, set: async (k: string, v: string) => { if (k === MAIN_KEY) throw new Error('coupure'); await mem.kv.set(k, v); } };
    await expect(write(cut, file(2))).rejects.toThrow();
    expect((await load(mem.kv)).file?.state.earnedTotal).toBe(1);
  });
  it('secours impossible à écrire : la principale est écrite quand même', async () => {
    const mem = memory();
    await write(mem.kv, file(1));
    const full = { ...mem.kv, set: async (k: string, v: string) => { if (k === BACKUP_KEY) throw new Error('quota'); await mem.kv.set(k, v); } };
    await write(full, file(2));
    expect((await load(mem.kv)).file?.state.earnedTotal).toBe(2);
  });
  it('n’écrit jamais un fichier qu’il ne saurait pas relire', async () => {
    const { kv, data } = memory();
    await write(kv, file(1));
    const before = data.get(MAIN_KEY);
    await expect(write(kv, { ...file(2), state: { ...file(2).state, cash: Number.NaN } })).rejects.toThrow();
    expect(data.get(MAIN_KEY)).toBe(before);
  });
  it('lecture impossible : load et write échouent au lieu de croire qu’il n’y a rien', async () => {
    const mem = memory();
    await write(mem.kv, file(1));
    mem.fail.get = true;
    await expect(load(mem.kv)).rejects.toThrow();
    await expect(write(mem.kv, file(2))).rejects.toThrow();
    mem.fail.get = false;
    expect((await load(mem.kv)).file?.state.earnedTotal).toBe(1);
  });
});

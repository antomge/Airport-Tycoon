import { describe, expect, test } from 'vitest';
import { ADAPTIVE, androidIcon, appFiles, appIcon, GRID, ico, resize, rounded, WIDE } from './app-icon.ts';

const files = appFiles(), size = (f: Buffer) => [f.readUInt32BE(16), f.readUInt32BE(20)], color = (f: Buffer) => f[25];

describe('l’icône de l’application', () => {
  test('les tailles annoncées, sans transparence là où les magasins la refusent', () => {
    for (const n of [192, 512, 1024]) expect([...size(files[`icon-${n}.png`]!), color(files[`icon-${n}.png`]!)]).toEqual([n, n, 2]);
    expect([...size(files['icon-round.png']!), color(files['icon-round.png']!)]).toEqual([352, 352, 2]);
    expect([...size(files['favicon.png']!), color(files['favicon.png']!)]).toEqual([64, 64, 6]);
  });

  // site ajouté à l'écran d'accueil : le rond toujours visible fait 80 % de la largeur ; application : 66 points sur 108
  test.each([['le site', WIDE, WIDE * .4], ['l’application', ADAPTIVE, ADAPTIVE * 33 / 108]])('%s découpé en rond par Android : rien du dessin ne disparaît', (_, WIDE, safe) => {
    const px = appIcon(WIDE), mid = (WIDE - 1) / 2, sun = [0xff, 0xc9, 0x3a].join();
    let far = 0;
    for (let y = 0; y < WIDE; y++) for (let x = 0; x < WIDE; x++) if (px.subarray((y * WIDE + x) * 3, (y * WIDE + x) * 3 + 3).join() !== sun) far = Math.max(far, Math.hypot(x - mid, y - mid));
    expect(far).toBeGreaterThan(27);
    expect(far).toBeLessThan(safe);
  });

  test('l’icône de l’application Android a la taille des écrans les plus fins', () => { expect(size(androidIcon())).toEqual([440, 440]); });

  test('coins vides, milieu plein', () => {
    const px = rounded(appIcon()), alpha = (x: number, y: number) => px[(y * GRID + x) * 4 + 3];
    for (const [x, y] of [[0, 0], [GRID - 1, 0], [0, GRID - 1], [GRID - 1, GRID - 1]] as const) expect(alpha(x, y)).toBe(0);
    for (const [x, y] of [[32, 0], [0, 32], [32, 32], [GRID - 1, 32]] as const) expect(alpha(x, y)).toBe(255);
  });

  test('agrandir garde des carrés nets, réduire fait la moyenne, le vide ne salit pas les bords', () => {
    const two = Uint8Array.from([255, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 255, 0, 0, 0, 0]);
    expect([...resize(two, 2, 4, 4).subarray(0, 16)]).toEqual([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect([...resize(two, 2, 1, 4)]).toEqual([255, 0, 0, 128]);
    expect([...resize(Uint8Array.from([0, 0, 0, 200, 100, 50, 0, 0, 0, 200, 100, 50]), 2, 1, 3)]).toEqual([100, 50, 25]);
  });

  test('le fichier Windows contient chaque taille, à sa place', () => {
    const f = files['icon.ico']!, n = f.readUInt16LE(4), seen: number[] = [];
    let end = 6 + n * 16;
    for (let i = 0; i < n; i++) {
      const o = 6 + i * 16, length = f.readUInt32LE(o + 8), at = f.readUInt32LE(o + 12), image = f.subarray(at, at + length);
      expect(at).toBe(end);
      expect(image.toString('latin1', 1, 4)).toBe('PNG');
      expect(image.readUInt32BE(16)).toBe(f[o] || 256);
      seen.push(f[o] || 256);
      end += length;
    }
    expect(seen).toEqual([16, 24, 32, 48, 64, 128, 256]);
    expect(end).toBe(f.length);
    expect(ico([]).length).toBe(6);
  });
});

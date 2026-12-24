import { closeSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { packager } from '@electron/packager';

/** Fabrique la version Windows à partir de `dist` : un dossier `sortie/Pocket Tarmac-win32-x64` à lancer tel quel, celui que Steam demandera. */
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'sortie'), LANGUAGES = ['fr.pak', 'en-US.pak', 'en-GB.pak'];
const read = (file: string) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8')) as { version: string };
if (!existsSync(path.join(ROOT, 'dist/index.html'))) throw new Error('Construire d’abord le jeu : npm run build');

/** Remplace le programme sans jamais le laisser à moitié fait : s'il est ouvert, on le dit avant de toucher à quoi que ce soit. */
function replace(fresh: string, place: string): void {
  const files = (dir: string) => existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(dir, path.join(f.parentPath, f.name))) : [];
  const old = files(place), kept = new Set(files(fresh));
  for (const file of old) {
    try { closeSync(openSync(path.join(place, file), 'r+')); } catch { throw new Error(`${file} est utilisé : ferme Pocket Tarmac, puis recommence. Rien n'a été changé.`); }
  }
  // réécrits sur place plutôt qu'effacés : un programme qui les lit seulement n'empêche rien
  cpSync(fresh, place, { recursive: true });
  for (const file of old) if (!kept.has(file)) rmSync(path.join(place, file));
}

// seulement ce qui sert à jouer : ni les sources, ni les outils
const stage = mkdtempSync(path.join(tmpdir(), 'pocket-tarmac-')), made = mkdtempSync(path.join(tmpdir(), 'pocket-tarmac-pret-')), { version } = read('package.json');
try {
  mkdirSync(path.join(stage, 'electron'));
  for (const file of readdirSync(import.meta.dirname)) if (file.endsWith('.cjs')) cpSync(path.join(import.meta.dirname, file), path.join(stage, 'electron', file));
  cpSync(path.join(ROOT, 'dist'), path.join(stage, 'dist'), { recursive: true });
  writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name: 'airport-tycoon', version, main: 'electron/main.cjs' }));
  const [folder] = await packager({
    dir: stage, out: made, name: 'Pocket Tarmac', platform: 'win32', arch: 'x64', asar: true, prune: false, quiet: true,
    electronVersion: read('node_modules/electron/package.json').version, appVersion: version,
    icon: path.join(ROOT, 'public/art/app/icon.ico'), win32metadata: { FileDescription: 'Pocket Tarmac', ProductName: 'Pocket Tarmac', CompanyName: 'Pocket Tarmac' },
  });
  // les menus du système dans cinquante langues : le jeu n'en parle que deux
  const locales = path.join(folder!, 'locales');
  for (const file of readdirSync(locales)) if (!LANGUAGES.includes(file)) rmSync(path.join(locales, file));
  const place = path.join(OUT, path.basename(folder!));
  replace(folder!, place);
  console.log(`Version Windows ${version} prête : ${path.relative(ROOT, place)}`);
} finally {
  for (const dir of [stage, made]) rmSync(dir, { recursive: true, force: true });
}

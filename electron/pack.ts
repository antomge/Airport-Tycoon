import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { packager } from '@electron/packager';

/** Fabrique la version Windows à partir de `dist` : un dossier `sortie/Pocket Tarmac-win32-x64` à lancer tel quel, celui que Steam demandera. */
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'sortie'), LANGUAGES = ['fr.pak', 'en-US.pak', 'en-GB.pak'];
const read = (file: string) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8')) as { version: string };
if (!existsSync(path.join(ROOT, 'dist/index.html'))) throw new Error('Construire d’abord le jeu : npm run build');

// seulement ce qui sert à jouer : ni les sources, ni les outils
const stage = mkdtempSync(path.join(tmpdir(), 'pocket-tarmac-')), { version } = read('package.json');
try {
  mkdirSync(path.join(stage, 'electron'));
  for (const file of readdirSync(import.meta.dirname)) if (file.endsWith('.cjs')) cpSync(path.join(import.meta.dirname, file), path.join(stage, 'electron', file));
  cpSync(path.join(ROOT, 'dist'), path.join(stage, 'dist'), { recursive: true });
  writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name: 'airport-tycoon', version, main: 'electron/main.cjs' }));
  const [folder] = await packager({
    dir: stage, out: OUT, name: 'Pocket Tarmac', platform: 'win32', arch: 'x64', overwrite: true, asar: true, prune: false, quiet: true,
    electronVersion: read('node_modules/electron/package.json').version, appVersion: version,
    icon: path.join(ROOT, 'public/art/app/icon.ico'), win32metadata: { FileDescription: 'Pocket Tarmac', ProductName: 'Pocket Tarmac', CompanyName: 'Pocket Tarmac' },
  });
  // les menus du système dans cinquante langues : le jeu n'en parle que deux
  const locales = path.join(folder!, 'locales');
  for (const file of readdirSync(locales)) if (!LANGUAGES.includes(file)) rmSync(path.join(locales, file));
  console.log(`Version Windows ${version} prête : ${path.relative(ROOT, folder!)}`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}

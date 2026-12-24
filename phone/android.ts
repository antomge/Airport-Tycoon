/** Fabrique l'application Android d'essai : « npm run android », puis sortie/Pocket Tarmac.apk. */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { androidIcon } from '../art/app-icon.ts';

const ROOT = path.join(import.meta.dirname, '..'), ANDROID = path.join(ROOT, 'android');
/** les outils d'Android : là où on les a installés, ou là où ANDROID_HOME le dit */
export const SDK = process.env.ANDROID_HOME ?? path.join(homedir(), 'Android', 'Sdk');

function run(file: string, args: string[], cwd = ROOT): void {
  // un .bat ne se lance que par l'interpréteur de Windows ; tous les arguments sont écrits ici
  const { status, error } = spawnSync(file, args, { cwd, stdio: 'inherit', shell: file.endsWith('.bat') });
  if (error || status !== 0) { console.error(`${path.basename(file)} a échoué`, error ?? ''); process.exit(1); }
}

const icon = path.join(ANDROID, 'app/src/main/res/drawable-xxxhdpi');
mkdirSync(icon, { recursive: true });
writeFileSync(path.join(icon, 'icon.png'), androidIcon());
run(process.execPath, [path.join(ROOT, 'node_modules/@capacitor/cli/bin/capacitor'), 'sync', 'android']);

if (!existsSync(path.join(SDK, 'platforms'))) {
  console.error(`Les outils Android manquent dans ${SDK} : voir docs/superpowers/plans/2026-12-24-etape-4-lot-2.md`);
  process.exit(1);
}
writeFileSync(path.join(ANDROID, 'local.properties'), `sdk.dir=${SDK.replaceAll('\\', '/')}\n`);
run(path.join(ANDROID, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'), ['assembleDebug', '--console=plain', '-q'], ANDROID);

const apk = path.join(ROOT, 'sortie/Pocket Tarmac.apk');
mkdirSync(path.dirname(apk), { recursive: true });
cpSync(path.join(ANDROID, 'app/build/outputs/apk/debug/app-debug.apk'), apk);
console.log(`Application Android prête : ${path.relative(ROOT, apk)}, ${(statSync(apk).size / 1e6).toFixed(1)} Mo`);

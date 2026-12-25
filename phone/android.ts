/**
 * Fabrique l'application Android.
 * « npm run android » : la version d'essai, sortie/Pocket Tarmac.apk.
 * « npm run android:store » : celle à envoyer sur Google Play, allégée et signée, sortie/Pocket Tarmac.aab.
 * Aucune des deux n'a de pubs. Avec --pubs en plus : elles y sont, et le nom du fichier le dit.
 * Avec --verif en plus : la même en .apk, avec une porte ouverte pour « npm run android:check ». Ne jamais l'envoyer.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { androidIcon } from '../art/app-icon.ts';
import { KEY, SDK } from './sdk.ts';

const ROOT = path.join(import.meta.dirname, '..'), ANDROID = path.join(ROOT, 'android');

function run(file: string, args: string[], cwd = ROOT): void {
  // un .bat ne se lance que par l'interpréteur de Windows ; tous les arguments sont écrits ici
  const { status, error } = file.endsWith('.bat') ? spawnSync(`"${file}" ${args.join(' ')}`, { cwd, stdio: 'inherit', shell: true }) : spawnSync(file, args, { cwd, stdio: 'inherit' });
  if (error || status !== 0) { console.error(`${path.basename(file)} a échoué`, error ?? ''); process.exit(1); }
}

const store = process.argv.includes('--store'), check = process.argv.includes('--verif'), ads = process.argv.includes('--pubs');
if (store && !existsSync(KEY)) {
  console.error('La clé d’envoi manque : la créer une fois, avec « npm run android:key »');
  process.exit(1);
}

const icon = path.join(ANDROID, 'app/src/main/res/drawable-xxxhdpi');
mkdirSync(icon, { recursive: true });
writeFileSync(path.join(icon, 'icon.png'), androidIcon());
run(process.execPath, [path.join(ROOT, 'node_modules/@capacitor/cli/bin/capacitor'), 'sync', 'android']);
if (check) {
  // le contrôle regarde dans la page : fermé dans une vraie version, ouvert ici
  const config = path.join(ANDROID, 'app/src/main/assets/capacitor.config.json'), now = JSON.parse(readFileSync(config, 'utf8')) as { android: object };
  writeFileSync(config, JSON.stringify({ ...now, android: { ...now.android, webContentsDebuggingEnabled: true } }));
}

if (!existsSync(path.join(SDK, 'platforms'))) {
  console.error(`Les outils Android manquent dans ${SDK} : voir docs/superpowers/plans/2026-12-24-etape-4-lot-2.md`);
  process.exit(1);
}
writeFileSync(path.join(ANDROID, 'local.properties'), `sdk.dir=${SDK.replaceAll('\\', '/')}\n`);
run(path.join(ANDROID, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'), [`${store && !check ? 'bundle' : 'assemble'}${ads ? 'Avec' : 'Sans'}${store ? 'Release' : 'Debug'}`, '--console=plain', '-q'], ANDROID);

const kind = ads ? 'avec' : 'sans', from = !store ? `apk/${kind}/debug/app-${kind}-debug.apk` : check ? `apk/${kind}/release/app-${kind}-release.apk` : `bundle/${kind}Release/app-${kind}-release.aab`;
const out = path.join(ROOT, 'sortie', `Pocket Tarmac${ads ? ' pubs' : ''}${store && check ? ' verif' : ''}${path.extname(from)}`);
mkdirSync(path.dirname(out), { recursive: true });
cpSync(path.join(ANDROID, 'app/build/outputs', from), out);
console.log(`Application Android prête : ${path.relative(ROOT, out)}, ${(statSync(out).size / 1e6).toFixed(1)} Mo`);
if (ads && store && /ca-app-pub-3940256099942544/.test(readFileSync(path.join(ANDROID, 'app/src/avec/res/values/ads.xml'), 'utf8')))
  console.log('Elle montre les fausses pubs de Google : à remplacer avant l’ouverture à tous (android/app/src/avec/res/values/ads.xml)');

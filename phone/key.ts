/**
 * Crée une fois la clé d'envoi vers Google Play : « npm run android:key ».
 * Google garde la clé finale du jeu ; celle-ci prouve seulement que l'envoi vient de ce PC. Perdue, elle se remplace depuis la Play Console.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { KEY } from './sdk.ts';

const folder = path.dirname(KEY), file = 'envoi.jks', alias = 'envoi', store = path.join(folder, file);
if (existsSync(KEY) || existsSync(store)) {
  console.log(`La clé existe déjà dans ${folder} : rien n'a été changé.`);
  process.exit(0);
}
mkdirSync(folder, { recursive: true });
// tiré au hasard, jamais affiché, et passé à l'abri des regards : les autres programmes voient les arguments d'une commande
const password = randomBytes(24).toString('hex');
const tool = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin/keytool') : 'keytool';
execFileSync(tool, ['-genkeypair', '-keystore', store, '-alias', alias, '-keyalg', 'RSA', '-keysize', '4096', '-validity', '18000', '-dname', 'CN=Pocket Tarmac', '-storepass:env', 'CLE', '-keypass:env', 'CLE'],
  { env: { ...process.env, CLE: password }, stdio: ['ignore', 'ignore', 'inherit'] });
writeFileSync(KEY, `file=${file}\nalias=${alias}\npassword=${password}\n`, { mode: 0o600, flag: 'wx' });
console.log(`Clé créée dans ${folder}. Garde une copie de ce dossier ailleurs (clé USB), et ne l'envoie à personne.`);

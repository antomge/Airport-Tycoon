/** Allume le téléphone simulé, en le créant la première fois : « npm run android:phone ». Avec --cache, sans fenêtre. */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { SDK } from './sdk.ts';

const NAME = 'pocket-tarmac', IMAGE = 'system-images;android-37.0;google_apis_playstore;x86_64', windows = process.platform === 'win32';
const env = { ...process.env, ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK };
if (!existsSync(path.join(homedir(), '.android/avd', `${NAME}.avd`))) {
  const tool = path.join(SDK, 'cmdline-tools/latest/bin', windows ? 'avdmanager.bat' : 'avdmanager');
  // « no » : pas de réglage à la main
  const { status } = spawnSync(`"${tool}" create avd -n ${NAME} -k "${IMAGE}" -d pixel_9`, { shell: true, input: 'no\n', stdio: ['pipe', 'inherit', 'inherit'], env });
  if (status !== 0) process.exit(1);
}
// toujours un démarrage complet : l'état gardé peut être celui d'un téléphone bloqué ou d'une vieille partie, et après 17 h sans arrêt le jeu tombait à 3 images par seconde, contre 59 à neuf
const hidden = process.argv.includes('--cache') ? ['-no-window', '-no-audio'] : [];
spawn(path.join(SDK, 'emulator/emulator'), ['-avd', NAME, '-no-boot-anim', '-gpu', 'host', '-no-metrics', '-no-snapshot', ...hidden], { stdio: 'inherit', env }).on('exit', (code) => process.exit(code ?? 0));

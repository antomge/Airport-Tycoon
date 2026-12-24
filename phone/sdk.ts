import { homedir } from 'node:os';
import path from 'node:path';

/** Les outils d'Android : là où ANDROID_HOME le dit, sinon dans le dossier personnel. */
export const SDK = process.env.ANDROID_HOME ?? path.join(homedir(), 'Android', 'Sdk');

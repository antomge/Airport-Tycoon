import { homedir } from 'node:os';
import path from 'node:path';

/** Les outils d'Android : là où ANDROID_HOME le dit, sinon dans le dossier personnel. */
export const SDK = process.env.ANDROID_HOME ?? path.join(homedir(), 'Android', 'Sdk');

/** La clé qui signe ce qu'on envoie à Google Play : hors du dépôt, faite par phone/key.ts. */
export const KEY = process.env.POCKET_KEY ?? path.join(homedir(), '.pocket-tarmac', 'envoi.properties');

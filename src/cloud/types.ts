/** Ce que le jeu demande au serveur des comptes. Une panne de réseau rejette ; un refus se lit dans la réponse. */
export interface Remote {
  /** augmente à chaque écriture */
  rev: number;
  /** la sauvegarde telle que le jeu l'écrit : voir `encode` */
  save: string;
  device: string;
  /** heure du serveur, en millisecondes */
  at: number;
}
/** 'behind' : le compte a changé entre-temps ; 'future' : horloge de l'appareil en avance ; 'gone' : compte supprimé */
export type Written = { ok: true; rev: number } | { ok: false; why: 'behind'; rev: number } | { ok: false; why: 'future' | 'invalid' | 'gone' };
export interface Shelved { id: string; save: string; device: string; at: number }
export interface Player { id: string; email: string }

export interface Server {
  /** le joueur connecté sur cet appareil */
  player(): Promise<Player | null>;
  /** ouvre la page de Google : le jeu se recharge au retour, sauf si `outside` */
  signIn(): Promise<void>;
  /** la page de Google s'ouvre à côté, dans le navigateur : le jeu attend, et le joueur peut renoncer */
  outside?: { cancel(): void };
  signOut(): Promise<void>;
  read(): Promise<Remote | null>;
  /** `base` : le numéro dont part cette écriture, 0 sans partie. `stamp` : le même en cas de nouvel essai, pour ne compter qu'une fois. */
  write(save: string, base: number, device: string, stamp: string): Promise<Written>;
  /** comme `write`, et range l'ancienne partie du compte parmi les écartées */
  replace(save: string, base: number, device: string, stamp: string): Promise<Written>;
  /** range une partie de l'appareil parmi les écartées */
  shelve(save: string, device: string): Promise<boolean>;
  shelved(): Promise<Shelved[]>;
  /** supprime le compte et tout ce qu'il contient */
  remove(): Promise<void>;
}

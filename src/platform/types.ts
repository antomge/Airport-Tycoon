/** Ce que le jeu demande à la machine. Une version par plateforme, derrière la même interface. */
export interface KeyValue {
  get(k: string): Promise<string | null>;
  set(k: string, v: string): Promise<void>;
  remove(k: string): Promise<void>;
}

export interface Platform {
  storage: KeyValue;
  now(): number;
  /** jour local, compté en jours entiers : change à minuit chez le joueur */
  today(): number;
  language(): 'fr' | 'en';
  /** nom court de l'appareil, pour que le joueur reconnaisse ses parties : « iPhone », « PC » */
  device(): string;
  prefersReducedMotion(): boolean;
  /** appelle `fn` tout de suite si le jeu est déjà caché */
  onPause(fn: () => void): () => void;
  onResume(fn: () => void): () => void;
  every(ms: number, fn: () => void): () => void;
  /** un seul onglet joue ; `owned` : la partie est à nous, reprise à un autre onglet si besoin */
  claim(onLost: () => void): Promise<{ owned: boolean; take(): Promise<void>; release(): void }>;
}

/** La version PC : ce que la fenêtre (electron/preload.cjs) offre à la page, pour se connecter dans le navigateur du joueur. */
export type Back = { code: string } | 'refused' | 'cancelled';
/** ce que le navigateur affiche à la fin : un titre et une phrase */
export interface Words { lang: 'fr' | 'en'; done: [string, string]; refused: [string, string] }
export interface Desktop {
  /** prépare l'adresse où Google ramènera le joueur, sur son propre ordinateur */
  listen(words: Words): Promise<string>;
  /** ouvre la page de connexion dans le navigateur et attend la réponse */
  open(url: string): Promise<Back>;
  cancel(): void;
}
export const desktop: Desktop | null = (globalThis as { desktop?: Desktop }).desktop ?? null;

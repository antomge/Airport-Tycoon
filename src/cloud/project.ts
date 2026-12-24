/** Le projet Supabase du jeu. Ces deux valeurs sont publiques : la clé n'ouvre que ce que la base permet à tout le monde, c'est-à-dire rien sans connexion. */
export const PROJECT = {
  url: 'https://fbzyikmdcvqhjinopbwm.supabase.co',
  key: 'sb_publishable_jszKYg13Mn7M6h44GeCMSA_FP5y9a5v',
} as const;

/** Le nom du jeu chez Google, public lui aussi : l'application Android demande un jeton fait pour lui, que Supabase reconnaît déjà. */
export const GOOGLE_CLIENT = '214965296669-uu7e30ggio4ebcpfquc1ffkklkqn7ghi.apps.googleusercontent.com';

/** où la connexion est rangée sur l'appareil */
export const SESSION_KEY = 'airport-tycoon:session';

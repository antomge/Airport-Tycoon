/** La page du jeu en ligne, telle que Vite l'a construite : ses règles de sécurité, et ce qui change quand elle a le droit de montrer des pubs. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** la vérification de l'appareil, telle que la page la porte : un navigateur y lit toujours des retours à la ligne simples */
const CHECK = `\n${readFileSync(new URL('./public/trop-vieux.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n')}`;

/** Règles d'une page avec pubs. Seuls les programmes `own` démarrent, et eux seuls peuvent en appeler d'autres : c'est la façon stricte que Google accepte. */
function withAds(policy: string, ...own: string[]): string {
  const hashes = own.map((text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`).join(' ');
  const rules = new Map(policy.split(/;\s*/).map((rule) => { const [name, ...values] = rule.split(' '); return [name!, values.join(' ')]; }));
  const add = (name: string, values: string) => rules.set(name, [rules.get(name), values].filter(Boolean).join(' '));
  rules.set('script-src', `${hashes} 'strict-dynamic'`);
  add('style-src', "'unsafe-inline'");
  add('img-src', 'https: data:');
  for (const name of ['font-src', 'media-src', 'connect-src', 'frame-src']) add(name, 'https:');
  return [...rules].map(([name, values]) => `${name} ${values}`).join('; ');
}

/**
 * `client` : vide pour une page sans pub, « essai » pour de fausses pubs, ou l'identifiant donné par Google.
 * Rend la page et la règle que le serveur doit annoncer : les deux doivent dire la même chose, la plus sévère gagne.
 */
export function finishPage(html: string, policy: string, client = ''): { html: string; policy: string } {
  html = html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
  const head = (tags: string) => html.replace(/<head>/, `<head>\n${tags}`);
  // une balise ne sait pas dire qui a le droit d'afficher la page : seul le serveur le peut
  const meta = (rule: string) => `<meta http-equiv="Content-Security-Policy" content="${rule.replace(/;\s*frame-ancestors[^;]*/, '')}">`;
  if (!client) return { html: head(meta(policy)), policy };
  const tag = /<script type="module"[^>]* src="([^"]+)"><\/script>/, src = tag.exec(html)?.[1];
  if (!src) throw new Error('Programme du jeu introuvable dans la page');
  const loader = `const s=document.createElement('script');s.type='module';s.src='${src}';document.head.append(s)`, rule = withAds(policy, CHECK, loader);
  // un programme à part serait refusé : la vérification de l'appareil entre dans la page, toujours avant le jeu
  const check = '<script src="./trop-vieux.js"></script>';
  if (!html.includes(check)) throw new Error('Vérification de l’appareil introuvable dans la page');
  html = html.replace(check, () => `<script>${CHECK}</script>`);
  // un préchargement écrit dans la page serait refusé : ces règles ne font confiance qu'au premier programme
  html = html.replace(tag, '').replace(/\s*<link rel="modulepreload"[^>]*>/g, '').replace('</body>', () => `<script>${loader}</script>\n</body>`);
  return { html: head(`${meta(rule)}\n<meta name="pubs" content="${client}">`), policy: rule };
}

/** Fausses pubs sur les adresses d'essai de Cloudflare, donc toutes les branches sauf `main`. En local : PUBS=essai. */
export const clientOf = (env: Record<string, string | undefined>): string =>
  env.PUBS ?? (env.WORKERS_CI_BRANCH && env.WORKERS_CI_BRANCH !== 'main' ? 'essai' : '');

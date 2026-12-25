import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { clientOf, finishPage } from './pubs-page.ts';

const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self' https://x.supabase.co; base-uri 'none'; frame-ancestors 'none'";
const PAGE = '<!doctype html>\n<html><head>\n<title>Jeu</title>\n<script src="./trop-vieux.js"></script>\n<link rel="modulepreload" crossorigin href="./assets/a.js">\n<script type="module" crossorigin src="./assets/index-1.js"></script>\n</head>\n<body><div id="ui"></div>\n</body></html>';
const rules = (policy: string) => Object.fromEntries(policy.split('; ').map((r) => [r.split(' ')[0], r.slice(r.indexOf(' ') + 1)]));

test('sans pub : la page ne change pas, et porte les règles du serveur sauf celle qu’une balise ne sait pas dire', () => {
  const { html, policy } = finishPage(PAGE, POLICY);
  expect(policy).toBe(POLICY);
  expect(html).toContain('<script type="module" crossorigin src="./assets/index-1.js">');
  expect(html).not.toContain('pubs');
  expect(html).toContain("base-uri 'none'\">");
  expect(html).not.toContain('frame-ancestors');
});

test('avec pubs : la vérification de l’appareil puis le jeu, reconnus à leur empreinte, et rien d’autre ne se relâche', () => {
  const { html, policy } = finishPage(PAGE, POLICY, 'essai'), scripts = [...html.matchAll(/<script([^>]*)>([^<]*)<\/script>/g)];
  expect(scripts.map(([, attributes]) => attributes)).toEqual(['', '']);
  const [check, game] = scripts.map(([, , text]) => text!) as [string, string], print = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
  expect(check).toContain('mise-a-jour.html');
  expect(check).not.toContain('\r');
  expect(game).toContain("'./assets/index-1.js'");
  expect(rules(policy)['script-src']).toBe(`${print(check)} ${print(game)} 'strict-dynamic'`);
  expect(() => finishPage(PAGE.replace('trop-vieux', 'autre'), POLICY, 'essai')).toThrow('introuvable');
  expect(policy).not.toMatch(/unsafe-eval|script-src[^;]*unsafe/);
  expect(rules(policy)).toMatchObject({ 'default-src': "'none'", 'base-uri': "'none'", 'frame-ancestors': "'none'", 'connect-src': "'self' https://x.supabase.co https:" });
  expect(html).toContain('<meta name="pubs" content="essai">');
  expect(html).not.toContain('modulepreload');
});

test('refaire la page ne laisse qu’une seule règle dedans', () => {
  const once = finishPage(PAGE, POLICY).html, twice = finishPage(once, POLICY, 'essai').html;
  expect(twice.match(/http-equiv/g)).toHaveLength(1);
});

test('de fausses pubs sur les branches d’essai, jamais sur le vrai jeu', () => {
  expect(clientOf({})).toBe('');
  expect(clientOf({ WORKERS_CI_BRANCH: 'main' })).toBe('');
  expect(clientOf({ WORKERS_CI_BRANCH: 'etape-4-pubs' })).toBe('essai');
  expect(clientOf({ WORKERS_CI_BRANCH: 'etape-4-pubs', PUBS: '' })).toBe('');
  expect(clientOf({ PUBS: 'ca-pub-1' })).toBe('ca-pub-1');
});

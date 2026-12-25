import { readFileSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { clientOf, finishPage } from './pubs-page.ts';
import { sitePages } from './site-pages.ts';

/** Les règles de `public/_headers` valables pour toute page : l'essai local se comporte comme le jeu en ligne. */
const everywhere = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\r?\n(?=\/)/).find((rule) => /^\/\*\s/.test(rule)) ?? '';
const headers = Object.fromEntries([...everywhere.matchAll(/^ +([\w-]+): (.+?)\r?$/gm)].map(([, name, value]) => [name!, value!]));

/**
 * La même règle écrite dans la page : l'application pour téléphone n'a pas de serveur pour l'annoncer.
 * Une page avec pubs en a une autre, que le serveur doit annoncer aussi : elle remplace l'ancienne dans le fichier construit.
 */
const policy = headers['Content-Security-Policy']!, client = clientOf(process.env);
const page: Plugin = {
  name: 'regles-dans-la-page', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html) => finishPage(html, policy, client).html },
  writeBundle({ dir }, bundle) {
    if (!client) return;
    const built = bundle['index.html'], file = `${dir}/_headers`;
    if (built?.type !== 'asset') throw new Error('Page construite introuvable');
    const rule = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(String(built.source))![1]!;
    writeFileSync(file, readFileSync(file, 'utf8').replace(policy, () => `${rule}; frame-ancestors 'none'`));
  },
};

const pages: Plugin = {
  name: 'pages-a-lire', apply: 'build',
  generateBundle() { for (const { file, html } of sitePages()) this.emitFile({ type: 'asset', fileName: file, source: html }); },
};

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  base: './',
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(version) },
  plugins: [page, pages],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  // une page avec pubs porte ses propres règles : celles d'ici les rendraient impossibles
  preview: { headers: client ? {} : headers },
  test: { include: ['*.test.ts', 'store/**/*.test.ts', 'src/**/*.test.{ts,tsx}', 'art/**/*.test.ts', 'electron/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});

import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Les règles de `public/_headers` valables pour toute page : l'essai local se comporte comme le jeu en ligne. */
const everywhere = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\r?\n(?=\/)/).find((rule) => /^\/\*\s/.test(rule)) ?? '';
const headers = Object.fromEntries([...everywhere.matchAll(/^ +([\w-]+): (.+?)\r?$/gm)].map(([, name, value]) => [name!, value!]));

/** La même règle écrite dans la page : l'application pour téléphone n'a pas de serveur pour l'annoncer. */
const policy = headers['Content-Security-Policy']!.replace(/;\s*frame-ancestors[^;]*/, '');
const guard: Plugin = { name: 'regles-dans-la-page', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }] };

export default defineConfig({
  base: './',
  plugins: [guard],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  preview: { headers },
  test: { include: ['src/**/*.test.{ts,tsx}', 'art/**/*.test.ts', 'electron/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});

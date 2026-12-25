import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CONTACT, PAGES, sitePages } from './site-pages.ts';
import { TEXTS } from './src/content/i18n.ts';
import { GOOGLE_PLAY, PRIVACY, REMOVAL } from './src/content/site.ts';

const pages = sitePages();

test('quatre pages, aux adresses que le jeu et les magasins connaissent', () => {
  expect(pages.map((p) => p.file)).toEqual([PRIVACY.fr, REMOVAL.fr, PRIVACY.en, REMOVAL.en].map((name) => `${name}.html`));
  expect(GOOGLE_PLAY).toContain(/applicationId "([^"]+)"/.exec(readFileSync('android/app/build.gradle', 'utf8'))![1]);
});

test('les deux langues disent la même chose : mêmes parties, mêmes listes, mêmes liens', () => {
  const shape = (html: string) => [...html.matchAll(/<(h2|p|ul|ol|li)\b/g)].map(([, tag]) => tag).join(' ');
  const [fr, how, en, howEn] = pages.map((p) => p.html) as [string, string, string, string];
  expect(shape(en)).toBe(shape(fr));
  expect(shape(howEn)).toBe(shape(how));
  expect(PAGES.fr.map((p) => p.sections.length)).toEqual(PAGES.en.map((p) => p.sections.length));
});

test('chaque page dit à qui écrire', () => {
  for (const { file, html } of pages) expect(html, file).toContain(`<a href="mailto:${CONTACT}">${CONTACT}</a>`);
});

test('les boutons cités sont écrits comme dans le jeu', () => {
  for (const [lang, marks] of [['fr', /« ([^»]+) »/g], ['en', /“([^”]+)”/g]] as const) {
    const known = new Set(Object.values(TEXTS[lang]));
    const cited = PAGES[lang].flatMap((p) => [...JSON.stringify(p.sections).matchAll(marks)].map((m) => m[1]!));
    expect(cited.length).toBeGreaterThan(8);
    // le message, lui, n'est pas un bouton
    expect(cited.filter((text) => !known.has(text) && !/caisse pleine|cash box is full/.test(text))).toEqual([]);
  }
});

test('les liens entre pages mènent quelque part, et aucun programme n’est dedans', () => {
  for (const { file, html } of pages) {
    const inside = [...html.matchAll(/(?:href|src)="\.\/([^"]+)"/g)].map((m) => m[1]!), known = pages.map((p) => p.file);
    expect(inside.filter((to) => to.endsWith('.html') && !known.includes(to)), file).toEqual([]);
    expect(inside.filter((to) => !to.endsWith('.html'))).toEqual(['art/app/favicon.png', 'pages.css', 'art/app/icon-192.png']);
    expect(html).not.toMatch(/<script|style="|onclick/);
    // en français, « ; » et « » » ne passent pas seuls à la ligne
    if (html.includes('<html lang="fr">')) expect(html.match(/<section>.*<\/section>/s)![0]).not.toMatch(/ [;:?!»]|« /);
  }
});

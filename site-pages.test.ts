import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PAGES, sitePages } from './site-pages.ts';
import { TEXTS } from './src/content/i18n.ts';
import { CONTACT, GOOGLE_PLAY, PRIVACY, REMOVAL, TERMS, UPDATE } from './src/content/site.ts';

const pages = sitePages();

test('huit pages, aux adresses que le jeu et les magasins connaissent', () => {
  expect(pages.map((p) => p.file)).toEqual([PRIVACY.fr, REMOVAL.fr, UPDATE.fr, TERMS.fr, PRIVACY.en, REMOVAL.en, UPDATE.en, TERMS.en].map((name) => `${name}.html`));
  expect(GOOGLE_PLAY).toContain(/applicationId "([^"]+)"/.exec(readFileSync('android/app/build.gradle', 'utf8'))![1]);
});

test('les deux langues disent la même chose : mêmes parties, mêmes listes, mêmes liens', () => {
  const shape = (html: string) => [...html.matchAll(/<(h2|p|ul|ol|li)\b/g)].map(([, tag]) => tag).join(' ');
  const [fr, en] = [pages.slice(0, 4), pages.slice(4)].map((list) => list.map((p) => shape(p.html)));
  expect(en).toEqual(fr);
  expect(PAGES.fr.map((p) => p.sections.length)).toEqual(PAGES.en.map((p) => p.sections.length));
});

test('les conditions se trouvent depuis la confidentialité, et ne numérotent pas leurs listes', () => {
  for (const lang of ['fr', 'en'] as const) {
    const page = (name: string) => pages.find((p) => p.file === `${name}.html`)!.html;
    expect(page(PRIVACY[lang])).toContain(`<a href="./${TERMS[lang]}.html">`);
    expect(page(TERMS[lang])).toContain(`<a href="./${PRIVACY[lang]}.html">`);
    expect(page(TERMS[lang])).not.toContain('<ol>');
  }
});

test('chaque page dit à qui écrire', () => {
  for (const { file, html } of pages) expect(html, file).toContain(`<a href="mailto:${CONTACT}">${CONTACT}</a>`);
});

test('les boutons cités sont écrits comme dans le jeu', () => {
  for (const [lang, marks] of [['fr', /« ([^»]+) »/g], ['en', /“([^”]+)”/g]] as const) {
    const known = new Set(Object.values(TEXTS[lang]));
    const cited = PAGES[lang].flatMap((p) => [...JSON.stringify(p.sections).matchAll(marks)].map((m) => m[1]!));
    expect(cited.length).toBeGreaterThan(7);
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

test('appareil pas à jour : le programme qui y mène se lit même sur un très vieux moteur, et ne laisse passer personne à tort', () => {
  const script = readFileSync('public/trop-vieux.js', 'utf8'), at = readFileSync('index.html', 'utf8');
  // lu avant le jeu, et sans attendre
  expect(at.indexOf('src="/trop-vieux.js"')).toBeGreaterThan(0);
  expect(at.indexOf('src="/trop-vieux.js"')).toBeLessThan(at.indexOf('type="module"'));
  // rien d'écrit après 2015 dans ce fichier : ni flèche, ni const, ni gabarit
  expect(script.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/=>|\b(?:const|let)\b|`|\?\?|\?\./);
  const run = (CSS: unknown, language: string) => {
    const seen: string[] = [];
    new Function('window', 'CSS', 'navigator', 'location', script)({ CSS, stop: () => seen.push('arrêt') }, CSS, { language }, { replace: (to: string) => seen.push(to) });
    return seen;
  };
  expect(run({ supports: () => true }, 'fr-FR')).toEqual([]);
  expect(run({ supports: () => false }, 'fr-FR')).toEqual(['arrêt', `./${UPDATE.fr}.html`]);
  expect(run(undefined, 'de')).toEqual(['arrêt', `./${UPDATE.en}.html`]);
  // les mêmes numéros que dans l'application : en dessous, ce qu'on vérifie manque
  expect(JSON.parse(readFileSync('capacitor.config.json', 'utf8')).android.minWebViewVersion).toBe(117);
});

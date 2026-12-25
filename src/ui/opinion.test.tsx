// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { CONTACT } from '../content/site.ts';
import { setup } from './harness.ts';
import { engineOf, opinionMail } from './opinion.ts';

const { mount, dialog, $, click } = setup();
const parts = (href: string) => { const url = new URL(href); return { to: url.pathname, subject: url.searchParams.get('subject')!, body: url.searchParams.get('body')! }; };

test('le navigateur se reconnaît par son nom et son numéro, et rien d’autre', () => {
  const agent = 'Mozilla/5.0 (Linux; Android 8.0.0; SM-G930F Build/R16NW; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.7204.179 Mobile Safari/537.36';
  expect(engineOf(agent)).toBe('Chrome 138');
  expect(engineOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1')).toBe('Safari 18');
  expect(engineOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.7339.39 Mobile/15E148 Safari/604.1')).toBe('Chrome 140');
  expect(engineOf('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Firefox 140');
  expect(engineOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0')).toBe('Edge 141');
  expect(engineOf('autre chose')).toBe('');
});

test('l’e-mail part vers l’adresse du jeu, dans la langue du joueur, avec la version et l’appareil', () => {
  for (const [lang, asks] of [['fr', 'Ce qui me gêne'], ['en', 'What bothers me']] as const) {
    const href = opinionMail(lang, 'Android · Chrome 138'), { to, subject, body } = parts(href);
    expect(to).toBe(CONTACT);
    expect(subject).toContain('Pocket Tarmac');
    expect(body).toContain(asks);
    expect(body.trimEnd()).toMatch(/Pocket Tarmac \d+\.\d+\.\d+ · Android · Chrome 138$/);
    // une messagerie n'attend que ces retours à la ligne, et certaines montrent les « + » tels quels
    expect(href).toContain('%0D%0A');
    expect(href).not.toMatch(/\+|%0A%0A|\s/);
  }
});

test('réglages : « Donner mon avis » prépare l’e-mail, et montre l’adresse si rien ne s’ouvre', () => {
  mount();
  click($('.gear'));
  const link = $<HTMLAnchorElement>('a.opinion');
  expect(link.querySelector('b')!.textContent).toBe('Donner mon avis');
  expect(parts(link.href).to).toBe(CONTACT);
  expect(dialog()!.textContent).not.toContain(CONTACT);
  link.addEventListener('click', (e) => e.preventDefault());
  click(link);
  expect($('[role=status]').textContent).toContain(CONTACT);
  click($('[lang=en]'));
  expect(parts($<HTMLAnchorElement>('a.opinion').href).body).toContain('What I like');
});

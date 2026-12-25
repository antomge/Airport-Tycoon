/** L'e-mail que prépare « Donner mon avis ». Le joueur le relit, le change s'il veut et l'envoie lui-même : le jeu n'envoie rien. */
import { CONTACT } from '../content/site.ts';
import { t, type Lang } from '../content/i18n.ts';

/** Le navigateur en deux mots, comme « Chrome 138 ». Les noms trompeurs passent en premier : presque tous se disent aussi Chrome ou Safari. */
const ENGINES: [name: string, mark: RegExp][] = [['Edge', /Edg\w*\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]];
export function engineOf(agent: string): string {
  for (const [name, mark] of ENGINES) { const found = mark.exec(agent); if (found) return `${name} ${found[1]}`; }
  return '';
}

/** `about` : l'appareil et son navigateur, écrits en bas du message, sous les yeux du joueur */
export function opinionMail(lang: Lang, about: string): string {
  const signed = [`Pocket Tarmac ${import.meta.env.VITE_VERSION}`, about].filter(Boolean).join(' · ');
  const body = `${t(lang, 'opinion.body')}\n\n${signed}`.replaceAll('\n', '\r\n');
  return `mailto:${CONTACT}?subject=${encodeURIComponent(t(lang, 'opinion.subject'))}&body=${encodeURIComponent(body)}`;
}

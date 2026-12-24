/** Nombres, montants et durées, écrits comme on les lit en français et en anglais. */
import type { Lang } from '../content/i18n.ts';

const THIN = '\u202f', HARD = '\u00a0';
const NAMED: Record<Lang, string[]> = { fr: ['M', 'Md', 'T'], en: ['M', 'B', 'T'] };
/** absorbe les erreurs d'arrondi des nombres à virgule : 1,24 ne doit pas devenir 1,23 */
const EPS = 1e-9;

type Round = (n: number) => number;
interface Shape {
  /** passe aux milliers (k) dès 10 000, pour les petites places */
  short?: boolean;
  /** garde les zéros de fin, pour qu'un compteur ne change pas de largeur */
  steady?: boolean;
  round?: Round;
}

/** 0 = millions, 1 = milliards, 2 = billions, puis aa, ab… */
function suffix(lang: Lang, rank: number): string {
  const letter = (n: number) => String.fromCharCode(97 + n), rest = rank - 3;
  return NAMED[lang][rank] ?? letter(Math.floor(rest / 26) % 26) + letter(rest % 26);
}

const grouped = (n: number, lang: Lang) => String(n).replace(/\B(?=(\d{3})+$)/g, lang === 'fr' ? THIN : ',');
const point = (s: string, lang: Lang) => (lang === 'fr' ? s.replace('.', ',') : s);
const trim = (s: string) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);

/** Un nombre positif et son suffixe, trois chiffres significatifs au-delà du million. */
function scaled(n: number, lang: Lang, { short = false, steady = false, round = Math.floor }: Shape): [string, string] {
  const nudge = round === Math.ceil ? -EPS : EPS;
  const whole = Math.max(0, round(n + nudge));
  if (whole < (short ? 1e4 : 1e6)) return [grouped(whole, lang), ''];
  let rank = short && whole < 1e6 ? -1 : 0, v = n / (rank < 0 ? 1e3 : 1e6);
  while (v >= 1000) { v /= 1000; rank++; }
  let digits = v < 10 ? 2 : v < 100 ? 1 : 0;
  if (short) digits = Math.min(digits, 1);
  v = round(v * 10 ** digits + nudge) / 10 ** digits;
  if (v >= 1000) { v /= 1000; rank++; digits = steady ? 2 : 0; }
  const text = v.toFixed(digits);
  return [point(steady ? text : trim(text), lang), rank < 0 ? (lang === 'fr' ? 'k' : 'K') : suffix(lang, rank)];
}

const dollars = ([digits, unit]: [string, string], lang: Lang) =>
  (lang === 'fr' ? `${digits}${THIN}${unit}$` : `$${digits}${unit}`);

function amount(n: number, lang: Lang, shape: Shape): string {
  if (Number.isNaN(n)) return amount(0, lang, shape);
  if (n < 0) return n > -1 ? amount(0, lang, shape) : `\u2212${amount(-n, lang, shape)}`;
  if (n === Infinity) return dollars(['\u221e', ''], lang);
  return dollars(scaled(n, lang, shape), lang);
}

/** Ce qu'on possède ou gagne, arrondi vers le bas : 950 $, 12 480 $, 1,24 M$, 3,5 Md$… */
export const money = (n: number, lang: Lang): string => amount(n, lang, {});
/** La même chose à largeur stable, pour le compteur en haut de l'écran. */
export const counter = (n: number, lang: Lang): string => amount(n, lang, { steady: true });
/** En très court, pour les bulles de la carte : 950 $, 12 k$, 1,2 M$. */
export const brief = (n: number, lang: Lang): string => amount(n, lang, { short: true });
/** Ce qu'on paie, arrondi vers le haut : on n'annonce jamais moins que le prix. */
export const price = (n: number, lang: Lang): string => amount(n, lang, { round: Math.ceil });

/** Un revenu par seconde, avec ses décimales quand il est petit : +0,4 $/s. */
export function rate(n: number, lang: Lang, short = false): string {
  const small = n > 0 && n < 10;
  let text = amount(n, lang, { short });
  if (small) {
    const s = trim((Math.floor(n * (n < 0.1 ? 100 : 10) + EPS) / (n < 0.1 ? 100 : 10)).toFixed(2));
    text = dollars([point(s, lang), ''], lang);
  }
  return `${n < 0 ? '' : '+'}${text}/s`;
}

/** Un nombre de choses : passagers, vols. */
export function count(n: number, lang: Lang, short = false): string {
  if (!(n > 0)) return '0';
  if (n < 10 && n % 1 > 0.05) return point(trim((Math.floor(n * 10 + EPS) / 10).toFixed(1)), lang);
  const [digits, unit] = scaled(n, lang, { short });
  return unit ? digits + THIN + unit : digits;
}

/** Un petit nombre qu'on possède, Ailes ou Miles : entier jusqu'à 99 999, puis en court. */
export const tally = (n: number, lang: Lang): string => count(Math.floor(n), lang, n >= 1e5);

/** Une part de 0 à 1. N'affiche 100 % que lorsque c'est vraiment fini. */
export const percent = (part: number, lang: Lang): string =>
  `${Math.floor(Math.min(1, Math.max(0, part)) * 100 + EPS)}${lang === 'fr' ? THIN : ''}%`;

/** Un compte à rebours pour les petites places : 1 h 59, 45 min, 24 s. N'annonce jamais zéro tant qu'il reste du temps. */
export function countdown(sec: number): string {
  if (sec <= 60) return `${Math.ceil(sec - EPS)}${HARD}s`;
  const min = Math.ceil(sec / 60 - EPS), h = Math.floor(min / 60), rest = min % 60;
  return h ? `${h}${HARD}h${rest ? HARD + String(rest).padStart(2, '0') : ''}` : `${min}${HARD}min`;
}

/** 45 min, 3 h 12 min, 2 j 4 h */
export function duration(sec: number, lang: Lang): string {
  const min = Math.max(1, Math.floor(sec / 60 + EPS)), h = Math.floor(min / 60), d = Math.floor(h / 24);
  const join = (a: number, ua: string, b: number, ub: string) =>
    `${a}${HARD}${ua}${b ? `${HARD}${b}${HARD}${ub}` : ''}`;
  if (d) return join(d, lang === 'fr' ? 'j' : 'd', h % 24, 'h');
  return h ? join(h, 'h', min % 60, 'min') : `${min}${HARD}min`;
}

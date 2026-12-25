/** Les pages demandées par les magasins, à côté du jeu en ligne : confidentialité et suppression du compte, en français et en anglais. */
import { PRIVACY, REMOVAL, SITE } from './src/content/site.ts';

/** Adresse e-mail publique du jeu, choisie par le joueur. Vide : pas encore choisie, et la version du magasin refuse de se fabriquer. */
export const CONTACT = '';

type Lang = 'fr' | 'en';
/** un paragraphe, ou une liste */
type Part = string | string[];
interface Page { file: string; title: string; intro: string; sections: [title: string, ...parts: Part[]][] }

/** À changer en même temps que ce que disent les pages. */
const DATE = { fr: '25 décembre 2026', en: '25 December 2026' };
const link = (href: string, text: string) => `<a href="${href}">${text}</a>`;
const mail = (none: string) => (CONTACT ? link(`mailto:${CONTACT}`, CONTACT) : `<b>${none}</b>`);

export const PAGES: Record<Lang, [privacy: Page, removal: Page]> = {
  fr: [{
    file: `${PRIVACY.fr}.html`, title: 'Confidentialité',
    intro: 'Ce que Pocket Tarmac sait de toi, pourquoi, et comment tout effacer.',
    sections: [
      ['En bref', [
        'Tu peux jouer sans compte : ta partie reste alors sur ton appareil.',
        'Avec un compte, ton adresse e-mail et ta partie sont gardées en ligne, pour que tu la retrouves ailleurs.',
        'Une pub ne se lance que si tu la demandes. Rien de Google ne se charge pour elle avant.',
        'Rien n’est vendu, et le jeu ne contient aucun outil de mesure d’audience.',
      ]],
      ['Qui s’en occupe', `L’éditeur de Pocket Tarmac, dont le nom est affiché sur la fiche du jeu dans les magasins d’applications. Pour toute question : ${mail('adresse à venir')}.`],
      ['Si tu joues sans compte', 'Ta partie et tes réglages sont enregistrés sur ton appareil, et n’en sortent pas. Ils disparaissent si tu désinstalles le jeu ou si tu effaces les données de ton navigateur.',
        `Si tu joues dans un navigateur, notre hébergeur ${link('https://www.cloudflare.com/privacypolicy/', 'Cloudflare')} reçoit ton adresse IP et le type de ton navigateur, comme pour tout site, afin d’envoyer la page et de la protéger.`],
      ['Si tu crées un compte', 'Le compte est facultatif. Il sert uniquement à te reconnaître et à te rendre ta partie. Voici ce qui est gardé :', [
        'ton adresse e-mail et ton identifiant Google ;',
        'ton nom et ta photo, que Google envoie avec : le jeu ne s’en sert pas et ne les montre à personne ;',
        'ta partie, le type d’appareil qui l’a envoyée, et la date ;',
        'des informations de connexion, comme l’adresse IP et la date, pour la sécurité du compte.',
      ], `Ces données sont hébergées à Londres par ${link('https://supabase.com/privacy', 'Supabase')}, qui travaille pour nous. La connexion elle-même passe par ${link('https://policies.google.com/privacy?hl=fr', 'Google')}.`],
      ['Si tu regardes une pub', 'Les pubs viennent de Google. Au premier appui sur un bouton « Pub », Google peut recevoir l’identifiant publicitaire de ton téléphone, ton adresse IP, des informations sur ton appareil et ce que tu fais de la pub.',
        'En Europe, le jeu te demande d’abord ton accord. Tu peux refuser les pubs personnalisées et garder tes bonus. Ton choix se change dans Réglages, « Mes choix pour les pubs ».',
        `Voir ${link('https://policies.google.com/technologies/partner-sites?hl=fr', 'comment Google utilise ces informations')}.`],
      ['Les messages du jeu', 'Le message « caisse pleine » est coupé au départ. Si tu l’actives, il est préparé par ton téléphone : rien n’est envoyé sur Internet.'],
      ['Combien de temps', [
        'Ton compte et ta partie : jusqu’à ce que tu les supprimes.',
        'Les parties mises de côté quand tu choisis entre deux parties : 30 jours.',
        'Après une suppression, les copies de secours et les journaux techniques de l’hébergeur s’effacent selon ses propres délais.',
      ]],
      ['Tes droits', `Tu peux demander à voir tes données, à les corriger, à les récupérer ou à les effacer, et t’opposer à leur usage. Pour tout effacer toi-même : ${link(`./${REMOVAL.fr}.html`, 'supprimer mon compte')}. Pour le reste, écris à ${mail('adresse à venir')}.`,
        `Si la réponse ne te convient pas, tu peux t’adresser à la ${link('https://www.cnil.fr/fr/plaintes', 'CNIL')}, ou à l’autorité de ton pays.`],
      ['Les plus jeunes', 'Pocket Tarmac s’adresse aux joueurs de 13 ans et plus. Si un enfant plus jeune a créé un compte, ses parents peuvent le supprimer ou nous écrire.'],
      ['Si cette page change', 'La date écrite en bas change avec elle.'],
    ],
  }, {
    file: `${REMOVAL.fr}.html`, title: 'Supprimer mon compte',
    intro: 'Tu peux supprimer ton compte Pocket Tarmac toi-même, depuis le jeu installé ou depuis cette page.',
    sections: [
      ['Depuis le jeu', ['Ouvre les réglages, en haut à droite.', 'Touche « Mon compte ».', 'Touche « Supprimer mon compte », puis confirme deux fois.']],
      ['Sans le jeu installé', [`Ouvre ${link(`${SITE}/`, 'Pocket Tarmac dans ton navigateur')}.`, 'Dans les réglages, touche « Protéger ma progression » et connecte-toi avec le même compte Google. Si le jeu te demande de choisir entre deux parties, tu peux remettre à plus tard.', 'Rouvre les réglages, touche « Mon compte », puis « Supprimer mon compte ».']],
      ['Tu n’y arrives pas ?', `Écris à ${mail('adresse à venir')} depuis l’adresse de ton compte. Nous le supprimerons en moins de 30 jours.`],
      ['Ce qui est effacé', ['ton adresse e-mail, ton nom, ta photo et ton identifiant Google ;', 'ta partie en ligne, et les parties mises de côté ;', 'tes informations de connexion.'],
        'C’est immédiat et définitif. Seuls les copies de secours et les journaux techniques de l’hébergeur s’effacent plus tard, selon ses propres délais.'],
      ['Ce qui reste', 'La partie enregistrée sur ton appareil : elle t’appartient, et tu peux continuer à jouer. Pour l’effacer aussi, désinstalle le jeu ou choisis « Recommencer à zéro » dans les réglages.'],
    ],
  }],
  en: [{
    file: `${PRIVACY.en}.html`, title: 'Privacy',
    intro: 'What Pocket Tarmac knows about you, why, and how to erase it all.',
    sections: [
      ['In short', [
        'You can play without an account: your game then stays on your device.',
        'With an account, your email address and your game are kept online, so you can find your game elsewhere.',
        'An ad only starts if you ask for it. Nothing from Google loads for it before that.',
        'Nothing is sold, and the game contains no analytics.',
      ]],
      ['Who is in charge', `The publisher of Pocket Tarmac, whose name is shown on the game’s page in the app stores. For any question: ${mail('address coming soon')}.`],
      ['If you play without an account', 'Your game and settings are saved on your device and never leave it. They disappear if you uninstall the game or clear your browser data.',
        `If you play in a browser, our host ${link('https://www.cloudflare.com/privacypolicy/', 'Cloudflare')} receives your IP address and browser type, as any website does, to send the page and protect it.`],
      ['If you create an account', 'The account is optional. It is only used to recognise you and give you your game back. This is what we keep:', [
        'your email address and your Google identifier;',
        'your name and picture, which Google sends along: the game does not use them and shows them to nobody;',
        'your game, the type of device that sent it, and the date;',
        'sign-in information, such as IP address and date, to keep the account secure.',
      ], `This data is hosted in London by ${link('https://supabase.com/privacy', 'Supabase')}, working for us. Signing in goes through ${link('https://policies.google.com/privacy?hl=en', 'Google')}.`],
      ['If you watch an ad', 'Ads come from Google. The first time you press an “Ad” button, Google may receive your phone’s advertising ID, your IP address, information about your device and how you interact with the ad.',
        'In Europe, the game asks for your consent first. You can refuse personalised ads and still get your bonuses. Change your mind in Settings, “My ad choices”.',
        `See ${link('https://policies.google.com/technologies/partner-sites?hl=en', 'how Google uses this information')}.`],
      ['Messages from the game', 'The “cash box is full” message is off to begin with. If you turn it on, your phone prepares it: nothing is sent over the Internet.'],
      ['For how long', [
        'Your account and your game: until you delete them.',
        'Games set aside when you choose between two games: 30 days.',
        'After a deletion, the host’s backups and technical logs are erased on its own schedule.',
      ]],
      ['Your rights', `You can ask to see, correct, export or erase your data, and object to its use. To erase everything yourself: ${link(`./${REMOVAL.en}.html`, 'delete my account')}. For anything else, write to ${mail('address coming soon')}.`,
        `If the answer does not suit you, you can contact the French authority, the ${link('https://www.cnil.fr/en', 'CNIL')}, or the one in your country.`],
      ['Younger players', 'Pocket Tarmac is meant for players aged 13 and over. If a younger child has created an account, their parents can delete it or write to us.'],
      ['If this page changes', 'The date at the bottom changes with it.'],
    ],
  }, {
    file: `${REMOVAL.en}.html`, title: 'Delete my account',
    intro: 'You can delete your Pocket Tarmac account yourself, from the installed game or from this page.',
    sections: [
      ['From the game', ['Open the settings, at the top right.', 'Tap “My account”.', 'Tap “Delete my account”, then confirm twice.']],
      ['Without the game installed', [`Open ${link(`${SITE}/`, 'Pocket Tarmac in your browser')}.`, 'In the settings, tap “Protect my progress” and sign in with the same Google account. If the game asks you to choose between two games, you can leave it for later.', 'Open the settings again, tap “My account”, then “Delete my account”.']],
      ['Can’t manage it?', `Write to ${mail('address coming soon')} from your account’s address. We will delete it within 30 days.`],
      ['What is erased', ['your email address, name, picture and Google identifier;', 'your online game, and the games set aside;', 'your sign-in information.'],
        'It is immediate and final. Only the host’s backups and technical logs are erased later, on its own schedule.'],
      ['What stays', 'The game saved on your device: it is yours, and you can keep playing. To erase it too, uninstall the game or choose “Start over” in the settings.'],
    ],
  }],
};

/** En français, une ponctuation double ne se sépare pas de son mot : l'espace devient insécable. */
const set = (html: string, lang: Lang) => (lang === 'fr' ? html.replace(/ (?=[;:?!»])/g, '\u00a0').replace(/« /g, '«\u00a0') : html);

const part = (p: Part, numbered: boolean) => (typeof p === 'string' ? `<p>${p}</p>` : `<${numbered ? 'ol' : 'ul'}>${p.map((x) => `<li>${x}</li>`).join('')}</${numbered ? 'ol' : 'ul'}>`);

/** Chaque page finie. Aucun programme dedans : elles se lisent partout, sous les règles de sécurité du jeu. */
export function sitePages(): { file: string; html: string }[] {
  return (['fr', 'en'] as const).flatMap((lang) => PAGES[lang].map((page, i) => {
    const other = PAGES[lang === 'fr' ? 'en' : 'fr'][i]!, sibling = PAGES[lang][1 - i]!;
    // sur la page de suppression, les premières listes sont des étapes
    const body = page.sections.map(([title, ...parts], n) => set(`<section>\n<h2>${title}</h2>\n${parts.map((p) => part(p, i === 1 && n < 2)).join('\n')}\n</section>`, lang)).join('\n');
    return { file: page.file, html: `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${page.title} · Pocket Tarmac</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${page.intro}">
<link rel="icon" type="image/png" href="./art/app/favicon.png">
<link rel="stylesheet" href="./pages.css">
</head>
<body>
<header>
<img src="./art/app/icon-192.png" alt="" width="64" height="64">
<div><p>Pocket Tarmac</p><h1>${page.title}</h1></div>
<nav><a href="./${other.file}" lang="${lang === 'fr' ? 'en' : 'fr'}">${lang === 'fr' ? 'English' : 'Français'}</a></nav>
</header>
<main>
<p class="intro">${page.intro}</p>
${body}
</main>
<footer><a href="./${sibling.file}">${sibling.title}</a><span>${lang === 'fr' ? 'Mis à jour le' : 'Updated on'} ${DATE[lang]}</span></footer>
</body>
</html>
` };
  }));
}

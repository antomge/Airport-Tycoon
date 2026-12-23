/**
 * Tous les textes visibles du jeu.
 * On écrit avec des espaces et des apostrophes ordinaires : `typeset` pose les espaces insécables
 * et les apostrophes courbes. Une clé absente de l'une des deux langues est une erreur de compilation.
 */
import type { AirportId, ElementId } from '../sim/types.ts';

export type Lang = 'fr' | 'en';

/** Textes que les règles du jeu rendent obligatoires : un nouvel élément sans nom ne compile pas. */
type Needed = `name.${ElementId}` | `about.${ElementId}` | `airport.${AirportId}` | `the.${AirportId}`;

const fr = {
  'airport.aerodrome': 'Aérodrome',
  'airport.regional': 'Aéroport régional',
  'airport.national': 'Aéroport national',
  'the.aerodrome': "l'aérodrome",
  'airport.international': 'Aéroport international',
  'the.regional': "l'aéroport régional",
  'the.national': "l'aéroport national",

  'name.parking': 'Parking et navettes',
  'name.checkin': 'Enregistrement',
  'name.checkin.aerodrome': 'Accueil',
  'name.baggage': 'Tri des bagages',
  'name.baggage.aerodrome': 'Bagages',
  'name.security': 'Sûreté',
  'name.gate': "Portes d'embarquement",
  'name.gate.aerodrome': 'Porte',
  'name.carousel': 'Tapis à bagages',
  'name.vending': 'Distributeur',
  'name.coffee': 'Kiosque à café',
  'name.press': 'Presse',
  'name.cafe': 'Café',
  'name.souvenirs': 'Souvenirs',
  'name.tourism': 'Avion de tourisme',
  'name.turboprop': 'Turbopropulseur',
  'name.jet': 'Jet moyen-courrier',

  'about.parking': 'On se gare, une navette arrive, et le voyage commence.',
  'about.checkin': 'Le premier sourire de ton aéroport.',
  'about.baggage': 'Chaque valise trouve son avion.',
  'about.security': 'Un contrôle rapide, et tout le monde passe.',
  'about.gate': 'Le dernier arrêt avant de monter à bord.',
  'about.carousel': 'Les valises arrivent, les passagers repartent.',
  'about.vending': "Un petit creux ? C'est réglé.",
  'about.coffee': 'Un café chaud avant de partir.',
  'about.press': 'Journaux, magazines, mots croisés.',
  'about.cafe': 'De vraies tables, et des croissants tout chauds.',
  'about.souvenirs': 'Boules à neige, aimants et peluches de pilote.',
  'about.tourism': 'Petit, fidèle, toujours prêt à partir.',
  'about.turboprop': 'Plus de places à chaque vol.',
  'about.jet': 'Deux réacteurs, et tout le pays à portée.',

  'hud.label': 'Ton aéroport en bref',
  'hud.cash': 'Argent : {cash}, {rate}',
  'hud.wings': 'Ailes',
  'hud.wingsLabel': "Ailes : 0. Découvrir l'Envol",
  'hud.settings': 'Réglages',
  'hud.settingsAlert': 'Réglages, attention : sauvegarde impossible',
  'hud.goalLabel': 'Prochain aéroport : {name}, {percent}',
  'hud.goalLevels': 'Chaque service au niveau {level}',
  'hud.goalMove': 'Déménager !',
  'hud.goalDone': 'Objectif atteint !',

  'tab.label': 'Menus',
  'tab.services': 'Services',
  'tab.shops': 'Boutiques',
  'tab.planes': 'Avions',
  'tab.team': 'Équipe',
  'tab.flight': 'Envol',
  'tab.slow': 'le goulot est ici',
  'tab.new': 'à ouvrir',
  'tab.locked': 'verrouillé',

  'hint.slowService': 'Le goulot ralentit tout le circuit.',
  'hint.slowPlane': 'Tes avions sont pleins : ils limitent tout le circuit.',
  'hint.shops': 'Plus tu as de passagers, plus tu vends.',
  'hint.planes': 'Chaque vol rapporte une taxe.',
  'hint.flowing': 'Tout roule, aucun goulot.',
  'hint.planesNext': "Tes services ont de l'avance : améliore tes avions.",
  'hint.show': 'Montrer le goulot',

  'qty.label': 'Quantité par achat',
  'qty.max': 'Max',

  'row.level': 'Niv. {level}',
  'row.perMin': '{n}/min',
  'row.slow': 'Goulot',
  'row.who': 'pass.',
  'row.first': "L'améliorer ne rapporte rien pour l'instant : commence par « {name} ».",
  'row.next': 'Au niveau {level}, son rendement double.',
  'row.new': 'Ouvert !',
  'row.boost': '×{n} !',
  'row.freed': 'Débloqué !',

  'buy.open': 'Ouvrir',
  'buy.openLabel': 'Ouvrir {name}',
  'buy.upLabel': 'Améliorer {name}',
  'buy.missing': 'Il te manque {cash}.',
  'buy.done': '{name}, niveau {level}.',
  'buy.freed': '{name}, niveau {level}. Goulot réglé !',
  'buy.boost': '{name}, niveau {level} : rendement multiplié par {n} !',
  'buy.opened': '{name} : ouvert !',

  'stats.title': 'Ton aéroport',
  'stats.departures': 'Départs',
  'stats.arrivals': 'Arrivées',
  'stats.pax': 'Passagers accueillis',
  'stats.flights': 'Vols traités',

  'locked.tag': 'Verrouillé',
  'team.title': 'Ton équipe',
  'team.text': "Ici, tu recruteras des responsables pour tes services, tes boutiques et ta piste. Ils feront mieux tourner leur secteur et te suivront d'un aéroport à l'autre.",
  'flight.title': "L'Envol",
  'flight.text': "Un jour, tu pourras tout revendre et repartir de l'aérodrome avec des Ailes. Chaque Aile augmente tes revenus, pour toujours.",

  'scene.none': "La carte ne peut pas s'afficher sur cet appareil. Le jeu continue avec les menus.",

  'ok': "C'est noté",
  'later': 'Plus tard',
  'close': 'Fermer',

  'offline.title': 'Te revoilà !',
  'offline.text': 'Ton aéroport a tourné sans toi pendant {time}.',
  'offline.capped': "Ton absence a duré {away}. Sans toi, ton aéroport tourne {time} au maximum.",
  'offline.cash': 'Gagné en ton absence',
  'offline.pax': 'Passagers',
  'offline.flights': 'Vols',
  'offline.go': 'Au travail !',

  'move.title': 'En route pour {name} !',
  'move.titleSoon': 'Prochaine étape : {name}',
  'move.text': "Tu revends tout et tu repars plus grand. Les niveaux reviennent à 1, mais chaque passager rapporte bien plus.",
  'move.textSoon': 'Remplis ces deux objectifs pour déménager.',
  'move.budget': 'Ton budget de départ',
  'move.new': 'Ce qui t\'attend là-bas',
  'move.goalCash': 'Revenus',
  'move.goalLevels': 'Services au niveau {level}',
  'move.done': 'fait',
  'move.go': 'Déménager',

  'moved.title': 'Bienvenue !',
  'moved.text': "Voici ton aéroport régional : plus de passagers, plus d'avions, et de nouvelles boutiques à ouvrir.",
  'moved.budget': 'En caisse',
  'moved.go': 'Au travail !',

  'end.title': 'Bravo, objectif atteint !',
  'end.titleSoon': "Cap sur l'aéroport national",
  'end.text': "L'aéroport national arrive bientôt. En attendant, tu peux faire grandir le tien autant que tu veux : le jeu continue !",
  'end.textSoon': "Remplis ces deux objectifs pour boucler l'aéroport régional. L'aéroport national arrive bientôt.",
  'end.earned': 'Gagné depuis le début',
  'end.go': 'Continuer à jouer',

  'settings.title': 'Réglages',
  'settings.self': 'Français',
  'settings.lang': 'Langue',
  'settings.motion': 'Réduire les animations',
  'settings.motionText': "Moins de mouvement à l'écran.",
  'settings.eco': 'Mode économie',
  'settings.ecoText': 'Image moins fluide, batterie ménagée.',
  'settings.saved': "Ta partie s'enregistre toute seule sur cet appareil.",
  'settings.unsaved': "Sauvegarde impossible : ta partie sera perdue si tu fermes le jeu.",
  'settings.reset': 'Recommencer à zéro',

  'reset.title': 'Recommencer à zéro ?',
  'reset.text': 'Ton aéroport, ton argent et tous tes niveaux seront effacés.',
  'reset.next': 'Continuer',
  'reset.cancel': 'Annuler',
  'reset.title2': 'Tout effacer, vraiment ?',
  'reset.text2': "Dernière question : une fois effacée, ta partie ne pourra pas être récupérée.",
  'reset.go': 'Tout effacer',
  'reset.keep': 'Garder ma partie',

  'other.title': 'Le jeu est ouvert ailleurs',
  'other.text': 'Ton aéroport tourne déjà dans un autre onglet. Tu peux reprendre la partie ici, rien ne sera perdu.',
  'other.go': 'Jouer ici',

  'newer.title': 'Une mise à jour est prête',
  'newer.text': 'Ta partie a été enregistrée avec une version plus récente du jeu. Recharge la page pour la retrouver : rien n\'est perdu.',
  'newer.go': 'Recharger',

  'nosave.title': 'Sauvegarde impossible',
  'nosave.text': "Le jeu n'arrive pas à enregistrer ta partie : elle sera perdue si tu le fermes.",
  'nosave.tip': 'Essaie de quitter la navigation privée ou de libérer un peu de place sur ton appareil.',
  'nosave.go': 'Jouer quand même',

  'tuto.label': 'Premiers pas',
  'tuto.step': 'Étape {n} sur 5',
  'tuto.skip': 'Passer',
  'tuto.ok': 'Compris !',
  'tuto.checkin': "Bienvenue ! Améliore l'Accueil : plus de passagers, plus d'argent.",
  'tuto.checkinTab': "Bienvenue ! Ouvre les Services pour améliorer l'Accueil.",
  'tuto.vendingTab': 'Tes passagers ont un petit creux. Va voir les Boutiques !',
  'tuto.vending': 'Ouvre ton Distributeur : chaque passager peut y laisser quelques pièces.',
  'tuto.slowTab': 'Un service freine tout le monde. Va voir lequel !',
  'tuto.slow': "Un goulot ! Ce service va deux fois moins vite que les autres et freine tout le monde. Améliore-le pour débloquer le circuit.",
  'tuto.slowPlane': "Un goulot ! Tes avions sont pleins et freinent tout le monde. Améliore-les pour débloquer le circuit.",
  'tuto.planeTab': 'Et tes avions ? Va leur jeter un œil.',
  'tuto.plane': 'Améliore ton avion : plus de places et une plus belle taxe à chaque vol.',
  'tuto.goal': 'Remplis cette barre pour déménager dans un aéroport plus grand. À toi de jouer !',
} satisfies Record<Needed, string> & Record<string, string>;

export type Key = keyof typeof fr;

const en: Record<Key, string> = {
  'airport.aerodrome': 'Airfield',
  'airport.regional': 'Regional airport',
  'airport.national': 'National airport',
  'airport.international': 'International airport',
  'the.aerodrome': 'the airfield',
  'the.regional': 'the regional airport',
  'the.national': 'the national airport',

  'name.parking': 'Parking and shuttles',
  'name.checkin': 'Check-in',
  'name.checkin.aerodrome': 'Front desk',
  'name.baggage': 'Baggage sorting',
  'name.baggage.aerodrome': 'Baggage',
  'name.security': 'Security',
  'name.gate': 'Boarding gates',
  'name.gate.aerodrome': 'Gate',
  'name.carousel': 'Baggage claim',
  'name.vending': 'Vending machine',
  'name.coffee': 'Coffee stand',
  'name.press': 'Newsstand',
  'name.cafe': 'Café',
  'name.souvenirs': 'Gift shop',
  'name.tourism': 'Light aircraft',
  'name.turboprop': 'Turboprop',
  'name.jet': 'Mid-range jet',

  'about.parking': 'Park the car, hop on the shuttle, and off you go.',
  'about.checkin': 'The first smile your passengers see.',
  'about.baggage': 'Gets every suitcase onto its plane.',
  'about.security': 'Quick checks, happy travellers.',
  'about.gate': 'The last stop before boarding.',
  'about.carousel': 'Grab your bag and off you go.',
  'about.vending': 'Snacks for the peckish.',
  'about.coffee': 'One hot coffee before take-off.',
  'about.press': 'Papers, magazines, crosswords.',
  'about.cafe': 'Proper tables and warm croissants.',
  'about.souvenirs': 'Snow globes, magnets and pilot teddies.',
  'about.tourism': 'Small, trusty, always ready to go.',
  'about.turboprop': 'More seats on every flight.',
  'about.jet': 'Two engines, and the whole country within reach.',

  'hud.label': 'Your airport at a glance',
  'hud.cash': 'Cash: {cash}, {rate}',
  'hud.wings': 'Wings',
  'hud.wingsLabel': 'Wings: 0. See what Take-off is',
  'hud.settings': 'Settings',
  'hud.settingsAlert': "Settings, warning: your game can't be saved",
  'hud.goalLabel': 'Next airport: {name}, {percent}',
  'hud.goalLevels': 'Every service at level {level}',
  'hud.goalMove': 'Time to move!',
  'hud.goalDone': 'Goal reached!',

  'tab.label': 'Menus',
  'tab.services': 'Services',
  'tab.shops': 'Shops',
  'tab.planes': 'Planes',
  'tab.team': 'Team',
  'tab.flight': 'Take-off',
  'tab.slow': 'the bottleneck is here',
  'tab.new': 'ready to open',
  'tab.locked': 'locked',

  'hint.slowService': 'The bottleneck slows everyone down.',
  'hint.slowPlane': "Your planes are full, and that's holding everyone up.",
  'hint.shops': 'More passengers means more sales.',
  'hint.planes': 'Every flight pays a landing fee.',
  'hint.flowing': 'Smooth sailing, no bottleneck.',
  'hint.planesNext': 'Your services are ahead: upgrade your planes.',
  'hint.show': 'Show the bottleneck',

  'qty.label': 'Levels per purchase',
  'qty.max': 'Max',

  'row.level': 'Lv. {level}',
  'row.perMin': '{n}/min',
  'row.slow': 'Bottleneck',
  'row.who': 'pass.',
  'row.first': "Upgrading this won't earn more for now: start with {name}.",
  'row.next': 'Its output doubles at level {level}.',
  'row.new': 'Now open!',
  'row.boost': '×{n}!',
  'row.freed': 'Unblocked!',

  'buy.open': 'Open',
  'buy.openLabel': 'Open {name}',
  'buy.upLabel': 'Upgrade {name}',
  'buy.missing': 'You need {cash} more.',
  'buy.done': '{name}, level {level}.',
  'buy.freed': '{name}, level {level}. Bottleneck cleared!',
  'buy.boost': '{name}, level {level}: output multiplied by {n}!',
  'buy.opened': '{name} is now open!',

  'stats.title': 'Your airport',
  'stats.departures': 'Departures',
  'stats.arrivals': 'Arrivals',
  'stats.pax': 'Passengers served',
  'stats.flights': 'Flights handled',

  'locked.tag': 'Locked',
  'team.title': 'Your team',
  'team.text': "This is where you'll hire managers for your services, shops and runway. They'll get more out of their area and follow you from one airport to the next.",
  'flight.title': 'Take-off',
  'flight.text': "One day you'll be able to sell everything and start again from the airfield with Wings. Each Wing boosts your income, forever.",

  'scene.none': "The map can't be shown on this device. You can keep playing with the menus.",

  'ok': 'Got it',
  'later': 'Not yet',
  'close': 'Close',

  'offline.title': 'Welcome back!',
  'offline.text': 'Your airport kept running for {time} while you were away.',
  'offline.capped': 'You were gone for {away}. Your airport runs for up to {time} without you.',
  'offline.cash': 'Earned while you were away',
  'offline.pax': 'Passengers',
  'offline.flights': 'Flights',
  'offline.go': 'Back to work!',

  'move.title': 'Next stop: {name}!',
  'move.titleSoon': 'Next stop: {name}',
  'move.text': 'Sell up and start again somewhere bigger. Levels go back to 1, but every passenger is worth a lot more.',
  'move.textSoon': 'Reach both goals and you can move.',
  'move.budget': 'Your starting budget',
  'move.new': "What's waiting for you",
  'move.goalCash': 'Earned here',
  'move.goalLevels': 'Services at level {level}',
  'move.done': 'done',
  'move.go': 'Move',

  'moved.title': 'Welcome!',
  'moved.text': 'This is your regional airport: more passengers, more planes and new shops to open.',
  'moved.budget': 'In the bank',
  'moved.go': "Let's go!",

  'end.title': 'Goal reached, well done!',
  'end.titleSoon': 'Next stop: the national airport',
  'end.text': 'The national airport is coming soon. Until then yours keeps running, so grow it as big as you like!',
  'end.textSoon': 'Reach both goals to complete the regional airport. The national airport is coming soon.',
  'end.earned': 'Earned since day one',
  'end.go': 'Keep playing',

  'settings.title': 'Settings',
  'settings.self': 'English',
  'settings.lang': 'Language',
  'settings.motion': 'Reduce motion',
  'settings.motionText': 'Less movement on screen.',
  'settings.eco': 'Battery saver',
  'settings.ecoText': 'Less smooth, easier on the battery.',
  'settings.saved': 'Your game saves itself on this device.',
  'settings.unsaved': "Your game can't be saved: you'll lose it if you close this page.",
  'settings.reset': 'Start over',

  'reset.title': 'Start over?',
  'reset.text': 'Your airport, your cash and all your levels will be erased.',
  'reset.next': 'Continue',
  'reset.cancel': 'Cancel',
  'reset.title2': 'Erase everything?',
  'reset.text2': "Last chance: once it's gone, your game can't be recovered.",
  'reset.go': 'Erase it all',
  'reset.keep': 'Keep my game',

  'other.title': 'The game is open elsewhere',
  'other.text': "Your airport is already running in another tab. You can pick it up here, and you won't lose a thing.",
  'other.go': 'Play here',

  'newer.title': 'An update is ready',
  'newer.text': 'Your game was saved with a newer version. Reload the page to get it back. Nothing is lost.',
  'newer.go': 'Reload',

  'nosave.title': "Your game can't be saved",
  'nosave.text': "Something is stopping the game from saving. If you close it, you'll lose your progress.",
  'nosave.tip': 'Try leaving private browsing or freeing up some space on your device.',
  'nosave.go': 'Play anyway',

  'tuto.label': 'First steps',
  'tuto.step': 'Step {n} of 5',
  'tuto.skip': 'Skip',
  'tuto.ok': 'Got it!',
  'tuto.checkin': 'Welcome! Upgrade the Front desk: more passengers, more money.',
  'tuto.checkinTab': 'Welcome! Open Services to upgrade your Front desk.',
  'tuto.vendingTab': 'Your passengers are getting peckish. Take a look at Shops!',
  'tuto.vending': 'Open your Vending machine and let passengers spend their spare change.',
  'tuto.slowTab': 'One service is holding everyone up. Go and find it!',
  'tuto.slow': "A bottleneck! This service runs at half the speed of the others and holds everyone up. Upgrade it to clear the line.",
  'tuto.slowPlane': "A bottleneck! Your planes are full and hold everyone up. Upgrade them to clear the line.",
  'tuto.planeTab': 'What about your planes? Go and take a look.',
  'tuto.plane': 'Upgrade your plane: more seats and a bigger fee on every flight.',
  'tuto.goal': "Fill this bar to move to a bigger airport. It's all yours!",
};

const THIN = '\u202f', HARD = '\u00a0';

/** Espaces insécables et apostrophes : le français veut une espace fine avant ! ? ; $ et %. */
function typeset(lang: Lang, s: string): string {
  const out = s.replaceAll("'", '\u2019');
  if (lang === 'en') return out;
  return out.replace(/ ([!?;$%])/g, `${THIN}$1`).replace(/ (:|»)/g, `${HARD}$1`).replace(/« /g, `«${HARD}`);
}
const prepare = (lang: Lang, texts: Record<Key, string>) =>
  Object.fromEntries(Object.entries(texts).map(([k, s]) => [k, typeset(lang, s)])) as Record<Key, string>;

export const TEXTS: Record<Lang, Record<Key, string>> = { fr: prepare('fr', fr), en: prepare('en', en) };

/** Le texte `key`, où chaque {nom} est remplacé par la valeur correspondante. */
export function t(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  const text = TEXTS[lang][key];
  return vars ? text.replace(/\{(\w+)\}/g, (hole, name: string) => String(vars[name] ?? hole)) : text;
}

/** Nom d'un élément. Certains services changent de nom quand l'aéroport grandit. */
export function elementName(lang: Lang, airport: AirportId, id: ElementId): string {
  const own = `name.${id}.${airport}`;
  return t(lang, own in fr ? (own as Key) : `name.${id}`);
}

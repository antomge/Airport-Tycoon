/** La fiche du jeu dans les magasins. Longueurs de Google Play : nom 30, résumé 80, description 4 000. */
export interface Listing { name: string; short: string; full: string; news: string; shots: Record<Shot, string> }
/** les captures, dans l'ordre de la fiche */
export const SHOTS = ['start', 'services', 'grow', 'pilot', 'away', 'night'] as const;
export type Shot = typeof SHOTS[number];

export const LISTING: Record<'fr' | 'en', Listing> = {
  fr: {
    name: 'Pocket Tarmac : ton aéroport',
    short: "D'un petit aérodrome à un mégahub : un aéroport qui tourne même sans toi.",
    full: `Tout commence avec une piste, un petit terminal et quelques passagers pressés. À toi d'en faire un mégahub.

UN AÉROPORT QUI VIT
Les passagers s'enregistrent, les bagages défilent, les avions se posent et repartent. Chaque amélioration se voit sur la carte : plus de comptoirs, plus de tapis, des avions plus gros. Et la nuit, les pistes s'allument.

TOUT S'AMÉLIORE
• Enregistrement, bagages, sûreté, portes : trouve le service qui ralentit les autres.
• Des boutiques pour gagner plus sur chaque passager.
• Des avions de plus en plus grands, jusqu'au supersonique.
• Une équipe à recruter, qui fait progresser tout le reste.

SIX AÉROPORTS
Aérodrome, aéroport régional, national, international, grand hub, mégahub. À chaque déménagement, une nouvelle carte et de nouveaux métiers.

IL TOURNE SANS TOI
Ferme le jeu : l'aéroport continue de gagner de l'argent. Il tient 8 heures tout seul au début, et bien plus ensuite. Reviens encaisser quand tu veux.

ENVOLE-TOI
Quand tu es prêt, repars de l'aérodrome avec des Ailes : des avantages gardés pour toujours, et une partie qui va plus vite.

UN PILOTE AUTOMATIQUE
Plus tard, confie les améliorations, puis les déménagements, à ton pilote. Regarde-le faire, ou reprends la main : tu iras au moins aussi vite.

FAIT POUR LE TÉLÉPHONE
• Se joue d'une main, en portrait, avec ou sans réseau.
• Des missions, des succès et des couleurs pour tes avions.
• Sauvegarde automatique, et un compte facultatif pour retrouver ta partie ailleurs.

DES PUBS SEULEMENT SI TU EN VEUX
Aucune pub ne s'affiche toute seule. Tu peux en regarder une pour doubler tes gains ou accélérer ton aéroport, et finir le jeu à 100 % sans en voir une seule.`,
    news: 'Première version : six aéroports, les Ailes, le pilote automatique, les missions et les succès. Merci de l’essayer !',
    shots: {
      start: "Commence avec une piste et un terminal", services: 'Améliore chaque service', grow: "Déménage toujours plus grand",
      pilot: 'Confie tout au pilote automatique', away: 'Il gagne même sans toi', night: 'Jusqu’au mégahub',
    },
  },
  en: {
    name: 'Pocket Tarmac: Idle Airport',
    short: 'From a tiny airfield to a mega hub: an airport that runs even without you.',
    full: `It all starts with one runway, a small terminal and a few passengers in a hurry. It is up to you to turn it into a mega hub.

AN AIRPORT THAT LIVES
Passengers check in, bags roll by, planes land and leave again. You can see every upgrade on the map: more desks, more belts, bigger planes. And at night, the runways light up.

UPGRADE EVERYTHING
• Check-in, baggage, security, gates: find the service that slows down the others.
• Shops to earn more from every passenger.
• Bigger and bigger planes, all the way to supersonic.
• A team to hire, who make everything else better.

SIX AIRPORTS
Airfield, regional, national and international airports, major hub, mega hub. Every move brings a new map and new jobs.

IT RUNS WITHOUT YOU
Close the game: the airport keeps earning. It lasts 8 hours on its own at first, and much longer later. Come back to collect whenever you like.

TAKE OFF
When you are ready, start again from the airfield with Wings: bonuses you keep forever, and a faster game.

AN AUTOPILOT
Later on, hand the upgrades, then the moves, over to your autopilot. Watch it work, or take back control: you will be at least as fast.

MADE FOR YOUR PHONE
• Plays with one hand, in portrait, with or without a network.
• Missions, achievements and colours for your planes.
• Automatic saving, and an optional account to find your game elsewhere.

ADS ONLY IF YOU WANT THEM
No ad ever shows up by itself. You can watch one to double your earnings or speed up your airport, and finish the game at 100% without seeing any.`,
    news: 'First version: six airports, Wings, the autopilot, missions and achievements. Thank you for trying it!',
    shots: {
      start: 'Start with a runway and a terminal', services: 'Upgrade every service', grow: 'Move to bigger and bigger airports',
      pilot: 'Let the autopilot run it all', away: 'It earns even without you', night: 'All the way to the mega hub',
    },
  },
};

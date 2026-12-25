# Étape 4, lot 4, première partie : les pubs choisies

**But :** le joueur peut regarder une pub pour un bonus, dans l'application Android et sur le jeu en ligne. Validé avec lui le 24/12/2026, maquette à l'appui.

## Ce que le joueur voit

| Bonus | Où | Limite |
|---|---|---|
| Doubler les gains d'une absence | « Te revoilà » | une fois par retour, après 1 h d'absence au moins |
| Revenus ×2 pendant 2 h | Boutique, à côté du prix en Miles | 4 par jour, et la réserve de 8 h |

- Rien ne se lance tout seul, rien ne clignote. Le bouton vert-bleu avec la pellicule veut dire « pub », et rien d'autre.
- Le bonus exact est écrit avant. Pas de pub disponible, ou pub quittée avant la fin : on le dit, et rien n'est compté.
- Rien de Google ne se charge avant le premier toucher d'un bouton « pub ». L'accord demandé en Europe s'affiche à ce moment-là, et se revoit dans les réglages.
- Pas de pub dans la version Windows : elle sera payante sur Steam.

**Abandonnée : la pub « avion VIP »** de la conception. Mesuré sur 30 jours simulés, 5 visites par jour : 5 pubs VIP par jour ne font gagner aucun jour. Les deux autres amènent au grand hub au jour 5 au lieu de 6, au mégahub au jour 10 au lieu de 13. Le jeu reste finissable à 100 % sans pub.

## Choix techniques

- **Règles** dans `src/sim/ads.ts`, chiffres dans `src/content/market.ts`. La partie retient `ads: { day, count }` ; absent d'une ancienne sauvegarde, il vaut zéro, sans changer de version de format.
- Un pilote automatique peut avoir déménagé pendant l'absence : on ne double jamais plus que ce qui a été gagné dans l'aéroport actuel.
- **Une seule porte** : `src/app/ads.ts`. Elle montre la pub, puis donne le bonus elle-même : fermer une fenêtre ne le fait pas perdre. Le temps d'une pub n'est pas une absence.
- **Android** : un petit module à nous, `AdsPlugin.java`, sur les deux bibliothèques officielles de Google (pubs 1.7.0, accord européen 4.0.0). Le module tout fait le plus connu a été écarté : il embarque une bibliothèque tierce dont la version n'est pas fixée.
- **Web** : le système de Google pour les jeux web. La page n'a de pubs que si elle porte une balise `pubs`, posée à la construction (`pubs-page.ts`) :
  - `essai` sur les adresses d'essai de Cloudflare, donc toutes les branches sauf `main` ;
  - pas de compte à ces adresses : la connexion Google ne sait revenir qu'au jeu en ligne, et y emmenait le joueur. Une version d'essai n'a pas non plus à écrire dans une vraie partie ;
  - rien sur `main` tant que Google n'a pas accepté le site : les règles de sécurité y restent aussi strictes qu'avant.
- **Sécurité de la page avec pubs** : `script-src` par empreinte et `strict-dynamic`. Seul notre programme démarre, et lui seul peut appeler celui de Google. Essayé avec les pubs d'essai : même résultat que sans règle.

## Tâches

- [x] Règles et limite, avec leurs tests.
- [x] Boutons, messages, son coupé pendant la pub, choix dans les réglages.
- [x] Android : module, identifiants d'essai de Google, contrôle sur le téléphone simulé (`npm run android:ads`). L'accord européen refusé, la pub se joue quand même et le bonus arrive.
- [x] Web : page d'essai, règles de sécurité, tests navigateur, vraie pub d'essai regardée jusqu'au bout.
- [x] Essai par le joueur sur son iPhone, à l'adresse d'essai : la pub se joue correctement (25/12/2026).

## Mises de côté sur Android (25 décembre 2026)

Le joueur a choisi « non-trader » sur Google Play : son adresse et son téléphone restent privés, et le jeu ne rapporte rien. La version Android normale n'a donc plus de pubs, ni la bibliothèque de Google (de 6,8 à 4,9 Mo). Celle avec pubs reste fabricable : `npm run android -- --pubs`, puis `npm run android:ads`. Quand et comment les remettre : [google-play.md](../../../store/google-play.md), partie 6.

Trouvé au passage : cette bibliothèque retirait à l'application le droit de se réveiller après un redémarrage, et le message « caisse pleine » était perdu. Le droit est maintenant écrit dans le manifeste principal.

## Avant de vraies pubs

- Le joueur ouvre un compte AdMob (jeu présent dans un magasin) et un compte AdSense, puis demande l'accès aux pubs pour jeux web. L'accord n'est pas garanti. Un nom de domaine propre au jeu aiderait.
- Écrire dans chaque compte le message d'accord européen. Classer les pubs « tout public ».
- Remplacer les identifiants d'essai : `android/app/src/avec/res/values/ads.xml`, et la balise `pubs` de `main`.
- Vérifier avec de vraies pubs que les règles de sécurité de la page suffisent : Google recommande un jeton tiré au hasard à chaque visite, ce qu'un site sans programme ne sait pas faire.
- Web : vérifier la fenêtre d'accord de Google, absente des essais. Tant qu'elle est ouverte, le jeu ne doit pas renoncer à la pub (12 s d'attente aujourd'hui, `src/platform/web-ads.ts`).
- L'application passe de 9,9 à 16,9 Mo en version d'essai, à cause de la bibliothèque de Google. Elle ajoute quatre permissions, sans question au joueur : état du réseau, type de réseau, identifiant publicitaire, tâche visible.
- Politique de confidentialité, et déclaration des pubs dans la fiche du magasin.

## Vu en passant, hors de ce lot

- *(Corrigé le 25/12/2026.)* Jeu rouvert moins d'une minute après sa fermeture : si le pilote automatique déménage pendant l'ouverture, rien ne l'annonce. Au-delà d'une minute, « Te revoilà » le dit.

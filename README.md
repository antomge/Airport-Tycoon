# Pocket Tarmac

« Airport-Tycoon » était le nom de travail. Il reste dans le nom du dépôt, l'adresse en ligne et les clés de sauvegarde (`airport-tycoon:…`) : changer ces clés effacerait les parties des joueurs.

Jeu de gestion d'aéroport en pixel art, jouable d'une main sur téléphone, et sur PC. On part d'un petit
aérodrome de campagne, on améliore chaque service, puis on déménage dans un aéroport plus grand.

**Où en est le projet :** étape 3 sur 4. Le jeu complet se joue du début à la fin dans un navigateur : six
aéroports, l'Envol, l'équipe, les missions, les succès, le pilote automatique, la musique et les effets.
La partie se protège avec un compte Google et se retrouve sur un autre appareil.
Reste à faire : les magasins d'applications et Steam (étape 4). Le détail est dans
[le document de conception](docs/superpowers/specs/2026-12-23-airport-tycoon-design.md).

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) 26 ou plus récent.

| Commande | Effet |
|---|---|
| `npm install` | installe les outils, une seule fois |
| `npm run art` | fabrique les images (une demi-minute, seulement si les dessins ont changé) |
| `npm run dev` | ouvre le jeu en mode développement |
| `npm run build` | vérifie le code et prépare la version à distribuer dans `dist/` |
| `npm run desktop` | essaie la version PC (Electron) |
| `npm run windows` | fabrique le programme Windows dans `sortie/` |
| `npm run windows:check` | joue tout seul à ce programme, dans un dossier de parties à part |
| `npm run android` | fabrique l'application Android d'essai dans `sortie/` |
| `npm run android:key` | crée une fois la clé d'envoi vers Google Play, hors du dépôt |
| `npm run android:store` | fabrique la version à envoyer sur Google Play |
| `npm run store:images` | fabrique la fiche du magasin : textes, captures, bannière, icône |
| `npm test` | vérifie les règles, la sauvegarde, les images et les menus |
| `npm run e2e` | joue tout seul dans un vrai navigateur, après `npm run build` |

## Où changer quoi

| Pour changer… | Fichier |
|---|---|
| les prix, les gains, les objectifs | [src/content/airports.ts](src/content/airports.ts) |
| les Ailes, leurs avantages, le pilote automatique | [src/content/envol.ts](src/content/envol.ts) |
| les missions et les succès | [src/content/goals.ts](src/content/goals.ts) |
| les textes, en français et en anglais | [src/content/i18n.ts](src/content/i18n.ts) |
| le plan des aéroports : files, sièges, avions | [src/scene/plans/](src/scene/plans/) |
| l'apparence d'un élément à chaque stade | [art/stages.ts](art/stages.ts) |
| les décors | [art/maps/](art/maps/) |
| les menus et leur style | [src/ui/](src/ui/) |
| la musique et les effets | [src/audio/](src/audio/) |
| le compte du joueur | [src/cloud/](src/cloud/) |
| la base de données des comptes | [supabase/migrations/](supabase/migrations/) |
| la fiche des magasins, et le pas à pas de Google Play | [store/](store/) |
| la confidentialité et la suppression du compte | [site-pages.ts](site-pages.ts) |
| ce que le navigateur autorise au jeu en ligne | [public/_headers](public/_headers) |

Les parties du code ne se mélangent pas :

- `src/sim` calcule le jeu, sans rien afficher.
- `src/app` fait tourner la partie et l'enregistre, avec une copie de secours.
- `src/scene` dessine l'aéroport avec la carte graphique et ne modifie jamais la partie.
- `src/ui` affiche les menus.
- `src/cloud` échange la partie avec le compte ; le jeu marche pareil sans lui.
- `src/audio` fabrique la musique et les effets en code, sans aucun fichier son.
- `art` fabrique toutes les images à partir de modèles en trois dimensions : aucune image n'est dessinée à la main.

Après un changement de prix, `npm test` vérifie que le rythme reste bon : environ 15 minutes pour quitter
l'aérodrome, une heure et demie au total pour finir l'aéroport régional, une semaine pour ouvrir le grand hub
et deux pour le mégahub.

Pour essayer un aéroport sans l'attendre : `VITE_START=choix npm run build` fabrique une version d'essai où
l'on choisit son départ, dans une partie à part.

## Mettre en ligne

Cloudflare suit la branche `main` : chaque envoi reconstruit le jeu avec `npm run build` et le met à la même adresse,
selon [wrangler.jsonc](wrangler.jsonc). La version de Node.js vient de [.node-version](.node-version).

Un fichier de `supabase/migrations` déjà installé ne se modifie plus : un changement passe par un nouveau fichier, à lancer
une fois dans l'éditeur SQL de Supabase.

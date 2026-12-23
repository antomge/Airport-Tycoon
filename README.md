# Airport-Tycoon (nom provisoire)

Jeu de gestion d'aéroport en pixel art, jouable d'une main sur téléphone, et sur PC. On part d'un petit
aérodrome de campagne, on améliore chaque service, puis on déménage dans un aéroport plus grand.

**Où en est le projet :** étape 1 sur 4. L'aérodrome et l'aéroport régional se jouent du début à la fin dans
un navigateur. Restent à faire : les quatre aéroports suivants et l'Envol (étape 2), les comptes (étape 3),
les magasins d'applications et Steam (étape 4). Le détail est dans
[le document de conception](docs/superpowers/specs/2026-12-23-airport-tycoon-design.md).

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) 26 ou plus récent.

| Commande | Effet |
|---|---|
| `npm install` | installe les outils, une seule fois |
| `npm run art` | fabrique les images (5 secondes, seulement si les dessins ont changé) |
| `npm run dev` | ouvre le jeu en mode développement |
| `npm run build` | vérifie le code et prépare la version à distribuer dans `dist/` |
| `npm run desktop` | essaie la version PC (Electron) |
| `npm test` | vérifie les règles, la sauvegarde, les images et les menus |
| `npm run e2e` | joue tout seul dans un vrai navigateur, après `npm run build` |

## Où changer quoi

| Pour changer… | Fichier |
|---|---|
| les prix, les gains, les objectifs | [src/content/airports.ts](src/content/airports.ts) |
| les textes, en français et en anglais | [src/content/i18n.ts](src/content/i18n.ts) |
| le plan des aéroports : files, sièges, avions | [src/scene/routes.ts](src/scene/routes.ts) |
| l'apparence d'un élément à chaque stade | [art/stages.ts](art/stages.ts) |
| les décors | [art/maps/](art/maps/) |
| les menus et leur style | [src/ui/](src/ui/) |

Les parties du code ne se mélangent pas :

- `src/sim` calcule le jeu, sans rien afficher.
- `src/app` fait tourner la partie et l'enregistre, avec une copie de secours.
- `src/scene` dessine l'aéroport avec la carte graphique et ne modifie jamais la partie.
- `src/ui` affiche les menus.
- `art` fabrique toutes les images à partir de modèles en trois dimensions : aucune image n'est dessinée à la main.

Après un changement de prix, `npm test` vérifie que le rythme reste bon : environ 15 minutes pour quitter
l'aérodrome et une heure et demie au total pour finir l'aéroport régional.

# Étape 4, lot 6 : pour les testeurs

**But :** que les premiers joueurs puissent dire ce qu'ils pensent du jeu, et que les téléphones pas à jour ne se retrouvent pas devant un écran vide. Choisi par le joueur le 25/12/2026, en attendant ses testeurs Android ; Steam vient après.

## Choix

- **L'avis passe par la messagerie du joueur.** Il voit tout ce qui part et l'envoie lui-même : rien à garder dans la base, rien d'envoyé en cachette. L'e-mail est déjà commencé, avec les questions que Google posera sur les testeurs, la version du jeu, le type d'appareil et le navigateur.
- **Un appareil est trop ancien quand il ne sait pas aligner les fiches** (`subgrid` : Chrome 117, Safari 16, Firefox 71) : c'est ce que le jeu demande de plus récent. `public/trop-vieux.js` le vérifie avant le jeu, dans un langage que tous les moteurs lisent, et mène à une page qui dit quoi mettre à jour. Le même chemin sert dans l'application et dans le navigateur.
- **Aucun moteur actif** (Android System WebView et Chrome désactivés) : une phrase d'Android, dans la langue du téléphone.

## Tâches

- [x] « Donner mon avis » dans les réglages, en français et en anglais, avec l'adresse affichée si rien ne s'ouvre. La page de confidentialité le dit.
- [x] Page « Une mise à jour, et c'est parti », avec les deux boutons vers le Play Store.
- [x] Essai sur un Android 8.0 simulé, le plus vieux que le jeu accepte, avec son moteur d'origine (58, de 2017).
- [x] **Bug trouvé et corrigé :** sur Android 8, « Continuer avec Google » fermait le jeu (`getMainExecutor` n'existe que depuis Android 9). La fabrication pour le magasin refuse désormais toute fonction trop récente (`lint { fatal 'NewApi' }`).

## Ce que l'essai sur Android 8 a montré

- Sans moteur actif, puis avec le moteur 58 : la bonne page s'affiche, sans plantage.
- Les boutons demandent bien le Play Store et la messagerie à Android.
- Sauvegarde, message « caisse pleine », accord et fausse pub de Google : ils marchent. La connexion Google est refusée proprement : ce téléphone simulé n'a pas les services de Google.
- **Pas vu :** le jeu lui-même sur Android 8 avec un moteur à jour. Ce moteur ne s'obtient que par le Play Store, absent de cette image. Un testeur avec un Android 8 ou 9 le dira.

Cette image de Google contient un moteur que sa propre configuration ignore. Pour refaire l'essai : la démarrer avec `-writable-system`, et poser dans `/vendor/overlay` une surcouche du paquet `android` dont `config_webview_packages` nomme `com.android.webview`.

**Fusionné le 25 décembre 2026.** Le joueur a essayé « Donner mon avis » : l'e-mail arrive.

## Ajout : les routes

Le joueur a remarqué des routes qui ne se rejoignaient pas. Tour des six cartes :

- les routes d'accès, les rues et les parkings débouchent sur le boulevard, à travers le trottoir, avec un passage piéton (`mouth` et `lanes`, dans `art/ground.ts`) ;
- grand hub : le pont descend sur ses deux rives, une corniche longe la baie, les tours sont calées entre les rues, le parc et le stade occupent chacun un îlot entier, l'hôtel a son allée et les taxis leur contre-allée ;
- les hangars donnent sur la piste ou sur le tarmac, et les maisons sur une rue ;
- `art/roads.test.ts` suit chaque route : elle doit rejoindre le bord de la carte, et rien ne doit être planté dessus.

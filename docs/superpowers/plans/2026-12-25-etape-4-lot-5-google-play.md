# Étape 4, lot 5 : Google Play

**But :** tout ce qu'il faut pour envoyer Pocket Tarmac sur Google Play, prêt avant que le joueur ouvre son compte. Choisi par lui le 25/12/2026, conditions de Google connues.

## Ce que Google demande

Lu le 25/12/2026.

| Condition | Source |
|---|---|
| Compte personnel : majeur, 25 $ une fois | [aide 6112435](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) |
| Vérifier le compte avec un vrai téléphone, Android 10 ou plus | [aide 14316361](https://support.google.com/googleplay/android-developer/answer/14316361?hl=en) |
| Test fermé : 12 testeurs inscrits 14 jours de suite, puis environ 7 jours d'examen | [aide 14151465](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) |
| Nom, pays et e-mail publics ; adresse postale aussi dès que le jeu gagne de l'argent | [aide 13628312](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) |
| Supprimer son compte depuis le jeu, et depuis une page web | [aide 13327111](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) |
| Nom 30 caractères, résumé 80, description 4 000 | [aide 9859152](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en) |
| Icône 512 × 512, bannière 1024 × 500, captures sans transparence | [aide 9866151](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) |

## Choix

- **Public visé : 13 ans et plus.** En dessous, Google interdit l'identifiant publicitaire et impose un écran d'âge ([règles familles](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en)). Les dessins plaisent à tout âge : la fiche ne s'adresse donc jamais aux enfants.
- **Pubs :** le test fermé garde les fausses pubs de Google, pour que les testeurs essaient tout. Les vraies les remplacent avant l'ouverture à tous ; la fabrication le rappelle. **Changé le 25 décembre 2026 : aucune pub dans la version Android, voir le lot 4.**
- **Clé d'envoi :** faite par le joueur sur son PC (`npm run android:key`), rangée hors du dépôt, mot de passe tiré au hasard. Google garde la clé finale et sait remplacer celle-ci si elle se perd.
- **Pages obligatoires** sur l'adresse du jeu, en français et en anglais, écrites dans `site-pages.ts`.
- **Limite d'envoi** par compte dans la base : 60 d'avance, puis un toutes les 5 s, le rythme le plus rapide du jeu.

## Tâches

- [x] Version du magasin : `npm run android:store`, allégée et signée. Essayée avec une clé jetable : 6,8 Mo, les 18 contrôles habituels et les 10 contrôles des pubs réussis (`npm run android:check -- --store`, `npm run android:ads -- --store`).
- [x] « Une mise à jour est prête » ouvre Google Play dans l'application.
- [x] Confidentialité et suppression du compte : pages, liens dans le jeu, tests.
- [x] Limite d'envoi : migration et tests. Posée sur le vrai projet par le joueur, et contrôlée le 25 décembre 2026.
- [x] Fiche en deux langues, longueurs vérifiées ; réponses aux questionnaires dans `store/google-play.md`.
- [x] Images : icône, bannière, captures commentées en deux langues.
- [x] Adresse publique du jeu, faite par le joueur, dans `site-pages.ts`.

## Côté joueur

Le pas à pas est dans [store/google-play.md](../../../store/google-play.md).

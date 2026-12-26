# Mettre Pocket Tarmac sur Google Play

Le pas à pas du joueur. Les noms des écrans de Google peuvent changer un peu. Rien ici n'est à faire dans l'urgence, mais l'ordre compte.

## 1. Avant d'ouvrir le compte

- [x] **Une adresse e-mail publique**, faite pour le jeu : `pocket.tarmac@gmail.com`, écrite dans `site-pages.ts`. À donner aussi à Google comme adresse du développeur. Active la validation en deux étapes, et relève-la : les joueurs y demanderont à effacer leurs données.
- [ ] **Un vrai téléphone Android**, version 10 ou plus et non débridé (« rooté »), pour quelques minutes. Il peut être [emprunté](https://support.google.com/googleplay/android-developer/answer/14316361) : Google accepte le même téléphone pour plusieurs comptes, et il n'est plus demandé ensuite.
- [ ] **Une quinzaine de testeurs** avec un téléphone Android et un compte Google. Il en faut 12 présents 14 jours de suite ; les autres sont une réserve.
- [x] **La limite d'envoi** dans Supabase : ouvrir l'éditeur SQL, coller le contenu de [20261225000000_pace.sql](../supabase/migrations/20261225000000_pace.sql), lancer une seule fois. Réponse attendue : « Success. No rows returned ». Posée et contrôlée le 25 décembre 2026.
- [x] **Supabase, Authentication → Sign In / Providers** : éteindre « Email », qui ne sert pas. Éteint et contrôlé le 25 décembre 2026.
- [x] **La clé d'envoi**, sur le PC du jeu : `npm run android:key`. Créée le 25 décembre 2026, et `npm run android:store` signe bien avec elle.
- [ ] **Sa copie de secours** : copier le dossier `.pocket-tarmac` (dans le dossier personnel de Windows) sur une clé USB, et ne l'envoyer à personne.

## 2. Le compte

Relu dans l'aide de Google le 25 décembre 2026 : [ouvrir un compte](https://support.google.com/googleplay/android-developer/answer/6112435), [ce qui est demandé et montré](https://support.google.com/googleplay/android-developer/answer/13628312). Le compte est au nom du joueur, majeur.

**À avoir sous la main :** une pièce d'identité officielle, et une carte Visa, Mastercard ou American Express. Les deux au même nom légal. Les cartes prépayées sont refusées, et les 25 $ ne sont pas rendus si la pièce ou la carte n'est pas valable.

1. Se connecter à Google avec l'adresse du jeu, puis ouvrir <https://play.google.com/console/signup> et choisir un compte **personnel**.
2. Nom du développeur : celui que les joueurs verront, modifiable plus tard. Nom légal et adresse : exactement ceux de la pièce d'identité ; ils viennent du profil de paiement Google.
3. E-mail public : l'adresse du jeu. E-mail et téléphone de contact : pour Google seulement, jamais montrés ; un code vérifie chacun.
4. Expérience : dire franchement que c'est un premier jeu ; ce texte n'est pas public. Site web : l'adresse publique du jeu, pas montrée non plus. Types d'applications : **None of the above**, rien d'autre.
5. **Statut de commerçant** : **non-trader**, choisi le 25 décembre 2026. Le jeu ne rapporte rien, et sa version Android ne contient aucune pub. À changer **avant** de gagner de l'argent avec : voir la partie 6.
6. Payer 25 $, une seule fois, et envoyer la pièce d'identité.
7. Sur le téléphone Android, installer **Play Console**, s'y connecter avec le compte du jeu, et suivre la vérification : moins d'une minute. Elle peut venir après le paiement, mais avant de mettre le jeu en ligne. Se déconnecter ensuite du téléphone prêté.

À savoir : le nom légal, le pays et l'e-mail public sont montrés sur Google Play. L'adresse postale complète et le téléphone ne le sont pas, tant que le jeu ne gagne pas d'argent.

## 3. Créer le jeu

**Créer une application** : nom de [listing.ts](listing.ts), langue par défaut anglais (États-Unis), pour que les joueurs dont la langue manque voient l'anglais, type **Jeu**, **Gratuit** (un jeu gratuit ne peut plus devenir payant).

### Contenu de l'application

| Question | Réponse |
|---|---|
| Règles de confidentialité | `https://airport-tycoon.petit-tarmac.workers.dev/confidentialite` |
| Accès à l'application | Tout est accessible sans identifiants : le compte est facultatif |
| Annonces | Non, aucune |
| Public cible | 13 à 15 ans, 16 à 17 ans, 18 ans et plus. Rien en dessous |
| Le jeu peut-il attirer des enfants sans les viser ? | Oui, à cause des dessins. Répondre franchement |
| Identifiant publicitaire | Non |
| Application d'actualités, de santé, financière ou publique | Non |

### Classification du contenu

Catégorie **Jeu**. Non à tout : violence, peur, sexualité, langage grossier, drogue, jeux d'argent, échanges entre joueurs, partage de position, achats numériques.

### Sécurité des données

Collecte : **oui**. Chiffrée pendant l'envoi : **oui**. Suppression possible : **oui**, à l'adresse `https://airport-tycoon.petit-tarmac.workers.dev/supprimer-mon-compte`.

| Donnée | Collectée | Partagée | Facultative | Pourquoi |
|---|---|---|---|---|
| Adresse e-mail | oui | non | oui | gestion du compte |
| Nom | oui | non | oui | gestion du compte (Google l'envoie) |
| Photos (la photo de profil) | oui | non | oui | gestion du compte (Google l'envoie avec le nom) |
| Identifiants utilisateur | oui | non | oui | gestion du compte |
| Autres actions (la partie enregistrée) | oui | non | oui | fonctionnement de l'application |

- Elles n'existent que si le joueur crée un compte. Supabase travaille pour nous : ce n'est pas un partage.
- Création de compte : **OAuth** seulement. Effacer des données sans supprimer le compte : **non**.
- « Emails », dans les messages, reste vide : « Donner mon avis » ouvre la messagerie du joueur, le jeu n'envoie rien lui-même.
- À relire avec [l'aide de Google](https://support.google.com/googleplay/android-developer/answer/10787469?hl=fr) au moment de remplir : c'est toi qui signes ces réponses.

### Fiche du jeu

`npm run store:images` met tout dans `sortie/google-play/` : `fiche.txt`, six captures par langue pour téléphone et autant pour chaque taille de tablette (`tablette-7`, `tablette-10`, demandées par Google), la bannière et l'icône. Catégorie : **Simulation**. Ajouter le français (France) comme deuxième langue.

## 4. Envoyer

1. `npm run android:store` donne `sortie/Pocket Tarmac.aab`. Chaque envoi demande un numéro plus grand dans `package.json` (`npm version patch --no-git-tag-version`).
2. **Tests internes** d'abord : le jeu arrive sur quelques téléphones en quelques minutes, sans compter dans les 14 jours.
3. **La connexion Google de cette version** : Google signe le jeu avec ses propres clés, et chacune se déclare dans Google Cloud, page « Clients » : un client Android par clé, nom de package `com.pockettarmac.game`. Sans cela, « Continuer avec Google » échoue. Il y en a trois, et la Play Console n'en montre que deux (« Protected with Play », « Play Store protection », « Manage Play app signing ») :

   | Téléphones | SHA-1 à déclarer |
   |---|---|
   | Android 8 à 16 | `36:38:92:7A:AC:F2:83:17:AA:B0:0E:E6:93:06:32:AD:C5:FB:F3:6A` |
   | Android 17 et plus, clé classique | `79:E9:34:12:5D:93:40:8A:B7:F7:DB:B7:4D:C1:1A:2C:FC:05:30:52` |
   | Android 17 et plus, clé post-quantique | `79:53:0C:4F:E6:30:EE:E8:07:06:47:5B:C4:35:E6:0E:45:0A:6B:9B` |

   La première a été lue dans le jeu signé par Google (test interne, lien « 100 », onglet « Downloads », « Signed, universal APK ») avec `apksigner verify --print-certs`. « Upload key certificate » est notre clé d'envoi : inutile ici.
4. **Test fermé** : inviter les testeurs, leur demander de garder le jeu 14 jours et de dire ce qu'ils en pensent avec « Donner mon avis », dans les réglages du jeu. Google demande aussi où ils peuvent répondre : l'adresse du jeu. Google demandera ce qu'ils ont essayé, et ce qui a changé grâce à eux. Un testeur du test interne doit d'abord le quitter : inscrit aux deux, [il n'a pas accès au test fermé](https://support.google.com/googleplay/android-developer/answer/9845334). Les 12 doivent être inscrits en même temps pendant [les 14 jours qui précèdent la demande](https://support.google.com/googleplay/android-developer/answer/14151465) ; leurs retours et les changements se notent dans [le carnet du test](retours-testeurs.md), Google les demande.

## 5. Avant l'ouverture à tous

- [ ] Sur l'écran d'accord de Google Cloud, passer l'application « En production », avec la page de confidentialité.
- [ ] Supprimer un vrai compte d'essai, puis vérifier dans Supabase qu'il ne reste rien.
- [ ] Vérifier une dernière fois que le nom « Pocket Tarmac » est libre : l'identifiant du jeu devient définitif au premier envoi.
- [ ] Demander l'accès à la production. Compter environ 7 jours de réponse.

## 6. Le jour où le jeu doit rapporter de l'argent

Dans cet ordre. Le travail est gardé : `npm run android:store -- --pubs` fabrique la version avec les pubs choisies par le joueur.

- [ ] **Se renseigner en France** sur la déclaration d'une activité (micro-entreprise), auprès de l'Urssaf ou des impôts. Un site professionnel doit aussi montrer [des mentions légales](https://entreprendre.service-public.gouv.fr/vosdroits/F37351) : nom, adresse, téléphone, hébergeur.
- [ ] **Passer « trader »** : Play Console, « Manage account », « Account details », « About you ». [L'intention de gagner de l'argent suffit](https://support.google.com/googleplay/android-developer/answer/17594752), et une fausse déclaration peut faire suspendre le compte. Le nom, l'adresse complète et le téléphone deviennent publics.
- [ ] Google demande alors un lien vers des conditions pour chaque jeu : `https://airport-tycoon.petit-tarmac.workers.dev/conditions`.
- [ ] Ouvrir AdMob, y ajouter le jeu, écrire le message d'accord européen, et donner à Claude les deux identifiants (application et bloc de pubs avec récompense). Ils ne sont pas secrets.
- [ ] Remettre les pubs dans la confidentialité, les conditions et la fiche du magasin **avant** l'envoi : aujourd'hui, ces trois textes disent qu'il n'y en a pas. L'ancien passage sur les pubs est dans l'historique de `site-pages.ts`.
- [ ] Changer les réponses de la partie 3 : annonces oui, identifiant publicitaire oui, et quatre données de plus, partagées, pour la publicité, l'analyse et la lutte contre la fraude : position approximative (adresse IP), interactions, plantages et diagnostics, identifiants de l'appareil ([la liste de Google](https://developers.google.com/admob/android/next-gen/privacy/play-data-disclosure)).

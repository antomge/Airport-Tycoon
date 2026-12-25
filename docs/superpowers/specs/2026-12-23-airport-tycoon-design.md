# Conception de Pocket Tarmac (nom de projet : Airport-Tycoon)

Date : 23 décembre 2026. Statut : **validé par Antoine le 23 décembre 2026**.

Dans ce document, **[Toi]** signale une décision que tu as prise et **[Moi]** un choix que je propose et que tu peux refuser. Sans mention, c'est la conséquence directe de l'un des deux.

## 1. Intention

Un vrai idle tycoon mobile sur le thème de l'aéroport : on part d'un petit aérodrome et on finit avec un aéroport géant. L'argent rentre même quand on ne joue pas. Le style est en pixels, mais moderne et agréable, pas rétro. Le jeu doit pouvoir sortir sur l'App Store, le Play Store et Steam, et le joueur doit pouvoir récupérer sa progression grâce à un compte. **[Toi]**

### Ce qui est décidé **[Toi]**

- Téléphone tenu en **portrait**.
- Style **A. Maquette** : vue isométrique, toit ouvert. La preview (`preview/`) sert de référence visuelle.
- **Deux niveaux de progression** : on passe d'un aéroport au suivant, puis on peut tout revendre et repartir de l'aérodrome avec un bonus permanent.
- **Idle avec petites actions** : tout tourne seul, mais jouer activement rapporte plus.
- **Gratuit sur mobile**, avec des pubs uniquement choisies par le joueur et de petits achats. **Payant sur Steam**, sans pub.

### Ce qui serait un échec, même si le jeu fonctionne **[Moi]**

- Une pub imposée, ou un jeu pénible pour qui ne paie pas.
- Une progression perdue.
- Un reset vécu comme une punition.
- Un aéroport qui ne change pas à l'écran quand on l'améliore.

### Hors du projet pour la première sortie **[Moi]**

Construction libre, multijoueur, classements, mode paysage sur téléphone.

## 2. Le jeu

### 2.1 Comment on gagne de l'argent

Deux circuits de passagers tournent en permanence :

```
DÉPARTS    Enregistrement ─► Sûreté ─► Porte d'embarquement ─► Avion
                 └─► Tri des bagages ───────────────────────────┘
ARRIVÉES   Avion ─► Tapis à bagages ─► Sortie
```

- Chaque service traite un certain nombre de passagers par minute. **Le plus lent limite tout le circuit** : une file se forme devant lui à l'écran. C'est ce qui rend le choix de l'amélioration intéressant.
- **L'alerte de goulot est un événement, pas un état permanent** (retour du joueur, 23/12/2026). Il y a toujours un service plus lent que les autres : on ne le signale que s'il va deux fois moins vite que tous les autres, et l'alerte s'éteint quand il a presque rattrapé son retard (90 %). Le reste du temps, le menu dit que tout roule. Repère : une dizaine d'alertes en 1 h 30 pour un joueur attentif, moins de 10 % du temps.
- **Chaque bouton d'achat annonce son gain réel en $/s**, même nul (retour du joueur, 23/12/2026). Un service en avance sur les autres affiche « +0 $/s » sur un bouton pâle, et sa fiche dit quoi améliorer d'abord. Un débit s'écrit toujours avec son unité (pass./min), jamais à la place d'un gain.
- Un avion apporte des places, un temps de rotation au sol et une taxe d'atterrissage.
- Les boutiques gagnent selon le nombre de passagers présents dans le terminal, la part qui achète et le panier moyen.

Revenu par seconde = (passagers au départ × billet) + (passagers à l'arrivée × taxe) + (avions × taxe d'atterrissage) + (passagers × achats en boutique), le tout multiplié par les bonus.

La sûreté n'existe pas dans l'aérodrome : un circuit ne contient que les services présents dans l'aéroport actuel.

### 2.2 Les aéroports **[Moi]**

| | Aéroport | Services | Nouvelles boutiques | Nouvel avion | Places de stationnement |
|---|---|---|---|---|---|
| 1 | Aérodrome | Accueil, bagages, porte | Distributeur | Avion de tourisme | 1 |
| 2 | Régional | + Sûreté, tapis à bagages | Kiosque à café, presse | Turbopropulseur | 2 |
| 3 | National | + Parking et bus | Café, souvenirs | Jet moyen-courrier | 4 |
| 4 | International | + Douane | Duty free, restaurant | Gros-porteur | 6 |
| 5 | Grand hub | + Train entre terminaux | Grand restaurant, hôtel | Très gros-porteur | 9 |
| 6 | Mégahub | + Bagages robotisés | Galerie marchande, restaurant panoramique | Avion supersonique | 12 |

Les boutiques et avions des étapes précédentes restent disponibles. Chaque aéroport a sa propre carte, plus grande que l'écran, que l'on fait glisser et que l'on peut zoomer. Ajouter un septième aéroport plus tard doit se faire par les données et les dessins, sans toucher aux règles du jeu.

### 2.3 Améliorer

- Services, boutiques et avions montent en niveau. Un service traite plus de passagers par minute, une boutique vend plus cher et à plus de monde, un avion a plus de places et une taxe plus élevée.
- Coût = coût de base × croissance ^ niveau, avec une croissance entre 1,07 et 1,15 selon l'élément.
- **Paliers aux niveaux 10, 25, 50, 100, puis tous les 100** : le rendement double et **le décor change** (un deuxième comptoir, une boutique plus grande, un avion repeint).
- Achat par 1, par 10 ou au maximum.
- **Équipe** : un responsable par famille (services, boutiques, piste). Il augmente le rendement de sa famille et récupère seul une partie des petites actions quand le joueur ne les fait pas.

### 2.4 Changer d'aéroport

Quand l'objectif de revenus est atteint, le joueur peut **déménager**. L'ancien aéroport est vendu, argent en caisse compris, et cette vente devient le budget de départ du nouveau. Les niveaux repartent à 1, mais les revenus sont plus élevés dès les premières minutes. **L'équipe suit le joueur**, pour que déménager soit toujours un gain. **[Moi]**

### 2.5 L'Envol (le reset) **[Moi pour les détails]**

- Disponible à partir de l'aéroport international.
- Repartent à zéro : l'aéroport, l'argent, les niveaux, l'équipe.
- Sont conservés : les Ailes, les Miles, les succès, les décorations et les achats.
- Le total d'**Ailes** suit la racine carrée de tout l'argent gagné depuis le début du jeu, tous Envols confondus. Enchaîner des petits resets ne rapporte donc rien de plus. **Chaque Aile donne +10 % de revenus, pour toujours.**
- Les Ailes ne se dépensent pas. Leur total débloque aussi des avantages permanents : budget de départ, gains hors ligne plus longs, premiers niveaux offerts.
- Avant de confirmer, l'écran montre le nombre d'Ailes gagnées et le nouveau bonus. Le jeu ne conseille l'Envol que s'il augmente nettement le bonus total (au moins +50 %). Réglé à ×2,5 après mesure : en dessous, revenir à l'international prenait presque aussi longtemps que la première fois.

### 2.6 Quand le joueur est absent

- Le jeu rapporte **100 % du revenu normal pendant 8 heures au maximum**, extensible jusqu'à 24 heures. Les bonus temporaires comptent pour leur durée restante. **[Moi]**
- Au retour, un écran affiche l'argent gagné, les passagers accueillis et les avions traités, avec la possibilité de doubler le gain.
- Reculer l'horloge du téléphone ne rapporte rien et ne fait rien perdre.
- Une notification peut prévenir que le maximum est atteint, seulement si le joueur l'accepte.

### 2.7 Petites actions

| Action | Déclencheur | Récompense |
|---|---|---|
| Avion VIP | Un avion spécial se pose, le toucher avant son départ | Quelques minutes de revenus |
| Rush | Un car de touristes arrive, toucher la file | Revenus ×2 pendant 30 secondes |
| Bagage coincé | Une valise clignote sur le tapis | Un pourboire |

Environ une action toutes les 60 à 120 secondes. **Ne pas les faire ne coûte jamais rien** : ce sont des bonus, pas des pannes.

### 2.8 Missions et Miles

Trois missions sont actives en permanence, plus une série quotidienne qui ne punit pas les jours manqués. Elles donnent des **Miles**, la monnaie rare. Les Miles servent à acheter des boosts et des décorations (couleurs de la compagnie, styles de terminal).

**Succès** **[Toi pour l'idée, ajoutée le 23/12 ; Moi pour les détails]**, dans l'esprit de ceux de Clash of Clans. Les missions sont des petits objectifs du moment ; les succès racontent toute la partie.

- Chaque succès a trois étoiles, de plus en plus dures. Chaque étoile donne des Miles, à récupérer en touchant un bouton. Une barre montre où on en est.
- Ils partagent la fenêtre des missions. Un repère calme signale une récompense à prendre, jamais une alerte.
- Rien ne les remet à zéro : ni un déménagement, ni un Envol. Ce qui est déjà compté dans une partie en cours (passagers, vols, gains) compte tout de suite.
- Aucun n'est limité dans le temps, et aucun ne demande de regarder une pub ou de payer.
- À l'étape 4, ils sont reliés aux succès de l'App Store, du Play Store et de Steam.

| Succès | Ce qu'on compte |
|---|---|
| Bon voyage | Passagers accueillis |
| Ciel chargé | Vols traités |
| Magnat des airs | Argent gagné en tout |
| Toujours plus grand | Aéroports atteints |
| Tapis rouge | VIP accueillis |
| Bagagiste en chef | Valises décoincées |
| Guide touristique | Cars de touristes guidés |
| Rien ne m'arrête | Niveau du meilleur service |
| Lèche-vitrines | Boutiques ouvertes dans un même aéroport |
| Équipe de choc | Niveaux de l'équipe |
| Nouveau départ | Envols |

Les paliers exacts se fixent à l'équilibrage, pour qu'une étoile tombe souvent au début et que les dernières durent des semaines.

### 2.9 Le pilote automatique **[Toi pour l'idée, ajoutée le 23/12 ; Moi pour les détails]**

Pour qui veut laisser tourner le jeu en fond et viser les 100 %. Il se débloque avec les Ailes, donc à partir du premier Envol, et devient plus complet d'un Envol à l'autre.

| Étage | Ce qu'il fait |
|---|---|
| 1. Services et avions | Achète leurs améliorations |
| 2. Boutiques et équipe | Ouvre et améliore les boutiques, fait progresser l'équipe |
| 3. Petites actions et missions | Fait les petites actions, prend les récompenses des missions et des succès |
| 4. Déménagement | Déménage dès que l'objectif est atteint |
| 5. Envol | S'envole quand le jeu le conseille |

- Chaque étage a son interrupteur. Tout est éteint au départ : le joueur choisit ce qu'il délègue, et il garde la main à tout moment.
- Il n'achète que ce qui rapporte ou ce que l'objectif demande. Il ne dépense jamais de Miles.
- Il travaille aussi pendant l'absence, dans la limite des heures payées. Le bilan au retour dit ce qu'il a fait.
- Jouer à la main reste au moins aussi rapide pendant qu'on joue. Le pilote gagne quand on n'est pas là.
- **Pourcentage de jeu terminé** : étoiles des succès, décorations et aéroports. 100 % doit rester possible sans payer ni regarder de pub.

### 2.10 Rythme visé **[Moi]**

| Étape | Moment visé |
|---|---|
| Première amélioration | Moins de 20 secondes |
| Aéroport régional | Environ 15 minutes de jeu |
| Aéroport national | Environ 1 h 30 de jeu cumulé |
| Aéroport international | Jour 1 à 2 |
| Premier Envol conseillé | Jour 2 à 3 |
| Grand hub | Fin de la première semaine, après 1 ou 2 Envols |
| Mégahub | 2 à 4 semaines |

Ces durées valent **sans rien payer et sans regarder de pub**. Un joueur automatique simule 30 jours de partie et vérifie le tableau à chaque changement d'équilibrage, avec une tolérance de 30 %.

### 2.11 Gagner de l'argent avec le jeu

**Mobile**

- Pubs choisies, dans l'application et sur le jeu en ligne : doubler les gains hors ligne, revenus ×2 pendant 2 heures (cumulable jusqu'à 8 heures, 4 par jour). L'avion VIP contre une pub a été abandonné : il ne faisait gagner aucun jour. [Plan](../plans/2026-12-24-etape-4-lot-4-pubs.md).
- Achats : packs de Miles et un pack « Soutien » unique, qui donne les récompenses de pub sans regarder de pub.
- Jamais de pub imposée, de bannière ni de coffre aléatoire payant.

**Steam** : prix unique, sans pub ni achat. Les récompenses liées aux pubs deviennent gratuites, avec un délai entre deux utilisations.

Les prix seront décidés avec toi avant la sortie.

## 3. Écrans et style

- **Écran principal**, comme dans la preview : argent et Ailes en haut, progression vers l'aéroport suivant, carte au centre, améliorations en bas, cinq onglets (Services, Boutiques, Avions, Équipe, Envol).
- **Autres écrans** : retour après absence, déménagement, Envol, missions, boutique, réglages, compte.
- **Tablette et PC** : l'aéroport au centre et les menus sur les côtés.
- **Pixels nets** : un pixel dessiné occupe toujours un nombre entier de pixels de l'écran. Les textes utilisent une police moderne et lisible, jamais une police pixel. Seuls les petits « +12 $ » de la scène sont en pixels.
- **Ambiance** : jour, coucher de soleil et nuit s'enchaînent en 12 minutes environ. **[Moi]**
- **Prise en main** : cinq étapes au maximum, en jouant, sans long texte.
- **Confort** : boutons d'au moins 44 points, option pour réduire les animations, aucune information donnée par la couleur seule.
- **Son** : musique douce et effets discrets, réglables séparément. Uniquement des créations originales ou des sons libres de droits dont on garde la source.
- **Langues à la sortie** : français et anglais.

## 4. Technique

### 4.1 Les approches comparées

| | Avantages | Inconvénients |
|---|---|---|
| **TypeScript + WebGL**, empaqueté avec Capacitor (mobile) et Electron (Steam) | Le style validé est déjà fait avec cette technique. Un seul code partout. Test immédiat dans un navigateur, y compris sur ton téléphone. Les mêmes règles servent au jeu, aux tests et au serveur. | Il faut soigner les performances sur les petits téléphones. L'intégration Steam est moins directe. |
| **Godot 4** | Vrai moteur de jeu, très bon en 2D, export direct vers PC et mobile. | Rendu à refaire. Pubs et achats reposent sur des extensions de la communauté. Tests plus lents. |
| **Unity** | Le plus courant pour les jeux mobiles, pubs et achats très bien pris en charge. | Lourd, soumis à licence, et surdimensionné pour ce jeu. |

**Retenu : TypeScript + WebGL. [Moi, tu m'as confié la technique]** Les modules de pub et d'achat existent pour la version actuelle de Capacitor (9) et sont maintenus. Le module Steam le plus connu n'a pas été mis à jour depuis 2024 ; on partira de `steamworks-ffi-node`, plus récent, à tester tôt.

### 4.2 Organisation

| Partie | Rôle | Règle |
|---|---|---|
| `sim` | Règles et calculs : revenus, achats, absence, déménagement, Envol | Aucun affichage, aucun accès à l'heure ou au hasard sans qu'on les lui fournisse. Même entrée, même résultat. |
| `content` | Données : aéroports, prix, missions, textes | Vérifiées automatiquement. On équilibre le jeu ici, sans toucher au code. |
| `art` | Le moteur de la preview, qui fabrique les images à l'avance | Tourne à la construction du jeu, pas sur le téléphone. |
| `scene` | Affichage de l'aéroport | Lit l'état du jeu et ne le modifie jamais. |
| `ui` | Menus et écrans | Envoie des actions à `sim`. |
| `save` | Sauvegarde locale et en ligne | Voir 4.4. |
| `platform` | Pubs, achats, connexion, notifications, vibrations | Une version par plateforme (web, mobile, Steam), derrière la même interface. |

L'argent tient dans les nombres standards de JavaScript. L'équilibrage reste sous 1e300 et l'affichage passe en K, M, Md, puis en lettres.

### 4.3 Affichage

La carte graphique compose la scène à partir d'images qui contiennent, pour chaque pixel, sa teinte et sa profondeur. C'est ce qui permet les ombres, les objets qui passent derrière les murs et le passage progressif du jour à la nuit. Les personnages visibles illustrent les chiffres : leur nombre est limité, et le calcul des revenus ne dépend jamais d'eux.

Objectifs : 60 images par seconde sur un téléphone de milieu de gamme de 2021, mode économie à 30, jeu utilisable en moins de 3 secondes, moins de 80 Mo à télécharger.

### 4.4 Sauvegarde et compte

- **Le jeu se joue sans compte et sans connexion.** Sauvegarde locale toutes les 10 secondes et à chaque mise en pause, avec une copie de secours si le fichier est abîmé.
- Chaque sauvegarde porte un numéro de version. Une ancienne sauvegarde s'ouvre toujours dans une version plus récente.
- **« Protéger ma progression »** relie la partie à Apple, Google ou une adresse e-mail (code à usage unique, pas de mot de passe).
- Sur un nouvel appareil, on se connecte et on retrouve sa partie. Si les deux parties diffèrent, le jeu **montre les deux** (date, aéroport, Ailes) et laisse choisir. Il n'écrase jamais rien en silence, et la partie écartée est gardée 30 jours.
- Le compte se supprime depuis le jeu.
- Sur PC, la page de Google s'ouvre dans le navigateur du joueur, une fois par ordinateur : [Google l'exige des programmes](https://developers.google.com/identity/protocols/oauth2/native-app). Sur téléphone, la connexion se fera dans l'application.
- Sur Steam, connexion par e-mail ou Google. La progression est partagée avec le mobile, solde de Miles compris. Le pack « Soutien » et le jeu Steam restent, eux, liés à la boutique où ils ont été payés.
- Service prévu : **Supabase**. L'offre gratuite suffit pour développer, mais met le projet en pause après une semaine sans activité. Il faudra l'offre à 25 $ par mois pour la sortie.
- **Vérifié le 24/12/2026 dans la documentation de Supabase** : l'envoi d'e-mails inclus ne va qu'aux membres de l'équipe, deux par heure, et un nouveau projet gratuit ne peut pas y mettre un code à la place du lien. Le code par e-mail demande donc un service d'envoi et un nom de domaine à nous, c'est-à-dire le nom définitif du jeu. La connexion Apple demande le compte développeur Apple (étape 4).
- Les pages d'essai de claude.ai bloquent tout serveur extérieur : les comptes s'essaient sur le PC, puis au téléphone à une adresse d'essai gratuite chez Cloudflare (`….workers.dev`). Elle ne touche ni ton domaine ni ton cloud privé, et se met à jour à chaque envoi sur GitHub.
- Le serveur refuse une sauvegarde impossible (progression trop rapide pour le temps écoulé). Sans classement, un contrôle plus lourd est inutile.

#### Comment ça marche, décidé le 24/12/2026

**Ordre des connexions [Toi : Google en premier]** : Google d'abord. Puis un code par e-mail, quand le nom définitif du jeu et son domaine seront choisis. **[Moi]** Ton domaine personnel sert à ton cloud privé : il n'a pas à s'afficher chez les joueurs. Apple à l'étape 4, avec le compte développeur.

**Ce que voit le joueur [Moi]**

- Réglages, « Protéger ma progression » : une fenêtre, un bouton « Continuer avec Google ». Le jeu ne le demande jamais de lui-même avant le premier déménagement, puis une seule fois.
- Connecté : « Partie protégée, il y a 2 min », l'adresse à moitié cachée, « Se déconnecter » et « Supprimer mon compte ».
- Sans réseau : rien ne bloque et rien n'alerte. La partie part au serveur dès que le réseau revient.

**Quelle partie gagne [Moi]**

| Situation | Ce que fait le jeu |
|---|---|
| Le compte n'a pas encore de partie | Envoie celle de l'appareil |
| L'appareil n'a qu'une partie neuve, sans aucun achat | Prend celle du compte |
| L'appareil n'a pas été joué depuis son dernier envoi, et le compte a avancé ailleurs | Prend celle du compte, et le dit |
| Le compte n'a pas bougé | Envoie celle de l'appareil |
| Les deux ont été joués chacun de leur côté | **Montre les deux et laisse choisir** : appareil, date, aéroport, argent gagné, Ailes, temps de jeu |
| Joué ici, et l'autre appareil est seulement resté ouvert | Envoie celle d'ici. Au-delà de dix minutes d'avance de l'autre, il demande |
| Partie recommencée à zéro ici, connecté | Remplace celle du compte, qui est mise de côté |
| Partie recommencée à zéro pendant une déconnexion | **Demande** à la connexion suivante |
| Sauvegarde de l'appareil abîmée : partie vierge ou plus ancienne, sans que le joueur l'ait voulu | Prend celle du compte |
| La partie de l'appareil vient d'un autre compte, où elle est toute à l'abri | Prend celle du nouveau compte. S'il n'en a pas : **demande**, garder celle-ci ou en commencer une |
| La partie de l'appareil vient d'un autre compte, et il lui manque des gestes | **Demande** |

« Joué » veut dire **un geste du joueur** : achat, embauche, récompense, déménagement, Envol, pilote réglé. L'argent gagné tout seul et les achats du pilote ne comptent pas. Sinon, ouvrir un second appareil suffirait à créer deux parties différentes, et le jeu demanderait de choisir à chaque fois.

Pour le savoir sans deviner, chaque partie porte sa date de création, le nombre de gestes du joueur et l'heure du dernier. L'appareil retient ceux de la partie échangée en dernier, et de quel compte elle vient.

La partie écartée est gardée 30 jours (les dix dernières), et se reprend depuis les réglages. Celle d'un autre compte reste sur l'appareil, à son nom : ni montrée au joueur suivant, ni envoyée chez lui.

**Se déconnecter** efface la connexion même sans réseau, et même si la page se ferme pendant ce temps. Si des progrès n'ont pas pu partir, le jeu le dit.

**Côté serveur [Moi]**

- Une partie par compte, avec un numéro qui augmente à chaque écriture. Une écriture qui part d'un numéro dépassé est refusée : c'est ce qui rend impossible d'écraser une partie sans le savoir.
- Un joueur ne lit et n'écrit que sa partie. La règle est posée dans la base elle-même, pas seulement dans le jeu.
- Le serveur refuse une partie illisible, trop lourde (plus de 64 Ko) ou datée du futur (plus de 24 h d'avance : c'est l'astuce classique de l'horloge avancée). C'est tout : sans classement, un joueur qui triche ne vole personne, et un contrôle trop malin finirait par refuser une partie honnête.
- Supprimer le compte efface la partie, les parties écartées et l'adresse, tout de suite. La partie de l'appareil reste.
- Hébergé en Europe.
- Google transmet aussi le nom et la photo : Supabase les range avec le compte, le jeu ne les lit pas, et ils partent avec lui. À écrire dans la politique de confidentialité (étape 4).

### 4.5 Vie privée

Aucun suivi publicitaire sans accord. Les demandes de consentement européennes et celle d'Apple s'affichent avant la première pub, pas au premier lancement. On ne collecte que le nécessaire : identifiant de compte, e-mail si le joueur le donne, sauvegarde.

### 4.6 Vérifications

- Tests automatiques de toutes les règles de `sim`, dont : « 8 heures d'absence donnent le même résultat que 8 heures de jeu sans rien toucher », petites actions mises à part (elles n'existent que jeu ouvert).
- Joueur automatique pour le rythme (2.10).
- Ouverture de sauvegardes de chaque ancienne version.
- Comparaison d'images des scènes, de jour et de nuit.
- Parcours complet dans un navigateur, au format téléphone et PC.
- Essais sur de vrais téléphones, par toi, à la fin de chaque étape.

## 5. Contraintes des boutiques

| Contrainte | Conséquence |
|---|---|
| Google demande aux comptes personnels créés après le 13 novembre 2023 un test fermé avec [au moins 12 testeurs pendant 14 jours d'affilée](https://support.google.com/googleplay/android-developer/answer/14151465) | Il faut réunir 12 personnes environ un mois avant la sortie Android |
| Si l'on propose la connexion Google, Apple exige [une option équivalente respectueuse de la vie privée](https://developer.apple.com/app-store/review/guidelines/) (règle 4.8) | Connexion Apple présente dès le départ |
| Apple exige la suppression du compte dans l'app et refuse une connexion obligatoire inutile (règle 5.1.1) | Jeu jouable sans compte, suppression dans les réglages |
| Apple refuse les simples sites emballés en application (règle 4.2) | Jeu hors ligne, fichiers inclus, vibrations et notifications natives |
| Les versions iPhone se construisent sur macOS avec [Xcode 26](https://capawesome.io/blog/xcode-26-requirement-for-capacitor-apps/) | Construction sur un Mac loué en ligne (GitHub Actions), pas besoin d'en acheter un |

Frais à prévoir, à revérifier au moment de payer : Apple 99 $ par an, Google 25 $ une fois, Steam 100 $ par jeu, Supabase 25 $ par mois à partir de la sortie.

## 6. Étapes

Le projet est trop gros pour un seul plan. Chaque étape a son propre plan, se termine par une version jouable et attend ta validation.

1. **Le cœur du jeu.** Aérodrome et aéroport régional complets : circuits de passagers et de bagages, améliorations, boutiques, déménagement, gains hors ligne, sauvegarde locale, prise en main, français et anglais. Jouable dans un navigateur, sur PC et sur téléphone. Les onglets Équipe et Envol sont visibles mais verrouillés.
2. **Le jeu complet.** Les six aéroports, l'Envol, l'équipe, les petites actions, les missions, les succès, le pilote automatique, le son.
3. **Les comptes.** Connexion, sauvegarde en ligne, récupération sur un autre appareil, suppression.
4. **Les boutiques.** Versions Android, iPhone et Steam, pubs et achats, fiches des stores, tests fermés.

Un essai technique très court sur un vrai téléphone et dans Electron a lieu pendant l'étape 1, pour découvrir tôt un éventuel problème de performances ou de Steam.

## 7. Ce qui dépend de toi

| Quoi | Quand |
|---|---|
| Installer l'outil GitHub et te connecter | Dès que possible |
| Tester chaque étape sur ton téléphone | Fin de chaque étape |
| Créer le compte Supabase | Avant l'étape 3 |
| Choisir le nom définitif | Fait : Pocket Tarmac |
| Faire vérifier le nom auprès de l'INPI ou d'un professionnel | Avant de créer la fiche des boutiques |
| Créer les comptes Apple, Google et Steam, et payer les frais | Début de l'étape 4 |
| Trouver au moins 12 testeurs Android | Début de l'étape 4 |

**Le nom : Pocket Tarmac [Toi, le 24/12/2026].** « Airport Tycoon » était déjà trop utilisé, dont « Idle Airport Tycoon » sur l'App Store et « Pixel Airport Tycoon » sur Steam.

Vérifié le 24/12/2026 : aucun jeu ni aucune application de ce nom sur l'App Store (France, États-Unis), Google Play et Steam, et aucune marque « Pocket Tarmac » dans [TMview](https://www.tmdn.org/tmview/). Mais « TARMAC » seul est déposé par plusieurs sociétés dans les catégories des logiciels et des loisirs (9, 28 et 41) : en France, une société de simulation de vol (dépôt 4918745, 2022) et « MINITARMAC » (dépôt 5309743, octobre 2026) ; en Europe et au Benelux, une marque de vélos et une radio-télévision. Le contenu exact de ces dépôts n'a pas été lu. À faire vérifier par un professionnel ou l'INPI avant de payer une sortie sous ce nom ; d'ici là, l'identifiant définitif de l'application n'est pas créé.

## 8. Laissé à la réalisation

Valeurs exactes des prix et des croissances (dans les limites de 2.3 et 2.10), liste des missions, plan de chaque carte, composition musicale, bibliothèque d'interface, découpage fin des fichiers.

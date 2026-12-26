# Carnet du test fermé

À la fin des 14 jours, Google demande [ce que le test a appris et ce qui a changé](https://support.google.com/googleplay/android-developer/answer/14151465). Tout est noté ici au fur et à mesure, pour n'avoir qu'à recopier.

**Règles :** uniquement de vrais retours et de vrais changements. Jamais de nom ni d'adresse : « un testeur » suffit.

## Le test

| | |
|---|---|
| Test fermé ouvert | 25 décembre 2026, version 0.1.0 (100) |
| Mises à jour envoyées | 0.1.1 (101) dans la nuit du 25 au 26 décembre 2026 ; 0.1.2 (102) le 26 décembre 2026 |
| Inscrits | 5 le premier jour (développeur peut-être compris) |
| 12 inscrits en même temps depuis le | *à noter le jour où ça arrive : les 14 jours partent de là* |
| Façon de donner son avis | bouton « Donner mon avis » du jeu, e-mail pocket.tarmac@gmail.com, messages directs au développeur |

## Les retours

| Date | Ce qui a été remarqué | Ce qu'on a trouvé | Ce qui a changé | Version |
|---|---|---|---|---|
| 25/12/2026 | Le jeu conseille Accueil et Porte, mais c'est le bouton Bagages qui est allumé. | Vrai défaut. Deux services à égalité affichaient « +0 $/s » en pâle, alors que les améliorer ensemble était le meilleur achat. En suivant les couleurs, on gagnait 60 $/s au bout de 10 minutes, contre 158 en suivant le conseil. | Les services conseillés sont allumés et annoncent leur gain commun (« +0,8 $/s à 2 »). Les autres pâlissent, avec leur vrai gain. | 0.1.1 |
| 25/12/2026 | Pourquoi les Bagages coûtent plus cher que l'Accueil à un niveau plus bas ? | Voulu : les Bagages servent aux départs et aux arrivées, donc leur prix monte plus vite. Prix vérifiés, ils sont exacts. | Rien pour l'instant. À revoir si d'autres testeurs posent la question. | – |
| 26/12/2026 | Le pilote automatique est allumé, la caisse est pleine, et il n'achète rien pendant 5 minutes. | Il n'est pas bloqué : il économise pour un gros lot (les jets du niveau 36 au 50, 2,56 aa pour une caisse de 1,82 aa), mais rien ne le dit à l'écran. Le joueur achète ses boutiques et son équipe avec la même caisse : chaque achat à la main repousse le lot. Les jets sont passés à 50 un quart d'heure plus tard, puis l'attente a repris avec 6,97 aa en caisse, pour monter Bagages et Porte à 100 ensemble (15,5 aa). Confirmé par une dernière capture : l'achat est arrivé tout seul en moins de 7 minutes. Sur 8 heures simulées, ses attentes dépassent souvent une heure. Payer ces lots par morceaux rapporte plus dans les huit situations essayées. Vérifié aussi : dans 19 871 parties où il pouvait payer, il a toujours acheté. | Quand il économise plus de 10 secondes, le bandeau dit pour quoi, combien de temps encore, et montre une barre qui monte (idée du testeur). Sa façon d'acheter ne change pas. | 0.1.2 |
| 26/12/2026 | *Remarqué par le développeur en jouant :* la Cheffe des services « décoince les valises à ta place », mais on ne la voit jamais le faire. | Elle agit seulement quand le joueur laisse passer la valise, pour 30 % du bonus, et sans le dire. Le texte en promettait trop. | La fiche dit « Valise ratée : 30 % récupérés », et un message avec son portrait annonce ce qu'elle vient de récupérer. Pareil pour les deux autres responsables. | 0.1.3 |
| 26/12/2026 | *Remarqué par le développeur en jouant :* « Max » n'achète pas toujours le maximum. | Vrai pour les services : « Max » s'arrêtait au niveau utile, quand une autre étape limite le circuit. Il ne le disait pas. | « Max » dépense tout ce que la caisse peut payer, partout. Le bouton montre avant le vrai gain et le nombre de niveaux. | 0.1.3 |

## Ce que montrent les parties en ligne

Chiffres anonymes, relevés avec la requête sans e-mail.

| Date | Parties en ligne | Où en sont les joueurs | Remarque |
|---|---|---|---|
| 25/12/2026 | 3 | Aérodrome (12 min de jeu), Régional (54 min), National (1 h 06) | Rythme prévu respecté, personne de bloqué |

## Les réponses à Google

Brouillon à relire et à compléter à la fin du test. Ce qui est entre crochets reste à remplir.

**Recruter les testeurs, c'était facile ?**
> [facile / difficile, à choisir à la fin]

**Les testeurs ont-ils utilisé tout le jeu, comme de vrais joueurs ?**
> Testers played on their own Android phones, at their own pace, for [N] days. They upgraded services, shops and planes, moved to bigger airports and came back to collect what the airport earned while they were away. [Say how many reached the take-off and the autopilot.]

**Résumé des retours, et comment ils ont été recueillis**
> We collected feedback through the in-game feedback button, by email and by direct message. The main finding: when two services were tied, the button colours pointed to a weaker upgrade than the written advice did. [Add the other findings.]

**À qui s'adresse le jeu, et ce qu'il apporte**
> Players aged 13 and over who enjoy idle and management games. Pocket Tarmac is a calm pixel-art airport to grow in short sessions. It keeps earning while you are away, and it has no ads and nothing to buy.

**Ce qui a changé grâce au test**
> Buttons now match the advice: the services to upgrade light up together and show what they earn as a group. [Add the other changes.]

**Pourquoi le jeu est prêt**
> [À écrire à la fin : nombre de testeurs, jours sans plantage, retours traités.]

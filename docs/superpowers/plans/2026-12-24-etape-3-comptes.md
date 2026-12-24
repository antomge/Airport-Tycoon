# Étape 3 : les comptes

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** protéger sa partie avec un compte Google, et la retrouver sur un autre appareil sans jamais rien perdre.

**Architecture:** le jeu continue de tourner sur la sauvegarde locale. Un module à part, `src/cloud`, compare et échange des parties entières avec Supabase ; il parle au jeu par deux portes seulement, lire la partie et la remplacer. Toute la décision « quelle partie gagne » est une fonction pure. Le serveur est une table et quatre fonctions SQL.

**Tech Stack:** `@supabase/supabase-js` (chargé seulement quand on ouvre le compte ou qu'on est connecté), `@electric-sql/pglite` en développement (un vrai Postgres pour tester le SQL sans Docker), CLI Supabase par `npx`.

**Spec:** `docs/superpowers/specs/2026-12-23-airport-tycoon-design.md` (4.4, 4.5, 5)

## Global Constraints

- **Le jeu se joue sans compte et sans connexion.** Un serveur lent, absent ou en panne ne retarde jamais l'ouverture du jeu et n'affiche aucune fenêtre.
- **Rien n'est écrasé en silence.** La partie écartée est gardée 30 jours.
- Une connexion par code à usage unique (PKCE). Aucune clé secrète dans le jeu ni dans le dépôt : seulement l'adresse du projet et la clé « publishable », faites pour être publiques.
- Demandé à Google : l'adresse e-mail et rien de plus que ce que Supabase exige. L'adresse s'affiche à moitié cachée et n'est jamais écrite dans une sauvegarde ni un journal.
- Les réglages (langue, volumes, animations) restent propres à chaque appareil : seule la partie voyage.
- Le module de compte ne pèse rien au premier chargement.
- Textes dans `src/content/i18n.ts`, français et anglais, tutoiement. Couleurs des boutons : mêmes règles qu'au lot 3.
- `V1` à `V4` dans `src/app/fake.ts` ne changent jamais. Une partie en ligne d'une ancienne version s'ouvre ; une partie d'une version plus récente ne s'ouvre pas et n'est pas écrasée.

Changé en route : la partie est rangée en **texte exact**, pas en `jsonb`, car sa somme de contrôle dépend de l'ordre des champs. Les interfaces à jour sont dans `src/cloud/types.ts` et `src/cloud/sync.ts`.

## Review Focus

- **Un second appareil rouvert après une semaine, pilote allumé** : il a gagné de l'argent et acheté tout seul, mais personne n'y a joué. Il prend la partie du compte sans poser de question (tâche 2).
- **Deux appareils ouverts en même temps** : celui qui écrit en second découvre que la partie a avancé, et ne l'écrase pas (tâches 1 et 2).
- **Réseau coupé au milieu d'une écriture** : l'écriture a réussi mais la réponse s'est perdue ; la suivante ne doit pas crier au conflit contre soi-même (tâche 2).
- **Retour de Google après un refus, une fermeture ou un code périmé** : le jeu s'ouvre normalement, avec une phrase claire (tâche 3).
- **Horloge du téléphone fausse** : une phrase qui dit quoi corriger, jamais une partie perdue (tâches 1 et 4).
- **Compte supprimé depuis un autre appareil** : l'appareil restant se déconnecte et garde sa partie (tâches 2 et 4).

---

### Task 1: La base

**Files:** `supabase/migrations/20261224000000_saves.sql`, `src/cloud/{pg,fake}.ts`, `src/cloud/{sql,contract}.test.ts`

**Interfaces (Produces):** fonctions appelées par le jeu, toutes réservées à un joueur connecté :

```sql
read_save()  → { rev bigint, save jsonb, device text, saved_at timestamptz } ou rien
write_save(save jsonb, base bigint, device text, stamp uuid)
             → { ok: true, rev } | { ok: false, why: 'behind', rev } | { ok: false, why: 'future' | 'invalid' }
replace_save(save jsonb, base bigint, device text, stamp uuid)  → comme write_save, et range l'ancienne parmi les écartées
shelved()    → { id, save, device, shelved_at }[]      -- 30 jours
delete_account() → rien ; efface le compte et tout ce qui en dépend
```

`stamp` : identifiant tiré par l'appareil pour chaque écriture. La même écriture envoyée deux fois répond pareil et ne compte qu'une fois.

- [x] Tests avec pglite : un joueur ne lit ni n'écrit la partie d'un autre, même en tapant dans la table ; sans connexion, tout est refusé ; `base` dépassé → `behind` et rien ne change ; même `stamp` deux fois → même `rev` ; 65 Ko → `invalid` ; `lastSeen` à +25 h → `future` ; `replace_save` range l'ancienne ; une écartée de 31 jours n'est plus rendue et disparaît ; `delete_account` ne laisse aucune ligne.
- [x] Écrire la migration, faire passer les tests.

### Task 2: Qui gagne, et l'échange

**Files:** `src/cloud/{types,decide,sync}.ts`, leurs tests et `chaos.test.ts` ; `src/app/store.ts` (deux portes).

**Interfaces (Produces):**

```ts
type Verdict = 'send' | 'take' | 'choose' | 'same';
decide(o: { local: GameState; dirty: boolean; knownRev: number | null; remote: { rev: number; save: SaveFile } | null }): Verdict
interface Server { signIn(): Promise<void>; signOut(): Promise<void>; session(): Promise<{ email: string } | null>; read(): Promise<Remote | null>; write(f: SaveFile, base: number, stamp: string): Promise<Written>; replace(f: SaveFile, base: number, stamp: string): Promise<Written>; shelved(): Promise<Shelved[]>; remove(): Promise<void> }
createCloud(p: Platform, store: Store, server: () => Promise<Server>): Cloud   // état observable : 'out' | 'busy' | 'safe' | 'waiting' | 'choose' | 'clock' | 'newer'
Store.peek(): SaveFile;  Store.adopt(f: SaveFile): Promise<void>
```

- [x] `dirty` : vrai après un geste du joueur, faux après du temps qui passe, une absence créditée ou un achat du pilote. Gardé avec la partie, il survit à un rechargement.
- [x] `decide` : une ligne de test par ligne du tableau de la conception, plus la partie d'une version plus récente.
- [x] Échange, avec un faux serveur en mémoire et une horloge de test : envoi à la connexion, à la mise en pause, après un déménagement ou un Envol, et toutes les 5 minutes de jeu ; lecture à l'ouverture et au retour ; reprises de plus en plus espacées sans réseau ; les cinq cas de « Review Focus ».
- [x] `adopt` : l'ancienne partie de l'appareil est d'abord mise de côté, l'absence est créditée depuis la date de la partie reprise, une seule fois.
- [x] Deux « appareils » jouent au hasard pendant mille échanges, avec coupures : jamais une partie perdue sans être écartée ou choisie.

### Task 3: Supabase et le retour de Google

**Files:** `src/cloud/supabase.ts`, `src/main.ts`, `src/platform/web.ts`

- [x] Client chargé à la demande, PKCE, session dans une clé à part. Vérifier avec `vite build` que le fichier principal ne grossit pas de plus de 3 Ko compressés.
- [x] Au retour : code échangé, adresse de la page nettoyée, fenêtre du compte rouverte sur le résultat.
- [x] `VITE_ACCOUNTS=off` à la construction : le bouton n'existe pas, les pages d'essai de claude.ai restent comme avant. Absent aussi des départs au choix et de la version PC, où Google refuse de s'ouvrir dans la fenêtre du jeu (à traiter à l'étape 4).
- Mesuré : la bibliothèque de connexion (24 Ko compressés) ne se charge que pour un joueur qui se connecte. Le fichier principal prend 8 Ko, écrans et textes compris.

### Task 4: Les écrans

**Files:** `src/ui/Account.tsx`, `src/ui/screens.tsx`, `src/content/i18n.ts`, `src/ui/account.test.tsx`

- [x] Compte dans les réglages : déconnecté, connecté, en attente de réseau, horloge fausse, version trop ancienne.
- [x] « Deux parties » : les deux côte à côte, chacune avec son bouton ; aucune n'est présélectionnée, et la fenêtre ne se ferme pas sans choisir ou remettre à plus tard.
- [x] Parties écartées : liste, reprendre.
- [x] Supprimer le compte : deux étapes, comme « Recommencer à zéro ».
- [x] Une seule invitation, après le premier déménagement.

### Task 5: Assemblage (coordinateur)

- [x] Migration posée sur le vrai projet par le joueur, première vraie connexion Google réussie sur son PC (24/12/2026).
- [ ] Adresse d'essai en https chez Cloudflare (Workers, fichiers statiques, reliée au dépôt), jouable au téléphone, avec le vrai bouton Google. Rien à changer sur le domaine personnel. Le dépôt est prêt (`wrangler.jsonc`, `.node-version`, `public/_headers`) et essayé avec le serveur local de Cloudflare ; il reste à le relier, sur `main`, une fois l'étape fusionnée.
- Connu : une page restée ouverte pendant une mise en ligne ne trouve plus les images pas encore chargées, jusqu'au prochain rechargement. À traiter si le jeu sort un jour sur le web ; les versions des boutiques embarquent leurs images.
- [x] Tests navigateur avec un faux serveur ; copie neuve ; relecture par un agent neuf, avec la sécurité de la base au centre.
  - Base : aucun accès trouvé d'un joueur à la partie d'un autre.
  - Échange : seize défauts sur les appareils partagés, les parties recommencées et les sauvegardes abîmées. Corrigés, chacun avec son test (`shared.test.ts`), et l'épreuve au hasard se joue maintenant à deux joueurs.

### Avant l'ouverture au public (étape 4)

- Limiter la fréquence des écritures d'un compte, par une nouvelle migration. Sans risque d'ici là : seuls les testeurs inscrits chez Google peuvent se connecter.
- Supabase : fournisseur « Email » éteint tant qu'il ne sert pas ; adresses de retour exactes, jamais `*.workers.dev`.
- Après une première vraie suppression de compte, vérifier que la ligne a disparu de `auth.users`, et que le journal `auth.audit_log_entries` ne garde pas l'adresse ; sinon l'éteindre (**Authentication → Audit Logs**).

### Plus tard dans l'étape 3

Le code par e-mail : service d'envoi, domaine au nom définitif du jeu, écran de saisie du code. À planifier quand Google marche pour de vrai et que le nom est choisi.

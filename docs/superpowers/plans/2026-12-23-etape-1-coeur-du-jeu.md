# Étape 1, le cœur du jeu : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un idle tycoon jouable dans un navigateur, sur PC et téléphone, avec l'aérodrome et l'aéroport régional complets.

**Architecture:** `src/sim` calcule tout sans affichage, `src/content` contient les données, `src/app` fait tourner le jeu et sauvegarde, `src/ui` affiche les menus, `src/scene` affiche l'aéroport avec WebGL2 à partir d'images fabriquées à l'avance par `art/`. Les parties ne se parlent que par les types de la tâche 1.

**Tech Stack:** TypeScript 7, Vite 8, Preact 11, Vitest 5, WebGL2, Node 26 (exécute les `.ts` directement), Playwright avec le navigateur déjà installé.

**Spec:** `docs/superpowers/specs/2026-12-23-airport-tycoon-design.md`

## Global Constraints

- Téléphone en portrait ; tablette et PC : l'aéroport au centre, les menus sur les côtés.
- Référence visuelle : `preview/` (vue A, Maquette). Textes en police Lexend embarquée, jamais une police pixel.
- Un pixel dessiné occupe toujours un nombre entier de pixels de l'écran.
- Boutons d'au moins 44 px, aucune information donnée par la couleur seule, option « réduire les animations ».
- Français et anglais ; aucun texte visible écrit en dur hors de `src/content/i18n.ts`. En français, le jeu tutoie.
- `src/sim` n'importe rien hors de `src/sim` et `src/content`, et n'appelle ni `Date`, ni `Math.random`, ni le DOM.
- `src/scene` ne modifie jamais l'état du jeu.
- Le jeu fonctionne hors ligne : aucune ressource chargée depuis Internet.
- Croissance des coûts entre 1,07 et 1,15. Paliers aux niveaux 10, 25, 50, 100, puis tous les 100 : rendement ×2 et décor différent.
- Absence : 100 % du revenu, 8 heures au maximum.
- Onglets Équipe et Envol visibles mais verrouillés. Pas de pub, de compte, de mission, de petite action ni de son dans cette étape.
- Imports relatifs avec l'extension `.ts` ou `.tsx`. Pas de `any`, pas de dépendance ajoutée sans la noter dans le rapport.

## Review Focus

- **Le téléphone coupe WebGL en arrière-plan** : au retour, l'aéroport se réaffiche tout seul (tâche 5).
- **Sauvegarde abîmée ou écrite à moitié** : la copie de secours est utilisée et le joueur garde sa partie (tâche 3).
- **Horloge reculée ou avancée** : aucune perte, aucun gain négatif, jamais plus de 8 heures créditées (tâches 2 et 3).
- **Jeu ouvert dans deux onglets** : le deuxième ne doit pas écraser la partie du premier (tâche 3).
- **Très grands montants et petit écran (320 px)** : rien ne déborde ni ne se coupe (tâche 4).

## Déroulement

La tâche 1 passe d'abord. Les tâches 2, 3, 4 et 5 avancent **en parallèle** : leurs fichiers sont disjoints. Chaque agent ne touche qu'aux fichiers de sa tâche et ne fait aucun commit ; le coordinateur relit, lance les tests et enregistre. Les tâches 6 et 7 assemblent et vérifient.

---

### Task 1: Fondations et contrats

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/sim/types.ts`, `src/app/types.ts`, `src/scene/types.ts`, `src/content/airports.ts`, `.gitattributes`

**Interfaces (Produces):**

```ts
// src/sim/types.ts
export type AirportId = 'aerodrome' | 'regional';
export type ServiceId = 'checkin' | 'security' | 'gate' | 'baggage' | 'carousel';
export type ShopId = 'vending' | 'coffee' | 'press';
export type PlaneId = 'tourism' | 'turboprop';
export type ElementId = ServiceId | ShopId | PlaneId;

interface BaseDef<F extends string, I extends ElementId> { family: F; id: I; startLevel: number; baseCost: number; growth: number }
export interface ServiceDef extends BaseDef<'service', ServiceId> { capacity: number }               // passagers/min au niveau 1
export interface ShopDef extends BaseDef<'shop', ShopId> { buyRate: number; basket: number }          // part des passagers, $ par achat
export interface PlaneDef extends BaseDef<'plane', PlaneId> { seats: number; turnaroundSec: number; landingFee: number; stands: number }
export type ElementDef = ServiceDef | ShopDef | PlaneDef;

export interface AirportDef {
  id: AirportId; next: AirportId | null;
  startCash: number; saleShare: number;            // vente = startCash du suivant + saleShare × argent en caisse
  ticket: number; arrivalTax: number;              // $ par passager
  departures: ServiceId[]; arrivals: ServiceId[];  // services traversés, dans l'ordre
  elements: ElementDef[];
  goal: number; goalServiceLevel: number;          // revenus cumulés ici, niveau minimal de chaque service
}
export interface GameState {
  airport: AirportId; cash: number; levels: Partial<Record<ElementId, number>>;
  earnedHere: number; earnedTotal: number; pax: number; flights: number;
  playedSec: number; lastSeen: number; tutorialStep: number;
}
export interface Flow {
  departures: number; arrivals: number; flights: number;     // par minute
  capacity: Partial<Record<ElementId, number>>;              // services et avions, passagers/min
  load: Partial<Record<ElementId, number>>;                  // 0 à 1 ; 1 = limite son circuit
  bottleneck: ServiceId | PlaneId | null;
  income: number;                                            // $/s
  byElement: Partial<Record<ElementId, number>>;             // $/s rapportés par chaque boutique et avion
}
export interface OfflineReport { awaySec: number; countedSec: number; cash: number; pax: number; flights: number; capped: boolean }
export type Qty = 1 | 10 | 'max';

// src/app/types.ts
export interface Settings { lang: 'fr' | 'en'; reducedMotion: boolean; eco: boolean }
export type SaveStatus = 'ok' | 'unavailable' | 'other-tab';
export interface View { state: GameState; flow: Flow; settings: Settings; qty: Qty; offline: OfflineReport | null; save: SaveStatus }
export interface Store {
  get(): View; subscribe(fn: () => void): () => void;
  start(): Promise<void>; stop(): Promise<void>;
  buy(id: ElementId): boolean; move(): boolean; setQty(q: Qty): void; closeOffline(): void;
  setSettings(p: Partial<Settings>): void; setTutorialStep(n: number): void;
  takeOver(): Promise<void>; reset(): Promise<void>;
}

// src/scene/types.ts
export interface SceneInput { airport: AirportId; levels: GameState['levels']; flow: Flow; reducedMotion: boolean; eco: boolean }
export interface Insets { top: number; right: number; bottom: number; left: number }   // px CSS couverts par les menus
export interface SceneHandle { update(i: SceneInput): void; focus(id: ElementId): void; setInsets(i: Insets): void; destroy(): void }
export interface SceneOptions { base: string; onTap(id: ElementId): void }
```

Icônes : `public/art/icons/<nom>.png`, 32 × 32. Noms : chaque `ElementId`, plus `coin`, `wing`, `pax`, `services`, `shops`, `planes`, `team`, `flight`, `settings`, `lock`, `alert`.

- [ ] Créer le projet. Scripts : `dev`, `build` (types, images, Vite), `test`, `types`, `art` (`node art/bake.ts`), `e2e`. `base: './'` dans Vite.
- [ ] Écrire les trois fichiers de types ci-dessus à l'identique, et `airports.ts` avec des valeurs de départ (la tâche 2 les règle).
- [ ] `npm run types` : aucune erreur. Commit.

---

### Task 2: Règles du jeu et rythme

**Files:**
- Create: `src/sim/economy.ts`, `src/sim/progress.ts`, `src/sim/bot.ts`, `src/sim/index.ts`
- Modify: `src/content/airports.ts` (valeurs uniquement)
- Test: `src/sim/economy.test.ts`, `src/sim/progress.test.ts`, `src/sim/pacing.test.ts`, `src/content/airports.test.ts`

**Interfaces (Produces, tout exporté par `src/sim/index.ts`):**

```ts
airportOf(s: GameState): AirportDef;  elementOf(s: GameState, id: ElementId): ElementDef;
createState(now: number): GameState;
milestone(level: number): number;                    // nombre de paliers atteints : 10→1, 25→2, 50→3, 100→4, 200→5…
nextMilestone(level: number): number;
visualStage(level: number): 0 | 1 | 2 | 3 | 4 | 5;    // 0 absent, 1 dès le niveau 1, puis +1 aux niveaux 10, 25, 50, 100
computeFlow(s: GameState): Flow;
costOf(s: GameState, id: ElementId, count: number): number;
countFor(s: GameState, id: ElementId, qty: Qty): number;   // 'max' : au moins 1 ; niveau 0 : toujours 1
buy(s: GameState, id: ElementId, count: number): GameState | null;
gainOf(s: GameState, id: ElementId, count: number): number; // $/s en plus
tick(s: GameState, dtSec: number): GameState;
offline(s: GameState, now: number, capSec?: number): { state: GameState; report: OfflineReport };  // OFFLINE_CAP_SEC = 28800
goalProgress(s: GameState): number;  canMove(s: GameState): boolean;  move(s: GameState): GameState | null;
playBot(o: { until: 'regional' | 'national'; decisionSec: number }): { firstBuySec: number; reachedSec: number; purchases: number; longestWaitSec: number };
```

Formules :
- Rendement au niveau `n` = valeur de base × n × 2^milestone(n). S'applique à la capacité d'un service, au panier d'une boutique, aux places et à la taxe d'un avion.
- Capacité des avions = somme sur les types possédés de `stands × places × 60 / turnaroundSec`. Vols/min = somme de `stands × 60 / turnaroundSec`.
- Départs = min(avions, services de `departures`). Arrivées = min(avions, services de `arrivals`). Un service présent dans les deux circuits limite chacun séparément.
- Revenu/min = départs × ticket + arrivées × arrivalTax + somme(vols × taxe) + (départs + arrivées) × somme(buyRate × panier).
- `load[x]` = débit du circuit ÷ capacité de x (le plus grand des deux circuits). `bottleneck` = l'élément de charge 1 du circuit des départs ; à égalité, le premier du circuit, avions en dernier. Pour les avions, `load` est commun à tous les types et `bottleneck` donne le type le moins cher à améliorer.
- `goalProgress` = min(1, `earnedHere / goal`). `canMove` exige aussi chaque service au niveau `goalServiceLevel` et un `next`. En régional (`next: null`), `goalProgress` continue et `canMove` reste faux.
- `move` : argent = `startCash` du suivant + `saleShare` × argent ; niveaux de départ du suivant ; `earnedHere` à 0 ; le reste est conservé.

- [ ] Écrire les tests, dont :

```ts
test('8 h d’absence = 8 h de jeu sans rien toucher', () => {
  const s = playedState(), away = offline(s, s.lastSeen + 28_800_000);
  let live = s; for (let i = 0; i < 288_000; i++) live = tick(live, 0.1);
  expect(away.state.cash / live.cash).toBeCloseTo(1, 6); expect(away.report.capped).toBe(false);
});
test('au-delà de 8 h, le gain est plafonné', () => { const r = offline(s, s.lastSeen + 3 * 86_400_000).report; expect(r.countedSec).toBe(28_800); expect(r.capped).toBe(true); });
test('horloge reculée : rien gagné, rien perdu', () => { const r = offline(s, s.lastSeen - 1e9); expect(r.state.cash).toBe(s.cash); expect(r.report.cash).toBe(0); expect(r.state.lastSeen).toBe(s.lastSeen - 1e9); });
test('améliorer le goulot augmente le débit, améliorer un autre service non', …);
test('palier 10 : le rendement double', …); test('buy refuse sans argent et ne modifie pas l’état reçu', …);
test('costOf(10) = somme de 10 achats', …); test("'max' ne dépasse jamais l'argent disponible", …);
test('déménager : niveaux du nouvel aéroport, argent de vente, total conservé', …);
test('le rythme', () => { const r = playBot({ until: 'regional', decisionSec: 3 }); expect(r.firstBuySec).toBeLessThan(20); expect(r.reachedSec / 60).toBeWithin(10.5, 19.5); });
test('le rythme jusqu’au national', () => { expect(playBot({ until: 'national', decisionSec: 5 }).reachedSec / 60).toBeWithin(63, 117); });
test('jamais plus de 4 minutes sans achat possible', …longestWaitSec < 240);
```

  Et dans `airports.test.ts` : croissances entre 1,07 et 1,15, identifiants uniques, chaque service d'un circuit existe dans `elements`, toutes les valeurs finies et positives.
- [ ] Les voir échouer, écrire les règles, les voir passer. Régler `airports.ts` jusqu'à ce que les tests de rythme passent.
- [ ] Le robot achète comme un joueur raisonnable : à chaque décision, le meilleur gain par dollar parmi les achats simples et l'achat groupé qui débloque le goulot. Calcul par événements ; toute la suite `src/sim` tourne en moins de 10 secondes.

---

### Task 3: Boucle du jeu et sauvegarde

**Files:**
- Create: `src/app/store.ts`, `src/app/save.ts`, `src/platform/types.ts`, `src/platform/web.ts`
- Test: `src/app/store.test.ts`, `src/app/save.test.ts`

**Interfaces:**
- Consumes: `src/sim/index.ts` (signatures de la tâche 2), `src/app/types.ts`.
- Produces: `createStore(p: Platform): Store` ;

```ts
// src/platform/types.ts
export interface KeyValue { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void> }
export interface Platform {
  storage: KeyValue; now(): number; language(): 'fr' | 'en'; prefersReducedMotion(): boolean;
  onPause(fn: () => void): () => void; onResume(fn: () => void): () => void;
  every(ms: number, fn: () => void): () => void;
  claim(onLost: () => void): Promise<{ owned: boolean; take(): Promise<void>; release(): void }>;  // un seul onglet joue
}
export function webPlatform(): Platform;
// src/app/save.ts
export interface SaveFile { v: 1; savedAt: number; state: GameState; settings: Settings }
export function encode(f: SaveFile): string;            // JSON avec somme de contrôle
export function decode(raw: string | null): SaveFile | null;   // null si absent, abîmé ou invalide
export function load(kv: KeyValue): Promise<{ file: SaveFile | null; from: 'main' | 'backup' | 'none' }>;
export function write(kv: KeyValue, f: SaveFile): Promise<void>;   // copie l'ancienne principale valide vers la secours, puis écrit
```

- [ ] Écrire les tests, dont : principale abîmée → la secours est chargée ; les deux abîmées → nouvelle partie, et le texte abîmé est gardé sous la clé `airport.damaged` ; stockage qui lève une erreur → le jeu tourne et `save` vaut `'unavailable'` ; valeurs impossibles (`NaN`, négatif, aéroport inconnu, niveau non entier) refusées par `decode` ; retour après 1 h → `offline` rempli ; absence de moins de 60 s → argent ajouté sans écran ; fermeture pendant une écriture → aucune perte au-delà de 10 s ; second onglet → `save: 'other-tab'`, aucune écriture, `takeOver()` recharge la dernière sauvegarde avant de jouer.
- [ ] Boucle : avance toutes les 100 ms avec le temps réel écoulé ; un trou de plus de 5 s passe par `offline`. Abonnés prévenus 10 fois par seconde au plus, et tout de suite après une action. Sauvegarde toutes les 10 s, à chaque mise en pause, après un déménagement et après un changement de réglage.
- [ ] `reset()` garde les réglages. `webPlatform` : `localStorage`, `visibilitychange` et `pagehide`, Web Locks (`airport-tycoon`) avec repli « possédé » si l'API manque.
- [ ] Tests verts.

---

### Task 4: Menus et écrans

**Files:**
- Create: `src/ui/App.tsx`, `src/ui/*.tsx`, `src/ui/styles.css`, `src/ui/format.ts`, `src/content/i18n.ts`, `src/ui/demo.tsx`, `demo.html`
- Test: `src/ui/format.test.ts`, `src/ui/ui.test.tsx`, `src/content/i18n.test.ts`

**Interfaces:**
- Consumes: `Store`, `View`, fonctions de `src/sim/index.ts` (`costOf`, `countFor`, `gainOf`, `nextMilestone`, `goalProgress`, `canMove`, `airportOf`).
- Produces:

```ts
export function mountUI(root: HTMLElement, store: Store, o: { base: string; onFocus(id: ElementId): void; onInsets(i: Insets): void }): { select(id: ElementId): void };
export function money(n: number, lang: 'fr' | 'en'): string;   // fr : 950 $, 12 480 $, 1,24 M$, 3,5 Md$, 1,2 T$, puis aa, ab…
export function t(lang: 'fr' | 'en', key: Key, vars?: Record<string, string | number>): string;
```

- [ ] Reprendre l'habillage de `preview/index.html` (argent et Ailes en haut, barre d'objectif, fiches, cinq onglets, coins en escalier, couleurs). Services : « Niv. 12 · 96/min ». Boutiques et avions : « Niv. 12 · +35 $/s ». Bouton : coût, quantité, et gain en `$/s`. Repère texte « Goulot » sur le service qui limite. Un élément au niveau 0 affiche « Ouvrir ».
- [ ] Écrans : retour après absence, déménagement (avant et après), réglages (langue, animations, mode économie, recommencer avec double confirmation), autre onglet ouvert, sauvegarde impossible, fin de l'étape (« L'aéroport national arrive bientôt »).
- [ ] Prise en main en cinq étapes : améliorer l'accueil ; ouvrir le distributeur ; comprendre le goulot ; améliorer l'avion ; l'objectif et le déménagement. Une bulle courte pointe le vrai bouton ; l'étape avance quand l'action est faite ; on peut passer.
- [ ] Large écran (≥ 900 px) : colonne de 360 px à droite pour les fiches, colonne d'onglets à gauche. `onInsets` donne la place occupée.
- [ ] Clavier et lecteur d'écran : fenêtres avec piège de focus et Échap, onglets en `role="tab"`, montants annoncés au plus toutes les 10 s.
- [ ] `demo.html` montre l'interface avec un faux `Store` pour la vérifier seule.
- [ ] Tests, dont : `money(1.24e6,'fr') === '1,24 M$'`, `money(1e15,'fr')` ≤ 9 caractères, mêmes clés en français et en anglais, bouton désactivé sans argent mais toujours lisible, acheter appelle `store.buy`, la prise en main avance.

---

### Task 5: Images et scène

**Files:**
- Create: `art/engine.ts`, `art/props.ts`, `art/people.ts`, `art/stages.ts`, `art/maps/aerodrome.ts`, `art/maps/regional.ts`, `art/png.ts`, `art/bake.ts`, `src/scene/gl.ts`, `src/scene/camera.ts`, `src/scene/actors.ts`, `src/scene/routes.ts`, `src/scene/index.ts`
- Test: `art/bake.test.ts`, `src/scene/camera.test.ts`, `src/scene/actors.test.ts`

**Interfaces (Produces):** `createScene(canvas: HTMLCanvasElement, o: SceneOptions): Promise<SceneHandle>` et `public/art/` :

- Pixel encodé en PNG opaque : `code = R + (G & 63) × 256` (rampe × 5 + ton, 16383 = vide), `G & 64` = objet ajouté, `G & 128` = déjà à l'ombre, `B` = profondeur (carte : z = B/2 − 4 ; sprites : z = B/4 − 4).
- Le format exact est décrit dans `src/scene/format.ts`.
- `lut.png` : couleurs jour, soir, nuit et part éclairée, repliées sur 1024 colonnes.
- Par aéroport : une carte de base, sa lumière, et pour chaque élément et chaque stade 1 à 5 une **retouche** (seuls les pixels qui changent, ombre comprise).
- `atlas.png` : avions sous les caps utiles, véhicules, personnages, chiffres.

- [ ] Porter le moteur de la preview en TypeScript et fabriquer les cartes. Chaque élément a cinq apparences visiblement différentes.
- [ ] Scène WebGL2 : carte, retouches, ombres, sprites, puis composition à l'échelle entière. Cycle jour, soir, nuit en 12 minutes.
- [ ] Caméra : glisser avec inertie, pincer ou molette pour zoomer, bornes tenant compte des menus. Toucher un bâtiment le sélectionne ; un glissement n'est pas un toucher.
- [ ] Passagers : une file visible se forme devant le service de charge 1 et pas devant les autres. 40 personnages au plus. Un avion par place de stationnement occupée.
- [ ] Perte du contexte WebGL : tout est rechargé au retour. WebGL2 absent : message clair, les menus restent utilisables.
- [ ] Animations réduites : scène fixe, redessinée au changement. Mode économie : 30 images par seconde.
- [ ] Tests : retouche vide pour aucun élément ni stade ; deux stades voisins diffèrent d'au moins 25 pixels ; bornes et zoom entiers de la caméra ; la file se forme au bon endroit ; jamais plus de 40 personnages.

---

### Task 6: Assemblage

**Files:** Create `src/main.ts`, `electron/main.cjs`, `e2e/game.spec.ts`, `playwright.config.ts`, `README.md`, `.github/workflows/ci.yml`

- [ ] Relier scène, menus et boucle. Toucher un bâtiment ouvre sa fiche ; ouvrir une fiche recentre la carte.
- [ ] Parcours automatique (téléphone 390 × 844 et PC 1280 × 800) : première amélioration, ouverture du distributeur, rechargement sans perte, retour après 1 h, déménagement vers le régional.
- [ ] Essai Electron : la fenêtre s'ouvre sur la version construite et le jeu tourne.
- [ ] README en français : lancer, tester, construire, où changer quoi.

### Task 7: Vérification et finition

- [ ] Jouer en vrai aux deux formats, de jour et de nuit ; corriger ce qui gêne.
- [ ] Mesurer le temps par image et le temps de démarrage (moins de 3 s).
- [ ] Relecture indépendante de toute la branche, corrections, tests complets, envoi sur GitHub, version d'essai pour téléphone.

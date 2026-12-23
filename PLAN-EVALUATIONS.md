# Évaluations (contrôles notés, intra et finaux) — plan

> Spécification de la fonctionnalité « évaluations » du site 420-SN1
> (logique et algorithmes, Cégep Édouard-Montpetit).
>
> **Les noms des collections Firestore ne sont pas fixés par ce plan** :
> l'IA qui implémente les choisit et décide elle-même de la structure des
> documents.

## 1. Le but

Cette fonctionnalité sert **deux usages** :

1. **les petits contrôles notés en classe** — réalisés par toute la classe
   ensemble, dans le local du cégep (ou parfois en rattrapage) ;
2. **les évaluations intra et finale, formatives et sommatives** — pour la partie **sans PyCharm** : l'étudiant·e répond et écrit du code directement sur le site, sans PyCharm.

## 2. En bref

Un seul site, **deux modes** :

| Mode | Ce que c'est |
|---|---|
| **Mode normal** | Le cours — le site tel que tout le monde le connaît. |
| **Mode évaluation** | L'écran d'évaluation. **Une option activable depuis l'espace enseignant** (`mon-espace`), **visible uniquement en classe** — quand le site est exécuté sur `localhost` ou l'adresse IP du serveur du local (masquée sur le site public, qui a son nom de domaine), sinon mention que la fonction ne peut pas être activité à partir de ce domaine (avec mention du domaine). Une fois activé, **toutes les machines** qui se connectent au site tombent automatiquement sur la page d'évaluation. |

Pour atteindre l'évaluation, l'étudiant·e saisit un **code de connexion** —
**généré au lancement de l'évaluation** (l'enseignant·e le communique à la
classe). Seuls les étudiant·es ayant ce code passent. **Pas d'étudiants à
cocher, pas de groupe à sélectionner.**

Les règles :

- **Une seule complétion par étudiant·e** — pas de recommencement.
- **Aucune limite de temps.**
- Quand l'enseignant·e **clôt** l'évaluation, **ce que l'étudiant·e avait
  saisi est soumis immédiatement**.
- Un·e étudiant·e retourne au mode normal soit en **soumettant** l'évaluation
  (ou en l'ayant terminée), soit quand l'enseignant·e — qui **voit le nom des
  machines connectées** — le ou la **fait quitter**.

Les réponses et les notes sont **chiffrées** dans Firestore : seul
l'enseignant·e qui administre l'évaluation les décrypte, **dans son
navigateur**, avec sa clé privée détenue dans son gestionnaire de secrets
(ex. Bitwarden).

## État d'avancement

> **Décembre 2026 — implémenté dans la branche `evaluations`** (à partir de `origin/H2027`), phases 1 à 8 :
> règles et tests (`firestore-tests/evaluations.test.mjs`), chiffrement et tests (`npm run test:evaluations`),
> serveur HTTPS en classe, porte, parcours étudiant·e, machines, éditeur (import/export JSON), résultats, correction
> et export XLSX. Détails : `web/src/components/Evaluations/README.md`. Reste : phase 9 (contenus, importés par
> l'enseignant) et la démo du parcours complet dans le local (phase 10).
>
> **Décisions prises sur les maquettes, qui remplacent le texte ci-dessous où il diffère :**
> - code de connexion de 5 caractères, mis en majuscules à la saisie;
> - « faire quitter » **exclut une machine** du mode évaluation pour la séance (elle n'est plus redirigée);
> - **sauvegarde automatique** des réponses dans le localStorage (non chiffrée, effacée à la soumission), restaurée
>   quand l'étudiant·e retape le code;
> - « durée prévue » (repère) plutôt qu'« aucune limite de temps » : l'enseignant·e clôture à la main;
> - chaque évaluation est **formative ou sommative**;
> - les machines sont identifiées par l'étudiant·e connecté·e (N° étudiant, nom, prénom);
> - le contenu est importé par l'enseignant·e (fichier JSON), pas tiré de `src/data/traces`;
> - réponses attendues dans une collection séparée (`evalCorriges`) : la note automatique est calculée dans le
>   navigateur de l'enseignant·e après déchiffrement.

**Point de départ : la branche H2027 du dépôt**
(`github.com/departement-info-cem/420-SN1`). Elle ne
contient **rien** des évaluations — ni dossier `Evaluations/`, ni
collections, ni éditeur, ni commande dédiée. Tout le plan est donc
**à construire, en partant de zéro**.

Ce que la branche fournit déjà — les fondations réutilisées :

- `ValidationConnaissances` — le questionnaire d'auto-évaluation des
  connaissances (logique de correction des questions à réponse simple) ;
- `TraceInteractive` et son `partage.tsx` (`PanneauCode`) — traces
  interactives et rendu du code ;
- `TentativeExercice` — le pattern brouillon → soumise (figée) → corrigée,
  réutilisé pour l'élément « code à écrire » ;
- `Progression` — le voile + invitation à se connecter ;
- les règles Firestore et leurs tests (`firestore.rules`,
  `firestore-tests/`) — à étendre avec les collections d'évaluation ;
- la version hors-ligne (`npm run offline`).

---

## 3. Comment se déroule une séance

**Avant la séance.** L'enseignant·e ouvre le site (en classe, le serveur du
local — `localhost` ou adresse IP) et, dans l'espace enseignant
(`mon-espace`), active le **mode évaluation** : il ou elle choisit
l'évaluation, le site **génère le code de connexion** et l'affiche (il ou
elle le communique à la classe — tableau ou vidéoprojection).

**À la connexion.** Une machine se connecte au site → elle atterrit
automatiquement sur la **page d'évaluation** (plein écran). L'étudiant·e se
**connecte** (GitHub) et saisit le **code** : sans le code, l'évaluation est
hors d'atteinte.

**Pendant l'évaluation.** L'étudiant·e répond aux questions, complète les
traces, écrit du code. **Aucune bonne réponse n'est montrée avant la fin.**
**Aucune limite de temps.** Sans auto-sauvegarde, les réponses vivent dans la
page : un rafraîchissement perd le travail en cours.

**La fin.** Pour un·e étudiant·e, l'évaluation se termine de l'une de ces
façons :

- il ou elle **complète** l'évaluation et la **soumet** — ou l'enseignant·e
  **clôt** l'évaluation et **ce qui avait été saisi est soumis
  immédiatement** ;
- l'enseignant·e le ou la **fait quitter** (retour au mode normal ; le code
  permet d'y revenir tant que la séance dure).

**La soumission.** Réponses, note, date et **snapshot** du contenu sont
chiffrées puis écrites dans Firestore, dans la soumission de l'étudiant·e. L'étudiant peut consulter les réponses attendues de l'évaluation uniquement si c'est un petit contrôle noté (pas pour les évaluations). Peut-être une option au niveau de l'éditeur d'évaluation.

**Après la séance.** L'enseignant·e consulte les résultats
(`mon-espace/evaluations`) : il ou elle colle sa clé privée (PEM), le
navigateur décrypte, il ou elle relit les réponses, **corrige à la main les
codes à écrire** et ajuste les notes (re-chiffrées et ré-enregistrées).
L'enseignant doit être capable de générer un XLSX avec comme colonnes : matricule (de l'étudiant), note (total). Ce fichier XLSX va servir à l'importation dans LÉA des notes rapidements. L'interface de correction doit permettre de changer la note calculé automatiquement (par les composant TraceInteractive et ValidationConnaissance).

**Rattrapage.** Un·e étudiant·e qui a manqué l'évaluation la passe **en
classe**, à une autre séance (le code est régénéré au lancement).

---

## 4. Les règles du mode

### L'option activable (uniquement en classe)

- L'option « mode évaluation » se trouve dans **l'espace enseignant**
  (`mon-espace`) du site.
- Elle est **visible uniquement en classe** : quand le site est exécuté sur
  `localhost` ou l'**adresse IP du serveur du local**. Elle est **masquée
  sur le site public** (nom de domaine) — le site détecte son propre
  contexte d'exécution.
- **Activer le mode, c'est lancer l'évaluation** : le code de connexion est
  généré et affiché à l'enseignant·e.
- Une fois activé, **toutes les machines** qui se connectent au site tombent
  automatiquement sur la page d'évaluation.
- **Clôturer** met fin à la séance : les saisies en cours sont soumises et
  tout le monde retourne au mode normal.

### Le code de connexion

- **Généré au lancement** de l'évaluation ; régénéré à chaque lancement
  (nouvelle séance, rattrapage).
- C'est le **seul verrou** : pas d'étudiant·e à cocher, pas de groupe à
  sélectionner.

### L'évaluation, une seule fois

- Une évaluation se complète **une seule fois** par étudiant·e : pas de
  recommencement (contrairement aux questionnaires d'auto-validation).
- Un·e étudiant·e que l'enseignant·e fait quitter peut y revenir avec le
  code tant que la séance dure.

### Le contenu — trois kinds d'éléments

Une évaluation peut contenir :

1. **des questions à réponse simple** — équivalent au questionnaire
   d'auto-évaluation des connaissances (`ValidationConnaissances`) : énoncé,
   code Python, réponse attendue, explication. **Correction automatique** ;
2. **des traces interactives** (`TraceInteractive`) à compléter.
   **Correction automatique** ;
3. **du code à écrire sans PyCharm** — l'étudiant·e écrit son code
   directement sur le site, en **réutilisant le composant `Tentative`**
   (pattern brouillon → soumise figée → corrigée). **Correction manuelle** :
   l'enseignant·e lit et note après décryptage.

Configuration par évaluation : titre, consignes et — **parfois seulement** —
une durée annoncée (`dureeMin`, **optionnelle** : contenu éditorial, aucune
minuterie bloquante). Tous les groupes partagent les mêmes évaluations.

Les évaluations : les 7 contrôles (`r02`–`r05`, `r09`–`r11` — pas de R12)
**plus l'évaluation intra et l'évaluation finale** (leur partie sans
PyCharm). L'enseignant·e modifie le contenu dans l'éditeur
(`mon-espace/evaluations`) ; il est enregistré dans Firestore. 

### Stockage et confidentialité

- Les résultats (réponses, note, dates) sont **chiffrés côté navigateur
  avant l'écriture** dans Firestore — une soumission dédiée par
  étudiant·e et par évaluation.
- Le décryptage se fait **dans le navigateur**, jamais sur le serveur.
- La clé utilisée est **celle de l'enseignant·e qui administre l'évaluation**
  (champ `par` de la session).
- Règles : l'étudiant·e écrit **sa** soumission ; l'enseignant·e de son
  groupe la lit et la ré-écrit après ajustement de note ; personne d'autre.

### Consultation enseignant

- Page `mon-espace/evaluations`, **deux onglets** : l'**éditeur** de contenu
  et la **consultation des résultats** (collage de la clé privée,
  décryptage, relecture, **correction manuelle des codes à écrire**,
  ajustement des notes). La clé privée n'est stockée nulle part sur le site
  (au plus en mémoire pour la session).
- **Liste des machines connectées** : l'enseignant·e voit le nom des machines
  connectées et peut **faire quitter** un·e étudiant·e.
- « Qui a soumis » se lit dans les soumissions : une soumission
  existante = soumis·e.
- Bouton **« Régénérer la clé »** : si l'enseignant·e a perdu sa clé privée,
  il ou elle regénère un couple — mais **les soumissions déjà chiffrées avec
  l'ancienne clé deviennent illisibles**.

### Réutilisation des composants

**Principe : adapter, pas dupliquer.** Le mode évaluation est une variante
paramétrée des composants existants ; sans l'option « évaluation », leur
comportement par défaut est inchangé (mêmes pages MDX, mêmes styles, mêmes
interactions).

| Composant existant | Rôle dans l'évaluation |
|---|---|
| `ValidationConnaissances` (logique de correction) | Élément « question à réponse simple » |
| `TraceInteractive` (logique de correction) | Élément « trace interactive » |
| **`TentativeExercice`** | Élément « **code à écrire** » : pattern brouillon → soumise (figée) → corrigée ; **correction manuelle** par l'enseignant·e |
| `Progression` | Voile + invitation à se connecter |
| `Quiz/QuestionText` | Rendu des énoncés, des réponses et des explications |
| `TraceInteractive/partage.tsx` (`PanneauCode`) | Rendu du code |

Ce qui change en mode évaluation — et uniquement là : page de connexion par
code, plein écran sans navigation, soumission chiffrée. **Pas de chronomètre,
pas d'auto-sauvegarde.** Les composants ne sont montés à l'écran qu'en mode
évaluation.

---

## 5. Le mécanisme du mode évaluation

**Contexte d'exécution** : le site détecte où il tourne — `localhost` ou
adresse IP du serveur du local → « en classe » ; nom de domaine → site
public. L'option « mode évaluation » de l'espace enseignant n'apparaît
qu'en classe.

**Activation** : l'enseignant·e choisit l'évaluation et active le mode ; le
site écrit le document de session (avec le code de connexion généré) et
toutes les machines connectées au site basculent automatiquement sur la
page d'évaluation.

**Porte** : un composant monté sur toutes les pages écoute la session et
décide du mode du visiteur — évaluation (avec le code) ou normal.

**Sortie du mode** : l'étudiant·e quitte le mode évaluation soit en
**soumettant** (ou en l'ayant terminée), soit quand l'enseignant·e — qui voit
les machines connectées — le ou la **fait quitter**. Le code permet d'y
revenir tant que la séance dure.

**Conceptions abandonnées en chemin** (elles n'entrent pas dans la branche) :
le second site `npm run evaluation` et sa page d'attente, la redirection de
l'accueil, l'auto-sauvegarde (localStorage), la minuterie, le registre d'IP
et de NAT, une collection dédiée au mode évaluation, le bouton « Quitter le
mode évaluation ».

---

## 6. Chiffrement

- **API Web Crypto** du navigateur (rien côté serveur) :
  - couple **RSA-OAEP 2048** par enseignant·e, généré dans le navigateur à la
    **première connexion** ; la clé publique (JWK) est publiée dans
    Firestore, associée à l'enseignant·e ;
  - chiffrement **hybride** : une clé AES-GCM 256 aléatoire chiffre le JSON
    (réponses + note), elle-même chiffrée avec la clé RSA de l'enseignant·e ;
    le tout encodé en base64 dans `donnees`.
- **Clé privée** : conservée par l'enseignant·e au format **PEM** (PKCS#8),
  dans son gestionnaire de secrets. À la première connexion, le site génère
  le couple, informe l'enseignant·e et lui demande de conserver la clé
  privée **avant de poursuivre**. C'est le gestionnaire de secrets qui sert
  de copie de sécurité.
- **Perte de la clé privée** : les soumissions chiffrées avec la clé publique
  correspondante deviennent illisibles (aucune récupération possible). La
  régénération d'un couple ne protège que les soumissions à venir.
- **Contexte sécurisé requis** : `crypto.subtle` n'existe qu'en HTTPS ou sur
  `localhost`. D'où le serveur **« en classe »** : `npm run serveur-https`
  (ou double-clic sur `web/serveur-https.bat`) — construit le site s'il
  manque (`-- --build` pour forcer), sert en HTTPS sur le port 3443 et gère
  seul les certificats de `web/certs/` (`scripts/certificat-classe.mjs`) :
  une autorité locale créée une fois (`autorite-sn1.cer`, à installer en
  « Autorités de certification racines de confiance » pour éviter
  l'avertissement) et un certificat serveur refait quand l'IP du PC change.
  Le serveur de dev (`npm start`, HTTP) suffit sur le PC de l'enseignant·e.

---

## 7. Tests

Chaque phase doit prouver que **le mode normal continue de fonctionner**
comme avant, en plus du mode évaluation.

| Suite | Commande | Où |
|---|---|---|
| Règles Firestore | `npm test` | `firestore-tests/` |
| Chiffrement des soumissions | `npm run test:evaluations` | `web/` |
| Logique des exercices | `npm run test:exercices` | `web/` |
| Questionnaires | `node scripts/verifier-validations.js` | `web/` |
| Traces | `node scripts/verifier-traces.js` | `web/` |
| Types | `npm run typecheck` | `web/` |

Checklist manuelle à chaque phase :

- **Mode normal (non-régression)** : ouvrir les pages qui utilisent les
  composants adaptés (questionnaire, trace, exercice) — rendu, correction,
  brouillon/soumission, floutage sans connexion, version hors ligne.
  L'option « mode évaluation » est **masquée** sur le site public.
- **Site en classe** : activer le mode depuis `mon-espace` (visible en
  `localhost` / IP), vérifier l'affichage du code ; parcours complet
  (§ 3) : connexion GitHub + code, une seule complétion, clôture avec
  soumission immédiate, « faire quitter », retour au mode normal.
- **Sans le code** : une machine sans le bon code ne rejoint pas
  l'évaluation.

---

## 8. Phases — tout est à faire

La branche H2027 ne contenant rien des évaluations, le travail suit cet
ordre (chaque phase doit passer les tests du § 7) :

1. **Collections et règles** : les collections de la fonctionnalité —
   clés publiques des enseignants, session, contenu des évaluations,
   soumissions. **Toutes les données en lien avec les évaluations sont
   réparties dans des collections différentes** (ni mélangées entre
   elles, ni dans les collections existantes du site) ; l'IA qui
   implémente en choisit les noms. Règles et tests (`firestore-tests/`).
2. **Chiffrement** : génération du couple de clés, chiffrement hybride,
   tests (`npm run test:evaluations` — à créer).
3. **Option « mode évaluation »** dans l'espace enseignant + détection du
   contexte d'exécution (en classe vs site public).
4. **Code de connexion** : génération et affichage au lancement ; saisie du
   code pour atteindre l'évaluation.
5. **Éditeur de contenu** : questions à réponse simple, sélection de traces
   interactives, éléments « code à écrire », configuration (durée
   optionnelle) ; import des questionnaires existants.
6. **Parcours étudiant** : répondre (une seule complétion), clôture avec
   soumission immédiate des saisies, révélation.
7. **Machines connectées** : liste pour l'enseignant·e + « faire quitter ».
8. **Consultation enseignant** : collage de la clé privée, décryptage,
   relecture, correction manuelle des codes à écrire, ajustement des notes.
9. **Contenus** : les 7 contrôles (R02–R05, R09–R11), l'intra et le final
   (partie sans PyCharm).
10. **Vérification** : typecheck, tests, build + démo du parcours complet
    dans le local.

---

## Annexe A — Glossaire

| Terme | Signification |
|---|---|
| **mode évaluation** | Option activable depuis l'espace enseignant, visible uniquement en classe ; une fois activée, toutes les machines connectées tombent sur la page d'évaluation |
| **en classe** | Contexte d'exécution du site : `localhost` ou adresse IP du serveur du local (vs le site public avec nom de domaine) |
| **code de connexion** | Code généré au lancement de l'évaluation ; seul verrou pour y atteindre — pas d'étudiant·e à cocher, pas de groupe |
| **session** | Le document de session dans Firestore : évaluation visée, code, machines connectées ; supprimé par « Clôturer » |
| **clôture** | « Clôturer » : soumet immédiatement ce qui a été saisi, supprime le document de session — tout le monde retourne au mode normal |
| **faire quitter** | Geste de l'enseignant·e (depuis la liste des machines connectées) pour renvoyer un·e étudiant·e au mode normal |
| **rattrapage** | Un·e étudiant·e qui a manqué l'évaluation la passe en classe, à une autre séance (code régénéré) |
| **snapshot** | Copie du contenu de l'évaluation figée à la soumission (lisibilité après modification) |
| **partie sans PyCharm** | La partie des intra et finaux faite sur le site : questions, traces, code à écrire |
| **RSA-OAEP 2048 / AES-GCM 256 / JWK** | Primitives Web Crypto : couple de clés RSA par enseignant·e (clé publique en JWK), chiffrement hybride |

**À créer ou à modifier pour la fonctionnalité** :

| Chemin | Rôle |
|---|---|
| `web/src/components/Evaluations/` | **À créer** — la fonctionnalité : option de mode, parcours étudiant (code de connexion), contrôles de session, machines connectées, éditeur, consultation, chiffrement |
| `web/src/components/Enseignant/` | Existant — l'option « mode évaluation » s'y ajoute (visible en classe seulement) |
| `web/src/theme/Root.tsx` | Existant — y monter la porte d'évaluation (décision du mode du visiteur) |
| `420-SN1-prof/evaluations/` | Dépôt **privé** — contenus des évaluations avec leurs réponses (7 contrôles + intra + final), importés par l'Éditeur |
| `web/scripts/serve-https.mjs` | **À créer** — serveur « en classe » (`npm run serveur-https`, HTTPS 3443) |
| `outils/test-decrypt.html` | **À créer** — page autonome : déchiffrer une soumission (clé privée + champ `donnees`) |

## Annexe B — Conventions du projet

- Textes d'interface en **français**, au **tutoiement** ; écriture inclusive
  au point médian (étudiant·e, enseignant·e).
- Un **CSS module** (`styles.module.css`) par composant ; palette commune
  entre composants.
- Chaque composant possède un **`README.md`** (architecture, utilisation) —
  à garder à jour.
- Les composants sont embarqués dans les pages MDX par props.
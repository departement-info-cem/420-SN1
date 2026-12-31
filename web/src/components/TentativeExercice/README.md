# TentativeExercice — exercices « comme à l'examen » saisis dans le site

Remplace la consigne « écrivez sur papier, puis testez dans PyCharm » des sections **✏️ Exercices sans PyCharm**
(R02 à R05). L'étudiant·e écrit sa tentative dans une boîte de **texte brut** (police à chasse fixe, sans
coloration ni autocomplétion), la **soumet**, puis :

- la **copie** (📋) pour la tester dans PyCharm;
- l'**exécute à l'écran** (Python dans le navigateur, même moteur que `executable direct`) : la console montre la
  sortie ou l'erreur, et le code s'affiche avec la ligne fautive marquée;
- en écrit une **nouvelle version** (« ✏️ Écrire une nouvelle version »), en repartant **de zéro** (recommandé : à
  l'examen, on écrit tout soi-même) ou d'une **copie** de la version précédente.

**Chaque version est un essai unique, comme à l'examen** : elle s'écrit **sans exécution**, se soumet, devient
**figée**, et seulement ensuite s'exécute. On n'entraîne donc pas la boucle « exécuter → lire l'erreur → retoucher »,
impossible à l'examen, et le nombre de versions nécessaires pour obtenir un programme qui fonctionne est parlant.
Une version soumise est **conservée telle quelle** (l'interface ne dit pas « ne peut plus être modifiée » : on peut
toujours soumettre une nouvelle version). Chaque version se soumet d'un clic, sans confirmation.
La dernière version s'affiche en premier; les précédentes (dont la **tentative initiale**, la seule faite vraiment
« à froid ») sont repliées dessous (« 📌 Revoir ma tentative initiale » / « 🗂️ Revoir mes versions précédentes »).
Une version en cours peut être abandonnée.

La boîte de saisie **grandit avec le code** (pas de défilement interne : les numéros de ligne restent alignés). Le
texte **collé** (souvent copié d'une page web) est nettoyé (`nettoyerCollage` dans `../ExecutionPasAPas/collage.ts`, partagé avec les éditeurs de la trace et de `executable direct`) : sauts de ligne
Unicode (U+2028…) → vrais sauts de ligne, espaces insécables → espaces, caractères invisibles retirés, tabulations
→ 4 espaces. Sans ça, les numéros de ligne se décalaient et Python refusait le code (« invalid non-printable character »).

Pour que l'étudiant·e ose soumettre sa **propre** tentative (plutôt que chercher la bonne réponse pour la soumettre),
un encadré **🎯 Pourquoi soumettre une tentative, même imparfaite?** précède la boîte tant que rien n'est soumis :
ce n'est pas noté, c'est une répétition de l'examen, et les erreurs sont ce qui fait apprendre. La note à côté du
bouton et le message affiché après la soumission reprennent la même idée.

## Utilisation (fichier .mdx)

```mdx
import TentativeExercice from "@site/src/components/TentativeExercice";

<TentativeExercice id="r02_vitesse_impact" />

<TentativeExercice id="r04_imc" depart={`
    masse = 70    # en kg
    taille = 1.75 # en mètres
`} />

<TentativeExercice id="r03_comprehension_set" genre="prediction" code={`
    virus_a = {"T", "G", "Uroboros"}
    print(len(virus_a))
`} />

<TentativeExercice id="r05_quelle_boucle" genre="texte" />
```

| Prop | Rôle |
| --- | --- |
| `id` | Identifiant **stable** (lettres, chiffres, `-`, `_`) : nom du document Firestore. Par convention, le nom du fichier de l'exercice sans `.py`. Le changer fait perdre les tentatives déjà soumises. |
| `genre` | `programme` (défaut) : exécution de chaque version soumise. `prediction` : l'étudiant·e écrit la sortie attendue; après la soumission, le bouton exécute le **code de l'énoncé** (`code`) pour comparer. `texte` : réponse libre, sans exécution. |
| `depart` | (`programme`) Début du programme donné dans l'énoncé, placé d'office dans la boîte. |
| `code` | (`prediction`) Code de l'énoncé à exécuter après la soumission. |

`depart` et `code` peuvent être indentés comme le reste de la page : l'indentation commune est retirée
(`desindenter` dans `donnees.ts`).

Garder dans l'énoncé la mention du fichier (`` `r02_vitesse_impact.py` ``) : le catalogue des exercices
(`plugins/exercices`) s'en sert comme identifiant.

## Données et accès

- Document : `progression/{uid}/tentatives/{id}`, enregistré avec `useProgression` (voir `../Progression/README.md`) :
  il faut être connecté (sinon le composant est flouté sous une invitation à se connecter).
- `donnees` (JSON, revalidé à la lecture par `lireSauvegarde`) :

  ```json
  { "version": 2,
    "versions": [ { "texte": "…", "le": 1765800000000 }, … ],
    "brouillon": "…" }
  ```

  `versions` : les versions soumises (figées), de la plus ancienne à la plus récente; `versions[0]` est la tentative
  initiale. `brouillon` : la version en cours d'écriture
  (enregistrée automatiquement), ou `null` si aucune n'est ouverte (jamais `null` avant la première soumission).
  Chaque texte est limité à 20 000 caractères; une nouvelle version ne peut plus être
  soumise si le JSON dépasserait 95 000 caractères (limite de 100 000 dans `firestore.rules`).

  **Ancien format** (`version: 1`, avec `soumise` et une `corrigee` modifiable) : toujours lu. La tentative soumise
  devient la version 1 et l'ancienne « version corrigée » devient la version en cours, à soumettre. Testé dans
  `donnees.test.mjs` (`npm run test:exercices`).
- **Accès identique aux questionnaires d'auto-validation** (`firestore.rules`, testé dans `firestore-tests/`) :
  l'étudiant·e lit et modifie ses tentatives; un·e enseignant·e les lit et les liste (lecture seule) si le groupe de
  l'étudiant·e est dans sa liste `groupes`; personne d'autre. Pas encore de page de consultation.
- Version hors ligne (examens) : la saisie fonctionne, rien n'est enregistré et le bouton d'exécution est masqué.

## Limites

- « Figée » est garanti par l'interface, pas par les règles (elles ne lisent pas le JSON) : une personne qui
  écrit directement dans Firestore pourrait modifier une version soumise.
- L'exécution à l'écran ajoute d'office `import numpy as np` (ou pandas, matplotlib) si le code utilise `np.`
  sans l'importer (comportement de `executable direct`) : sans effet pour R02 à R05, à garder en tête pour R09+.
- Pyodide 0.28 : voir les différences avec PyCharm dans `../ExecutionPasAPas/README.md`.

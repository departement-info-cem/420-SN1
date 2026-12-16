# TentativeExercice — exercices « comme à l'examen » saisis dans le site

Remplace la consigne « écrivez sur papier, puis testez dans PyCharm » des sections **✏️ Exercices sur papier**
(R02 à R05). L'étudiant·e écrit sa tentative dans une boîte de **texte brut** (police à chasse fixe, sans
coloration ni autocomplétion), la **soumet**, puis :

- la **copie** (📋) pour la tester dans PyCharm;
- l'**exécute à l'écran** (Python dans le navigateur, même moteur que `executable direct`) : la console montre la
  sortie ou l'erreur, et le code s'affiche avec la ligne fautive marquée;
- la **corrige dans une copie** (« ✏️ Corriger dans une copie ») : la tentative soumise reste **figée**, la version
  corrigée est enregistrée à côté et peut être exécutée et copiée elle aussi.

Pour que l'étudiant·e ose soumettre sa **propre** tentative (plutôt que chercher la bonne réponse pour la soumettre),
un encadré **🎯 Pourquoi soumettre une tentative, même imparfaite?** précède la boîte tant que rien n'est soumis :
ce n'est pas noté, c'est une répétition de l'examen, et les erreurs sont ce qui fait apprendre. La confirmation de
soumission et le message affiché après la soumission reprennent la même idée.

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
| `genre` | `programme` (défaut) : exécution de la tentative et de la version corrigée. `prediction` : l'étudiant·e écrit la sortie attendue; après la soumission, le bouton exécute le **code de l'énoncé** (`code`) pour comparer. `texte` : réponse libre, sans exécution. |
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
  { "version": 1, "brouillon": "…", "soumise": { "texte": "…", "le": 1765800000000 }, "corrigee": { "texte": "…", "le": 1765800300000 } }
  ```

  `brouillon` : texte en cours avant la soumission (enregistré automatiquement); `soumise` : la tentative figée et sa
  date; `corrigee` : la version corrigée (null tant que l'étudiant·e n'a pas cliqué « Corriger dans une copie »).
  Chaque texte est limité à 20 000 caractères.
- **Accès identique aux questionnaires d'auto-validation** (`firestore.rules`, testé dans `firestore-tests/`) :
  l'étudiant·e lit et modifie ses tentatives; un·e enseignant·e les lit et les liste (lecture seule) si le groupe de
  l'étudiant·e est dans sa liste `groupes`; personne d'autre. Pas encore de page de consultation.
- Version hors ligne (examens) : la saisie fonctionne, rien n'est enregistré et le bouton d'exécution est masqué.

## Limites

- « Figée » est garanti par l'interface, pas par les règles (elles ne lisent pas le JSON) : une personne qui
  écrit directement dans Firestore pourrait modifier sa tentative. La date de soumission permet de repérer une
  incohérence (`modifieLe` du document est toujours mis à jour, la version corrigée aussi).
- L'exécution à l'écran ajoute d'office `import numpy as np` (ou pandas, matplotlib) si le code utilise `np.`
  sans l'importer (comportement de `executable direct`) : sans effet pour R02 à R05, à garder en tête pour R09+.
- Pyodide 0.28 : voir les différences avec PyCharm dans `../ExecutionPasAPas/README.md`.

# Exercices de programmation : état, notions et suivi

Écrans étudiants : accueil connecté (barre globale), pages de rencontre (état de chaque exercice), comparaison, consentement IAG.
Écrans enseignants : `/mon-espace/suivi-exercices` (sommaire d'un groupe, détail d'une rencontre).

## Données

- Catalogue : généré au build par `plugins/exercices` à partir des blocs « Exercice - … » des pages du cours
  (identifiant = nom du fichier de l'exercice sans extension, notions = note « Notions visées »).
- État : `progression/{uid}/exercices/{id}`, **écrit par le serveur seulement** (voir l'en-tête de `firestore.rules`).
  `remarque` et `justification` n'y sont qu'une fois validées par un enseignant (`remarqueEtat: "validee"`); `normaliser.ts` l'impose aussi à la lecture.
- Consentement : `consentements/{uid}` (`retroactionIag: boolean`), géré par l'étudiant. Sans consentement, seuls les statuts s'affichent.
- Journal : `consultation-comparaison` (`{ rencontre, exercice }`) à chaque ouverture de la comparaison.

## Tests

- `npm run test:exercices` (dans `web/`) : calculs, lecture des documents, catalogue, plugin remark (Node 22, sans dépendance).
- `npm test` (dans `firestore-tests/`) : règles Firestore, y compris exercices, consentements et journal (émulateur; Java 21 requis).

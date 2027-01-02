# Exercices de programmation : état, notions et suivi

Écrans étudiants : accueil connecté (barre globale), pages de rencontre (état de chaque exercice), comparaison, consentement IAG.
Écrans enseignants : `/mon-espace/suivi-exercices` (sommaire d'un groupe, détail d'une rencontre).

## Données

- Catalogue : généré au build par `plugins/exercices` à partir des blocs « Exercice - … » des pages du cours
  (identifiant = nom du fichier de l'exercice sans extension, notions = note « Notions visées »). La note est masquée dans la page
  quand l'état de l'exercice montre déjà les notions (`useNotionsEnHaut`) : elle reste pour les autres visiteurs.
- État : `progression/{uid}/exercices/{id}`, **écrit par le serveur seulement** (voir l'en-tête de `firestore.rules`).
  `remarque` et `justification` n'y sont qu'une fois validées par un enseignant (`remarqueEtat: "validee"`); `normaliser.ts` l'impose aussi à la lecture.
- Modification par un·e enseignant·e (écran 26, `PanneauEvaluation.tsx`; mêmes choix, `ChoixEvaluation.tsx`, dans la page de validation) : fonction `modifierEvaluation` (`functions/enseignants.js`), champ
  `correctionEnseignant` du même document. `normaliser.ts` l'applique par-dessus la valeur de l'IAG, qui est gardée. Liée à `commitSha` : une
  relance la garde, une nouvelle version remise l'efface. Impossible sans consentement. Trace : `progression/{uid}/revisions`.
- Carte des notions (écran 23, `/mon-espace/carte-notions`) : `../Notions` (calculs dans `carte.ts`), correspondance des noms dans
  Firestore (`notionsCours/session`), modifiée dans `/mon-espace/notions` (`../GestionNotions`). Questionnaires en temps réel (`useQuestionnaires.ts`), traces à l'ouverture d'une case.
- Préparation à la maison (colonnes bleues du détail d'une rencontre) : questionnaire (colonne « Auto-évaluation ») et traces, calculs dans `preparation.ts`, lecture en temps réel dans
  `usePreparation.ts` (`../Notions/useProgressions.ts`, partagé avec la carte), affichage dans `ColonnesPreparation.tsx`. Résultat de la dernière tentative
  complète; atteint au seuil du questionnaire (90 % par défaut) ou, pour une trace, à `SEUIL_PREPARATION`. Une trace est enregistrée sur 2 et affichée en %.
  Ne compte pas dans le total.
- Remarques à valider (écran 13, `/mon-espace/remarques-a-valider`) : `../Validation`, fonction `traiterRemarque`. Seul le texte publié est
  copié dans le document de l'exercice; les explications et justifications de l'IA restent réservées aux enseignant·es. Une relance remet
  une nouvelle remarque à valider.
- Mise en page du suivi et de la carte (en-tête, groupe, rencontre, recherche, tri) : `../MesGroupes`.
- Nom affiché dans l'aperçu, le suivi, la carte des notions et la validation (`libelleSuivi`, `groupe.ts`) : « Nom, Prénom » avec la clé; sans elle,
  « Étudiant·e 7 », jamais le surnom. Dans les tableaux du suivi et de la carte, « 🔒 chiffré » (`Identites/Chiffre.tsx`, un
  clic demande la clé) s'affiche au-dessus du numéro, comme dans « Étudiant·es ». Le numéro suit l'ordre des pseudonymes du groupe : un ajout ou un retrait peut le décaler.
- Colonne « Dépôt » du suivi : lien vers le dépôt GitHub de l'étudiant·e avec la clé, « 🔒 chiffré » sans elle, tiret si rien n'a été remis.
- Consentement : `consentements/{uid}` (`retroactionIag: boolean`), géré par l'étudiant. Sans consentement, seuls les statuts s'affichent.
- Journal (`../Journal`) : `consultation-comparaison` (`{ rencontre, exercice }`) à chaque ouverture de la comparaison. La même fenêtre s'ouvre pour un exercice
  « en erreur » (`peutVoirErreurs`), sans la solution possible : `consultation-erreurs`.
- `premierDepotLe` : date de la première remise, écrite une fois par le correcteur; sert à la page Journaux.
- Résumé d'une rencontre (au-dessus du premier exercice) : progression, puis « À reprendre » (`aReprendre`, `calculs.ts`), un lien vers chaque exercice
  en erreur ou à améliorer.

## Tests

- `npm run test:exercices` (dans `web/`) : calculs, lecture des documents, catalogue, plugin remark (Node 22, sans dépendance).
- `npm run test:fonctions` (dans `firestore-tests/`) : `modifierEvaluation` et `traiterRemarque` contre l'émulateur Firestore.
- `npm test` (dans `firestore-tests/`) : règles Firestore, y compris exercices, consentements et journal (émulateur; Java 21 requis).

# Journal du cours

Ce que le site note quand un·e étudiant·e ouvre une aide : `journalisation/{auto}` (`{ type, uid, identifiant, date, details }`).

| Type | Quand | Détails |
|---|---|---|
| `consultation-solution` | À chaque ouverture d'une solution guidée | `rencontre`, `solution` |
| `consultation-comparaison` | À chaque ouverture de la comparaison avec la solution possible | `rencontre`, `exercice` |
| `consultation-erreurs` | À chaque ouverture de « Voir mes erreurs » | `rencontre`, `exercice` |
| `consultation-reponse` | Première ouverture d'une réponse « À vous de prédire », par navigateur | `rencontre`, `activite`, `numero` |
| `prediction` | Réponse **facultative** à « Avais-tu bien prédit? »; la dernière compte | les mêmes, et `resultat` (`reussie`, `ratee`) |

Rien n'est noté pour les enseignant·es.

- **Loi 25** : on ne note ni les pages visitées, ni les durées, ni les connexions, ni l'adresse IP. Pas de texte libre. Chaque écran qui note le dit
  et mène à « Mon journal ». L'effacement est fait par `effacerEtudiant` (`functions/enseignants.js`).
- **Nouveau type** : `journal.ts`, `evenementValide` (`firestore.rules`, avec ses tests) et `src/pages/confidentialite.mdx`.
- **`Journaux.tsx`** (`/mon-espace/journaux`, enseignant·es) : par personne, puis les contenus du groupe. Une personne compte une fois par
  solution. « À en parler » n'est pas une preuve : c'est une conversation à avoir.
- **`MonJournal.tsx`** (`/mon-espace/journal`, ouvert par la page « Confidentialité ») : la personne voit son propre journal.
- **Avant ou après la remise** : la solution est liée à l'exercice du même titre (`solutionsParId`; un test signale celles sans exercice), puis comparée
  à `premierDepotLe` (`serveur-correction/correcteur.py`). Date inconnue : « non située », jamais « avant ».
- **Lectures** : un journal par étudiant·e du groupe choisi; ensuite, seuls les nouveaux événements (`ecouterJournal`; index `identifiant` + `date`).

Tests : `npm run test:exercices`.

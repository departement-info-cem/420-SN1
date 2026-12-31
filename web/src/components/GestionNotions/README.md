# Notions du cours

Page `/mon-espace/notions` : regroupe, pour chaque rencontre, les étiquettes des exercices, les questions et les traces sous
un seul nom. Ce sont les colonnes de la « Carte des notions » (écran 23) et les notions de « Mes notions » (écran 27).

- **Où** : notions et étiquettes dans Firestore, `notionsCours/session` (lecture : `../Notions/notionsCours.ts`). La place d'une
  question ou d'une trace est dans son propre document (`questionnaires/rXX`, `tracesCours/rXX`). Le tout s'enregistre
  ensemble, ou rien. Le site n'a pas d'autre copie.
- **Calculs** : `rangement.ts`, testés par `rangement.test.mjs` (`npm run test:notions`).

## Après avoir modifié un exercice

Seul le **nom d'une étiquette** compte : changer l'énoncé, le code ou l'ordre des exercices ne demande rien.

1. Déployer le site : une étiquette nouvelle ou renommée apparaît « À classer » dans la page. D'ici là, elle ne compte nulle part.
2. La glisser dans la bonne notion, puis enregistrer.
3. Faire `git pull` et redémarrer le correcteur sur chaque serveur (il régénère `catalogue.json` au démarrage, voir
   `serveur-correction/README.md`). Les verdicts déjà enregistrés gardent l'ancien nom jusqu'à la prochaine correction :
   relancer la correction de l'exercice si nécessaire.

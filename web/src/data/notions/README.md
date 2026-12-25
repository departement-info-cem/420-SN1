# Correspondance des notions

Regroupe, pour chaque rencontre, les notions des exercices, des questionnaires et des traces sous un seul nom : ce sont les
colonnes de la « Carte des notions » des enseignant·es (écran 23) et les notions de « Mes notions » des étudiant·es (écran 27). Un fichier par rencontre (`r05.ts`), format dans `types.ts`.

## Après avoir modifié un exercice, un questionnaire ou une trace

1. Dans `web/` : `npm run test:notions`. Rien à faire si le test passe.
2. Sinon, il nomme le fichier et chaque notion à ajouter ou à retirer. Placer la notion dans la bonne entrée de `rXX.ts`
   (ou en créer une), puis relancer le test.
3. Commiter le tout ensemble, puis déployer le site.

Seul le **nom d'une notion** compte : changer l'énoncé, le code ou l'ordre des exercices ne demande rien ici.

Exercice ajouté, renommé ou dont les notions changent : faire aussi `git pull` et redémarrer le correcteur sur chaque serveur
(il régénère `catalogue.json` au démarrage, voir `serveur-correction/README.md`). Les verdicts déjà enregistrés gardent
l'ancien nom de la notion jusqu'à la prochaine correction : relancer la correction de l'exercice si nécessaire.

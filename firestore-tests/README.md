# Tests des règles Firestore

Tests automatiques de [`../firestore.rules`](../firestore.rules), exécutés dans l'émulateur Firebase.
Aucun projet réel n'est touché : l'émulateur utilise un projet fictif (`demo-sn1`) et une base vide.

**À lancer avant chaque `firebase deploy --only firestore:rules`.** Les règles sont la seule protection des
données des étudiants (feuilles d'aide-mémoire, questionnaires et traces, journal des consultations de solutions, profils, liste d'autorisation) : une erreur ne se voit pas sur
le site, elle ouvre simplement un accès.

## Lancer

Prérequis : Node.js et Java 11 ou plus récent (pour l'émulateur).

```powershell
cd firestore-tests
npm install
npm test
```

Au premier lancement, Firebase CLI télécharge l'émulateur Firestore (environ 60 Mo). `npm test` démarre
l'émulateur, exécute `regles.test.mjs` puis `evaluations.test.mjs` (règles des évaluations en classe) et `parcours-evaluation.test.mjs` (parcours complet d'une évaluation avec `web/src/components/Evaluations/exemple-controle.json` : import, code, soumissions chiffrées, clôture, correction, export LÉA), puis l'arrête. Le code de sortie est 0 si tous les cas réussissent.

L'émulateur affiche « Did not find a Cloud Firestore rules file… allowing all reads and writes » : c'est
normal. Les règles ne sont pas déclarées dans `firebase.json` (l'émulateur refuse un fichier hors de ce dossier);
`regles.test.mjs` charge lui-même `../firestore.rules` dans l'émulateur avant les tests.

Pour vérifier que les tests détectent une erreur, copier les règles, en casser une volontairement, puis lancer
les tests sur cette copie avec la variable `REGLES` (des cas doivent alors échouer) :

```powershell
$env:REGLES = "C:\temp\regles-modifiees.rules"; npm test; Remove-Item Env:REGLES
```

> Windows : `lancer.mjs` indique à Java un dossier pour son socket local (`~/.firebase-emulateur-sock`).
> Sans cela, si le dossier temporaire a un chemin abrégé (`C:\Users\PRENOM~1.NOM\…`), l'émulateur s'arrête avec
> « Unable to establish loopback connection ».

## Ce qui est vérifié

Le modèle de sécurité et l'intention de chaque groupe de tests sont décrits en tête de
[`regles.test.mjs`](regles.test.mjs). En résumé :

| Groupe | Ce qui est vérifié |
| --- | --- |
| Propriétaire | l'étudiant lit, crée, remplace et supprime sa feuille d'aide-mémoire |
| Forme du document | courriel = celui de la session, champs permis, version, 50 sections au plus, heure du serveur |
| Autres étudiants | aucun accès à la feuille d'un autre, même du même groupe; pas de liste de la collection |
| Enseignants | lecture seule des feuilles des groupes de leur liste `groupes`, rien d'autre |
| Sans session valide | anonyme, jeton sans `courriel`, adresse hors du Cégep, personne retirée de la liste |
| Progression (5 groupes) | questionnaires et traces (`progression/{uid}/…`) : mêmes exigences que l'aide-mémoire, forme de la fiche et des exercices (type, identifiant, taille du JSON), liste par l'enseignant du groupe |
| Journalisation | journal des actions (`journalisation/{auto}`, ex. consultation d'une solution guidée) : l'étudiant crée ses propres événements (uid, courriel et heure du serveur), les relit, sans les modifier ni les supprimer; type et détails contrôlés; lecture par lui et par les enseignants du groupe seulement, requête filtrée sur l'identifiant |
| Contenu du cours | `questionnaires/{rXX}` et `tracesCours/{rXX}` : lecture par toute personne autorisée, écriture par les enseignants seulement; identifiant, taille, auteur et heure du serveur contrôlés; aucune suppression |
| Liste d'autorisation | `groupe` pour un étudiant, `groupes` pour un enseignant; un étudiant ne change pas son groupe |
| Profils | non-régression (deux cas) |

Chaque refus de forme est précédé d'un **témoin** (la même écriture, valide) : un refus ne compte que si la
version correcte est acceptée. Sinon, des règles cassées qui refusent tout feraient « réussir » les tests.

## Non couvert

- Le contenu des sections (références de blocs, masques, notes) : revalidé par le site à la lecture
  (`normaliser`, `web/src/components/AideMemoire/stockage.ts`).
- La fonction de blocage de la connexion (`functions/index.js`).
- Les règles des profils, au-delà des deux cas de non-régression.
- Le contenu des exercices (JSON du champ `donnees`) : revalidé par chaque composant à la lecture
  (`lireSauvegarde` dans `correction.ts` de `ValidationConnaissances` et de `TraceInteractive`).

## Modifier les règles ou les tests

- Un test échoue après une modification de `firestore.rules` : vérifier d'abord la règle. Ne changer un test que
  si l'exigence elle-même a changé, et mettre à jour le commentaire d'intention du groupe.
- Nouvelle collection ou nouvel accès : ajouter un groupe de tests avec son intention, des cas permis et refusés,
  et un témoin pour chaque refus.

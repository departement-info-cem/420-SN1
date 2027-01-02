# Espace étudiant

Accueil de `/mon-espace` pour les étudiant·es, onglets de l'espace et menu de l'avatar. Pour les enseignant·es :
`../EspaceEnseignant`.

| Fichier | Rôle |
|---|---|
| `AccueilEtudiant.tsx` | Page d'accueil : profil, à faire, dates, session, notions à revoir, rétroaction, aide-mémoire |
| `AFaire.tsx` | « À faire avant jeudi » : questionnaire et traces de la prochaine rencontre, remises, révision avant un examen |
| `MaSession.tsx` | Frise des rencontres et exercices restants |
| `EnteteEtudiant.tsx` | Avatar, surnom, groupe et onglets : en haut de l'accueil, de « Mes notions », des « Solutions guidées », de « Confidentialité » et de « Mon journal » (pas de « Mon aide-mémoire ») |
| `OngletsEtudiant.tsx` | Onglets de l'en-tête |
| `../Confidentialite` | Onglet « Confidentialité » : consentement IAG, journal et « Télécharger mes données » |
| `liens.ts` | **Seule liste des outils** : noms, ordre et adresses des onglets et du menu de l'avatar (`Compte/MenuCompte.tsx`) |
| `accueil.ts` | Calculs sans React ni Firebase, testés par `npm run test:espace` |

## Règles

- **Sans consentement à la rétroaction IAG**, aucun statut IAG : seulement « Remis » et « Non commencé », et les notions
  viennent des questionnaires.
- **Questionnaire fait** : la dernière tentative complète atteint `seuilReussite`. **Trace faite** : validée au moins une fois.
- **Devoirs** : `DEVOIRS` (`accueil.ts`) liste ce qui est à faire à la maison sans être un questionnaire ni une trace (R1, R3 et R9).
  À garder pareil que les onglets « Activités à faire à la maison ». Fait : exercice du catalogue remis; compte GitHub, toujours (on se
  connecte avec GitHub); PyCharm, case cochée par l'étudiant·e (`useCoches.ts`, gardée dans le navigateur, jamais dans Firestore).
- **Dates** : calendriers de `sidebars.js` pour le groupe. Un groupe absent des calendriers voit la rencontre qui suit la
  dernière où il a travaillé, sans dates.
- **Remises** : `REMISES` (`accueil.ts`) donne le délai après la rencontre (6 jours pour le TP1 et le TP2, le jour même pour le TP3). À
  garder pareil que les énoncés de `docs/02-tp`. Les titres des rencontres sans notions sont aussi dans ce fichier.

## Lectures Firestore

Un document par questionnaire des rencontres commencées et de la prochaine, plus un par trace de la prochaine. Ils sont gardés
10 minutes en mémoire (`Progression/memoire.ts`), jamais sur le poste. Un travail enregistré pendant la visite met cette
mémoire à jour, sans relecture. Le menu de l'avatar ne lit rien avant d'être ouvert.

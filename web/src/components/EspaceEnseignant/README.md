# Espace enseignant

Accueil de `/mon-espace` pour les enseignant·es, menu latéral de tous leurs écrans et outils du menu de l'avatar.

| Fichier | Rôle |
|---|---|
| `AccueilEnseignant.tsx` | Page d'accueil : profil, prochain cours, ce qui attend une action, évaluations, comparaison |
| `PreparerCours.tsx` | Pour le groupe choisi (`?groupe=`) : questionnaire de la prochaine rencontre, notions à reprendre, personnes à aller voir |
| `CarteEvaluations.tsx` | Séance en cours et son code, sinon le prochain contrôle |
| `ComparerGroupes.tsx` | Notions les plus difficiles, groupe par groupe |
| `CoquilleEnseignant.tsx` | Menu latéral et bouton de la clé, posés autour de chaque écran dans `src/pages/mon-espace` |
| `liens.ts` | **Seule liste des outils** : menu latéral et menu de l'avatar (`Compte/MenuCompte.tsx`) |
| `apercu.ts` | Calculs sans React ni Firebase, testés par `npm run test:espace` |

## Règles

- **Pourcentages des notions** : mêmes calculs et mêmes sources que la carte des notions (`Notions/carte.ts`).
- **Questionnaire fait** : au moins une tentative complète. Le seuil de réussite est indiqué à côté.
- **À aller voir** : 3 notions à revoir ou 3 exercices en erreur à la dernière rencontre donnée, ou aucune remise depuis
  10 jours (constantes dans `apercu.ts`). Les statuts IAG ne comptent qu'avec le consentement de l'étudiant·e.
- **Dates** : calendriers de `sidebars.js`. Un groupe absent des calendriers est situé d'après ses remises.
- **Comptes de test** : exclus ou non selon le réglage du suivi des exercices. « Rétroactions à valider » les compte
  toujours, comme la page de validation.

## Lectures Firestore

- Exercices de tous les groupes : le suivi (`Exercices/useSuivi.ts`), avec sa copie locale; les autres écrans ne relisent rien.
- Questionnaires du groupe choisi : un document par étudiant·e et par rencontre (la prochaine et la dernière donnée), gardés
  10 minutes. Ceux de tous les groupes sont lus seulement au clic sur « Comparer mes groupes ».
- Avis des 7 derniers jours : un compte agrégé, sans lire les avis.
- Le nombre à côté de « Rétroactions à valider » (menus) vient du suivi déjà chargé et ne déclenche aucune lecture.

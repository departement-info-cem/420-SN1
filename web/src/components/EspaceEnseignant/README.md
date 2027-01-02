# Espace enseignant

Accueil de `/mon-espace` pour les enseignant·es, menu latéral de tous leurs écrans et outils du menu de l'avatar.

| Fichier | Rôle |
|---|---|
| `AccueilEnseignant.tsx` | Page d'accueil : profil, prochain cours, ce qui attend une action, évaluations, comparaison |
| `PreparerCours.tsx` | Pour le groupe choisi (`?groupe=`) : questionnaire de la prochaine rencontre, notions à reprendre, personnes à aller voir |
| `CarteEvaluations.tsx` | Séance en cours et son code, sinon le prochain contrôle |
| `ComparerGroupes.tsx` | Notions les plus difficiles, groupe par groupe |
| `CoquilleEnseignant.tsx` | Menu latéral et bouton de la clé, posés autour de chaque écran dans `src/pages/mon-espace` |
| `liens.ts` | **Seule liste des outils** : menu latéral (sections et sous-éléments) et menu de l'avatar (`Compte/MenuCompte.tsx`) |
| `echus.ts` | Nombre de groupes à supprimer (loi 25), transmis de la page Administration au menu |
| `apercu.ts` | Calculs sans React ni Firebase, testés par `npm run test:espace` |

## Menu latéral

- **Deux niveaux** : un titre ouvre ou ferme sa section; un sous-élément ouvre une page. « Aperçu » est un lien direct.
- **Onglets** : les pages Évaluations et Administration ont un sous-élément par onglet (`?onglet=`) et n'affichent plus d'onglets.
- **Ouverture** : tout est ouvert au départ, sauf Contenu du cours et Administration, rarement utilisées (`fermee` dans
  `liens.ts`). Le choix est gardé dans `localStorage` (`sn1-menu-enseignant`), mais ces deux sections se referment à chaque connexion. La section de la page affichée est ouverte à l'arrivée, et peut être fermée comme les autres.
- **Menu réduit** : « Réduire le menu », en bas, ne laisse que les icônes (grand écran seulement), même celles des sections
  fermées. Le nom s'affiche au survol ou au clavier. Choix gardé dans `localStorage` (`sn1-menu-enseignant-reduit`).
- **Fenêtre basse** : les lignes et les marges se resserrent (à la souris seulement); le menu défile en dernier recours. Les
  seuils de `Coquille.module.css` dépendent du nombre d'outils : à revoir si on en ajoute.
- **Compteur** : seulement les groupes à supprimer (loi 25), à côté de « Groupes », ou du titre quand la section est fermée.

L'écran « Auto-évaluations » (`../AutoEvaluations`) est décrit dans `../ValidationConnaissances/README.md`, section 5.
L'écran « Traces » (`../EditeurTraces`) est décrit dans `../TraceInteractive/README.md`, section 3.

## Règles

- **Pourcentages des notions** : mêmes calculs et mêmes sources que la carte des notions (`Notions/carte.ts`).
- **Questionnaire fait** : au moins une tentative complète. Le seuil de réussite est indiqué à côté.
- **À aller voir** : 3 notions à revoir ou 3 exercices en erreur à la dernière rencontre donnée, ou aucune remise depuis
  10 jours (constantes dans `apercu.ts`). Les statuts IAG ne comptent qu'avec le consentement de l'étudiant·e.
- **Dates** : calendriers de `sidebars.js`. Un groupe absent des calendriers est situé d'après ses remises.
- **Comptes de test** : exclus ou non selon le réglage du suivi des activités. « Rétroactions à valider » les compte
  toujours, comme la page de validation.

## Lectures Firestore

- Exercices de tous les groupes : le suivi (`Exercices/useSuivi.ts`), avec sa copie locale; les autres écrans ne relisent rien.
- Questionnaires du groupe choisi : un document par étudiant·e et par rencontre (la prochaine et la dernière donnée), gardés
  10 minutes. Ceux de tous les groupes sont lus seulement au clic sur « Comparer mes groupes ».
- Avis des 7 derniers jours : un compte agrégé, sans lire les avis.
- Groupes à supprimer (loi 25) : compté par la page Administration; le menu l'affiche ensuite sans rien lire.
- Le nombre de rétroactions à valider (« Ça attend après toi ») vient du suivi déjà chargé et ne déclenche aucune lecture.

# Feedback — rétroaction sur une section du cours

Petit encadré placé à la fin d'une section (souvent d'un onglet) d'une page de cours : l'étudiant·e note de 1 à 5
la clarté des explications et peut ajouter un commentaire. Les enseignant·es consultent l'ensemble dans leur
espace (`/mon-espace/retroactions`, composant `src/components/Retroactions`, voir son README).

- **Réservé aux personnes connectées** (compte du cours, `src/components/Compte`). Sans session, ou dans la
  version hors ligne, le composant n'affiche rien.
- **Étudiant·e** : les étoiles, puis le commentaire; sa rétroaction précédente est réaffichée et modifiable.
- **Enseignant·e** : pas d'étoiles, mais le résumé des rétroactions des étudiant·es pour cette section (section 2).
- **Pas anonyme pour l'enseignant** : chaque rétroaction est enregistrée avec l'uid et le courriel de la session.
- Écrit directement dans Firestore (`retroactions/{id}`, base par défaut du projet `cem-sn1`), sans fonction cloud.

---

## 1. Utilisation dans une page

```mdx
import Feedback from "../../src/components/Feedback"

<Feedback surveyId="Rencontre #4 - if" />
```

`surveyId` (obligatoire) est l'identifiant lisible du sondage : **le même `surveyId` = la même rétroaction**.

- Il sert à regrouper les réponses dans la visionneuse et à retrouver la rétroaction précédente de l'étudiant·e.
- Convention : `Rencontre #N - Sujet de l'onglet`. Il doit être **unique dans le site** (deux sections avec le même
  `surveyId` partageraient leurs réponses).
- **Ne pas le renommer** une fois des réponses reçues : les anciennes resteraient sous l'ancien nom (la visionneuse
  les montrerait comme un autre sondage, et l'étudiant·e ne retrouverait plus sa réponse).
- 200 caractères au plus (le surplus est coupé).

### Configuration (textes)

Les textes viennent, dans l'ordre : des props du composant, du `FeedbackProvider` le plus proche, puis des valeurs
par défaut de `FeedbackContext.tsx`. Le site les fixe pour toutes les pages dans `src/theme/Root.tsx`.

| Prop             | Rôle                                                    |
| ---------------- | ------------------------------------------------------- |
| `question`       | Question au-dessus des étoiles                          |
| `minLabel`       | Libellé de la note 1                                    |
| `maxLabel`       | Libellé de la note 5                                    |
| `ratingFeedback` | Message affiché pour chaque note (1 à 5), aussi enregistré (`ratingLabel`) |
| `allowComment`   | Afficher la zone de commentaire après la note           |

```mdx
<Feedback surveyId="Rencontre #9 - Graphiques" question="Cet exemple t'a-t-il aidé ?" allowComment={false} />
```

---

## 2. Ce que chacun voit

```mermaid
flowchart TD
    V{Session ?} -->|non, ou hors ligne| R0[Rien]
    V -->|enseignant·e| E[Résumé des rétroactions étudiantes + lien vers la visionneuse]
    V -->|étudiant·e| P{Rétroaction précédente pour ce surveyId ?}
    P -->|non| S[Étoiles]
    P -->|oui| T[« Ta rétroaction » : note, date, commentaire]
    S -->|clic sur une étoile| M[« Merci » + zone de commentaire]
    T -->|Modifier ma note| S
    T -->|Modifier mon commentaire| M
```

### Étudiant·e

1. **Note** : un clic sur une étoile enregistre aussitôt la rétroaction (création du document).
2. **Commentaire** (optionnel, 500 caractères) : « Envoyer » met à jour le même document. Le commentaire enregistré
   s'affiche ensuite, avec « Modifier mon commentaire » (le vider le retire).
3. **Retour sur la page** : la rétroaction la plus récente pour ce `surveyId` est réaffichée (« Ta rétroaction »,
   date d'envoi, commentaire). « Modifier ma note » revient aux étoiles; la nouvelle note **met à jour le même
   document** et **conserve le commentaire**.

Le composant attend d'avoir cherché la rétroaction précédente avant de s'afficher (pas d'étoiles vides un instant).
Si la lecture échoue (réseau), il affiche les étoiles comme pour une première réponse.

### Enseignant·e (`ResumeEnseignant.tsx`)

À la place des étoiles :

> 💬 **Rétroactions des étudiant·es** · Rencontre #4 - if
> **3,7 ★** (barre de répartition des notes) · 12 réponses · 4 commentaires · dernière le 6 décembre
> Voir dans la visionneuse →

- Toutes les réponses du sondage, depuis le début (pas seulement les 90 derniers jours).
- Les rétroactions des enseignant·es (envoyées avant qu'elles leur soient interdites) sont écartées : leur courriel
  est dans la liste d'autorisation avec le rôle `enseignant`.
- Le lien ouvre la visionneuse filtrée sur ce sondage (`/mon-espace/retroactions?sondage=…`).

---

## 3. Fonctionnement

### Fichiers

| Fichier                 | Rôle                                                                    |
| ----------------------- | ----------------------------------------------------------------------- |
| `index.tsx`             | Composant `<Feedback />` : choix selon le rôle, étoiles, commentaire, rétroaction précédente |
| `ResumeEnseignant.tsx`  | Résumé affiché aux enseignant·es                                         |
| `FeedbackContext.tsx`   | `FeedbackProvider`, valeurs par défaut des textes                        |
| `styles.module.css`     | Styles (thèmes clair et sombre du site)                                  |

L'accès à Firestore est dans `src/components/Compte/services.ts` (chargé à la demande, comme le reste du compte) :

| Fonction                         | Utilisée par        | Rôle                                                    |
| -------------------------------- | ------------------- | ------------------------------------------------------- |
| `enregistrerRetroaction`         | étudiant·e          | Crée (premier envoi) ou met à jour (fusion) le document |
| `lireMesRetroactions`            | étudiant·e          | Ses rétroactions (requête filtrée sur son uid)          |
| `lireResumeSondage`              | enseignant·e        | Résumé d'un `surveyId`                                   |
| `lireCourrielsEnseignants`       | enseignant·e        | Enseignants à écarter du résumé et de la visionneuse    |

### Document `retroactions/{id}`

Identifiant automatique créé au premier envoi; les envois suivants du même composant le mettent à jour.

| Champ                                   | Contenu                                                        |
| --------------------------------------- | -------------------------------------------------------------- |
| `uid`, `courriel`                       | Personne connectée (ceux de la session, vérifiés par les règles) |
| `surveyId`                              | Identifiant du sondage (prop du composant)                      |
| `rating`, `ratingLabel`                 | Note de 1 à 5 et message affiché pour cette note                |
| `comment`                               | Commentaire (vide si aucun), 500 caractères au plus             |
| `page`, `queryString`, `url`, `domain`  | Où se trouvait le composant (ex. `/420-SN1/cours/rencontre4`, `?onglet=if`) |
| `userAgent`                             | Navigateur (la visionneuse en déduit système et navigateur)     |
| `createdAt`, `updatedAt`, `submittedAt` | Heure du serveur (création, dernière modification, dernier envoi) |
| `note`                                  | Note interne d'un·e enseignant·e (ajoutée dans la visionneuse)  |

### Coût (quotas gratuits de Firebase)

- **Étudiant·e** : une seule lecture de ses rétroactions par chargement du site, partagée par tous les composants
  de la page (une page de cours en a souvent une dizaine); une ou deux écritures par rétroaction.
- **Enseignant·e** : une requête par sondage (seulement les documents de ce sondage) et une lecture de la liste des
  enseignants, une fois par chargement du site.
- Les résultats restent en mémoire pendant la visite (pas dans le stockage du navigateur); après un envoi, la liste
  est mise à jour sans relire Firestore.

---

## 4. Sécurité (`firestore.rules`, à la racine du dépôt)

Collection `retroactions` :

| Qui                         | Peut                                                                              |
| --------------------------- | --------------------------------------------------------------------------------- |
| Étudiant·e autorisé·e       | Créer sa rétroaction, la modifier (note, commentaire), relire **les siennes**      |
| Enseignant·e                | Lire toutes les rétroactions; ajouter ou modifier la note interne (`note`) seulement |
| Tout le monde               | Ni supprimer, ni lire les rétroactions des autres                                  |

- `uid` et `courriel` doivent être ceux de la session : impossible de répondre au nom de quelqu'un d'autre.
- Champs contrôlés : liste exacte, note entière de 1 à 5, textes bornés (commentaire 500, note interne 2000),
  dates = heure du serveur, `uid` et `createdAt` inchangés lors d'une modification.
- Les enseignant·es ne peuvent pas envoyer de rétroaction (rôle `etudiant` exigé).
- Les tests sont dans `firestore-tests/regles.test.mjs` (groupes « Rétroactions »), à lancer avec `npm test`
  dans `firestore-tests/` avant de déployer les règles :

```powershell
npx --prefix firestore-tests firebase deploy --only firestore:rules
```

**Modifier un champ ou une borne** : changer à la fois `index.tsx` (ex. `MAX_CHARS`), `services.ts`
(`ContenuRetroaction`), `firestore.rules` (`retroactionValide` et les listes de champs) et les tests.

---

## 5. Historique

Jusqu'en décembre 2026, le composant était visible de tous, envoyait un identifiant de visiteur aléatoire
(`visitorId`) à une fonction cloud (`collect_retroaction`, projet `cegep-kevin`) qui écrivait dans une autre base
(`cem-db`), et les rétroactions se consultaient dans une application séparée (`visionneuse-retroactions-sn1`).
Ces 1 101 rétroactions ont été copiées telles quelles dans `cem-sn1` : elles ont `visitorId` au lieu de `uid` et
des dates en texte, ne sont rattachées à personne (affichées « étudiant·e non identifié·e ») et ne peuvent plus
être modifiées.

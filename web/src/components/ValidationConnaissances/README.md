# ValidationConnaissances — questionnaire d'auto-validation

Composant qui remplace les Google Forms « 🧠 Auto-validation des connaissances » des
activités à faire à la maison. L'étudiant·e y répond à des questions du type
« Qu'affiche ce code dans la console ? », obtient une correction détaillée, et peut
recommencer autant de fois qu'il ou elle le souhaite : **les questions changent à
chaque tentative**.

- Aucune donnée personnelle n'est demandée (ni nom, ni matricule).
- La correction se fait dans le navigateur; la progression est enregistrée dans le compte du cours
  (Firebase) : il faut être connecté pour faire le questionnaire.
- Rencontres couvertes : **R02, R03, R04, R05, R09, R10 et R11** (`src/data/validations/rXX.ts`).
  R02 a plusieurs variantes par question ; les autres n'en ont qu'une pour l'instant.
  Tant qu'un questionnaire n'a qu'une variante par question, les messages qui parlent de
  « nouvelles variantes » ne sont pas affichés.

---

## Sommaire

1. [Le parcours de l'étudiant·e](#1-le-parcours-de-létudiante)
2. [Les trois modes](#2-les-trois-modes)
3. [Les règles de fonctionnement](#3-les-règles-de-fonctionnement)
4. [Écrire le questionnaire d'une rencontre](#4-écrire-le-questionnaire-dune-rencontre)
5. [Vérifier et publier](#5-vérifier-et-publier)
6. [Organisation du code](#6-organisation-du-code)
7. [Limites connues et pistes](#7-limites-connues-et-pistes)

---

## 1. Le parcours de l'étudiant·e

```mermaid
flowchart LR
    A[Accueil] -->|Questionnaire complet| P[Questionnaire]
    A -->|Entraînement ciblé<br/>après 1 tentative complète| P
    P -->|Terminer et corriger| R[Résultats]
    P -->|Abandonner| A
    R -->|Refaire les notions ratées| P
    R -->|Nouvelle tentative complète| P
    R -->|Retour à l'accueil| A
```

### Accueil

- Le titre de la rencontre et quelques repères : nombre de questions (dont les défis),
  durée estimée, nombre de variantes, meilleur résultat (record).
- **Notions maîtrisées** (après une première tentative) : une jauge et une étiquette par
  notion, ✓ verte ou ✗ rouge, selon la dernière réponse à cette notion.
- **📋 Règles du jeu** : les consignes du questionnaire (ouvertes par défaut à la toute première visite).
- **🚀 C'est parti!**, puis **Questionnaire complet 🎓** une fois une tentative faite.
- **Entraînement ciblé** : verrouillé 🔒 tant qu'aucune tentative complète n'a été faite,
  puis disponible (voir [section 2](#2-les-trois-modes)).
- **Ma progression** : un graphique en barres des 10 dernières tentatives complètes.

### Pendant le questionnaire

- Barre de progression « x / n répondues » et message d'encouragement qui évolue
  (« Bonne chance! 🍀 », « Plus qu'une! 🏁 »…).
- Pastilles numérotées pour **naviguer librement** entre les questions ; une pastille
  pleine indique une question répondue, une ★ une question « marquée à revoir ».
- Chaque question affiche la notion évaluée, l'énoncé, le code Python (coloré et numéroté)
  et une **fausse console** où l'étudiant·e tape exactement ce qui s'affiche.
- `Entrée` change de ligne dans la réponse; `Ctrl+Entrée` passe à la question suivante (ou termine, à la dernière).
- **Aucune bonne réponse n'est montrée avant la correction.**
- Terminer avec des questions sans réponse, ou abandonner, demande une confirmation
  (affichée dans la page, pas dans une fenêtre du navigateur).
- Les questions **🏆 Défi** (voir plus bas) ont une bordure dorée et un bandeau explicatif.

### Résultats

- Un anneau de score animé, un niveau (🏆 Maîtrise totale, 🌟 Excellent, 🔥 Presque là,
  💪 En progression, 🌱 C'est un début) et un message adapté.
- Des **confettis** si le seuil de réussite est atteint (90 % par défaut).
- La durée, et l'écart avec la tentative précédente du même type (📈 +3, 📉 −1…).
- **Matière à revoir** : une étiquette par notion ratée, avec un lien vers l'onglet du
  cours correspondant (ouvert dans un nouvel onglet).
- **Correction détaillée** de chaque question (filtre « Toutes » / « Erronées ») :
  - la réponse donnée et la réponse attendue, côte à côte ;
  - un **indice** si la réponse est « presque juste » (voir [section 3](#correction-des-réponses)) ;
  - **💬 Explication** : le raisonnement pas à pas menant à la bonne réponse
    (ouverte d'office pour les questions ratées) ;
  - **🎓 Pourquoi cette question?** : la notion évaluée, le piège classique et un lien vers la matière.

---

## 2. Les trois modes

| Mode | Comment on y accède | Questions posées | Compte dans le record et le graphique ? | Met à jour la maîtrise ? |
|---|---|---|---|---|
| **Questionnaire complet** | Bouton principal de l'accueil, ou « Nouvelle tentative complète » | Toutes les notions + les défis | ✅ Oui | ✅ Oui |
| **Notions ratées** | « Refaire les notions ratées » dans les résultats | Chaque notion ratée, **au complet**, avec de nouvelles variantes | ❌ Non | ✅ Oui |
| **Entraînement ciblé** | Encadré 🎯 de l'accueil, **après une 1ʳᵉ tentative complète** | Les notions choisies, **au moins 2 fois chacune**, en alternance | ❌ Non | ✅ Oui |

### Pourquoi l'entraînement ciblé n'est disponible qu'après une tentative complète

La tentative complète sert de **diagnostic** : elle permet de présélectionner les notions
à travailler. Sans elle, l'étudiant·e choisirait seul·e et aurait tendance à éviter ses
points faibles. L'encadré reste visible, avec un cadenas, pour donner envie de faire le
questionnaire complet.

### L'encadré d'entraînement ciblé

- Bouton **🏋️ Travailler mes N notions à revoir** (ou « ☑️ Choisir des notions » s'il n'y en a aucune).
- Deux colonnes :
  - **À revoir** (en-tête rouge) : les notions ratées ou jamais évaluées, **cochées d'office** ;
  - **Maîtrisées** (en-tête vert) : repliées après 3 notions (« ▾ Voir les N autres »).
- « Tout cocher / Tout décocher » par colonne.
- Un conseil qui s'adapte : par exemple, ajouter 1 ou 2 notions maîtrisées pour mieux mélanger.
- Le bouton de départ indique le nombre de questions : « 🎯 Commencer (8 questions) ».

---

## 3. Les règles de fonctionnement

### Tirage des variantes

Chaque question du fichier possède plusieurs **variantes** : même notion évaluée, code différent.
À chaque tentative, pour chaque question :

1. on tire `nombre` variantes **différentes** (1 par défaut) ;
2. on privilégie les variantes **les moins vues** jusqu'ici : à force de recommencer,
   l'étudiant·e finit par toutes les voir ;
3. on évite les variantes de la **tentative précédente**, quand il en reste assez.

### Ordre des questions

- **Questionnaire complet** : l'ordre du fichier, qui va des notions les plus simples
  aux plus complexes. Les copies supplémentaires d'une notion (`nombre` > 1) sont
  **réparties** plus loin dans le questionnaire, au lieu de se suivre.
  Exemple en R02 : les 3 questions sur les indices de liste tombent aux positions 9, 14 et 17.
- Les **défis** sont toujours **à la fin**.
- **Entraînement ciblé** : les notions sont **entrelacées**, et deux questions de suite
  ne portent jamais sur la même notion quand c'est évitable
  (ex. indices → trace → math → indices → append → …).

### Correction des réponses

- La comparaison ignore la casse, les espaces répétées (`2  5` = `2 5`), les espaces au début et à la
  fin de chaque ligne, un `.0` inutile (`5` = `5.0`) et accepte la virgule décimale (`2,5` = `2.5`). Une espace manquante
  (`25` pour `2 5`) reste une erreur, tout comme un retour à la ligne oublié.
  Avec `casse: true` sur une variante (questions sur `upper()`, `capitalize()`), la casse compte.
- `acceptees` permet d'accepter d'autres réponses pour une variante (rarement utile).
- Une réponse fausse mais « presque juste » reste **fausse**, mais affiche un indice ciblé :

| Erreur détectée | Indice affiché |
|---|---|
| Bonnes valeurs, mauvais changements de ligne | Chaque `print()` affiche sur sa propre ligne |
| Bonnes valeurs, mauvais espacement | Vérifiez les espaces dans les chaînes et entre les valeurs |
| Guillemets en trop | `print()` n'affiche pas les guillemets d'une chaîne |

### Maîtrise d'une notion

- Une notion est **maîtrisée** si elle a été réussie **à sa dernière apparition**, quel
  que soit le mode.
- Si elle est posée plusieurs fois dans une même tentative, il faut réussir **toutes** ses copies.
- Les **défis** ne comptent pas dans la maîtrise : ils combinent plusieurs notions, donc
  un échec ne dit pas laquelle est en cause.

### Score, record et progression

- Le score compte toutes les questions de la tentative, défis inclus.
- Le **record** et le **graphique de progression** n'utilisent que les tentatives complètes.
  Les tentatives partielles (notions ratées, entraînement ciblé) n'y entrent pas,
  sinon un 5 / 5 sur des notions faciles fausserait l'indicateur.
- Une tentative **abandonnée** n'est pas enregistrée.

### Sauvegarde dans le compte de l'étudiant·e (Firebase)

- Il faut être **connecté** : sans session, le questionnaire reste visible, mais flouté et
  inutilisable, sous une invitation à se connecter (`src/components/Progression`).
- Document Firestore : `progression/{uid}/questionnaires/{id du questionnaire}`, champ
  `donnees` = JSON de la sauvegarde (`lireSauvegarde` dans `correction.ts` le revalide à la lecture).
- Contenu : la tentative en cours (elle survit à un rafraîchissement de la page),
  l'historique des 30 dernières tentatives, le nombre de fois que chaque variante a été
  vue, et la maîtrise de chaque notion.
- Accès (`firestore.rules`, testé dans `firestore-tests/`) : l'étudiant·e, et en lecture seule
  les enseignant·e·s qui ont son groupe dans leur liste `groupes`.
- Envoi regroupé (800 ms après la dernière modification, immédiat si l'onglet est masqué).
- Si le questionnaire change au point de rendre la tentative en cours invalide (une
  question supprimée, une variante retirée…), cette tentative est simplement abandonnée.
  L'historique est conservé.
- Les anciennes sauvegardes du navigateur (`validation-connaissances:<id>`) sont effacées à la
  connexion, sans transfert.
- Version hors ligne du site : le questionnaire fonctionne sans session, mais rien n'est conservé.

### Accessibilité

- Si l'ordinateur est réglé pour **réduire les animations**, il n'y a ni confettis, ni
  glissements, ni compteur animé.
- La navigation au clavier fonctionne partout (`Tab`, `Entrée`). Les pastilles, la barre
  de progression et les confirmations ont des libellés pour les lecteurs d'écran.

---

## 4. Écrire le questionnaire d'une rencontre

Un questionnaire est un fichier TypeScript dans `src/data/validations/` (ex. `r03.ts`).
Le plus simple est de **copier un questionnaire existant** (ex. `r04.ts`) et de l'adapter.
Le fichier `commun.ts` fournit `l(...)` et les consignes habituelles (`CONSIGNES_SORTIE`).

### Structure

```ts
const questionnaire: Questionnaire = {
  id: "r03",                          // unique et stable : identifiant du document Firestore (lettres, chiffres, - et _)
  titre: "Rencontre 3 · Fonctions, portée et tuples",
  seuilReussite: 90,                  // % à partir duquel on considère la matière maîtrisée
  duree: "20 minutes +",              // facultatif : durée annoncée (sinon estimée)
  consignes: CONSIGNES_SORTIE,        // liste à puces en markdown (voir commun.ts)
  preambule: { titre: "...", code: `...` }, // facultatif : code commun à toutes les questions
  questions: [ /* ... */ ],
};
```

### Une question

```ts
{
  id: "indices-liste",                // stable : ne plus le changer une fois publié
  notion: "Indices positifs et négatifs d'une liste",
  lien: "?onglet=liste",              // onglet du cours (ou "/aidememoire/operateurs")
  justification: l("Vérifie que ...", "", "- ...", "Piège classique : ..."),
  nombre: 3,                          // optionnel : posée 3 fois par tentative
  defi: true,                         // optionnel : question qui combine plusieurs notions
  variantes: [
    {
      code: `
ma_liste = ["a", "b", "c"]
print(ma_liste[-1])
`,
      reponse: "c",                   // exactement ce qu'affiche la console
      explication: l("1. ...", "2. ..."),
    },
    // ... autres variantes
  ],
}
```

| Champ | Obligatoire | Rôle |
|---|---|---|
| `id` | ✅ | Identifiant stable (mémorise les variantes vues et la maîtrise) |
| `notion` | ✅ | Notion évaluée, en quelques mots. Pour un défi : « Liste + int() + f-string » |
| `justification` | ✅ | « Pourquoi cette question ? » : ce qu'elle vérifie et le piège classique |
| `variantes` | ✅ | Au moins une. Idéalement 4 ou plus (au moins 2 × `nombre`) |
| `lien` | — | Lien vers la matière à revoir |
| `enonce` | — | Remplace « Qu'affiche ce code dans la console ? » |
| `nombre` | — | Nombre de variantes posées par tentative (défaut : 1) |
| `defi` | — | Question intégratrice : placée à la fin, hors maîtrise et hors entraînement ciblé |

Le **préambule** sert quand toutes les questions utilisent le même code de départ (ex. en R11,
la fonction `obtenir_dataframe()`) : il est affiché replié au-dessus du code de chaque question,
et le script de vérification l'exécute avant le code de chaque variante.

Le préambule peut aussi contenir un **tableau** (`tableau: { expression, colonnes, lignes }`) :
le contenu des données est alors affiché en tableau, toujours visible au-dessus de l'énoncé,
et le code est replié dessous (« Voir le code qui crée ces données »). Les valeurs s'écrivent
**telles que Pandas les affiche** (`"20.0"`, `"NaN"`) ; les `NaN` apparaissent en rouge. Le script
de vérification évalue `expression` (ex. `"obtenir_dataframe()"`) avec Pandas et signale toute
différence entre le tableau et le vrai DataFrame. Exemple : `r11.ts`.

Une **variante** contient `code`, `reponse` et `explication`. Elle peut aussi avoir
`acceptees` (autres réponses valides) ou `enonce` (énoncé propre à la variante).

### Versions d'un questionnaire (mêmes données partout)

Quand toutes les questions portent sur les mêmes données (ex. R11), on remplace `preambule` par `versions`
(un préambule par version) et on marque chaque question `parVersion: true`. La variante n° i de chaque
question porte sur la version n° i ; une tentative utilise une seule version, puis en change à la suivante.

### Conseils de rédaction

- **Une question = une seule notion** (sauf les défis). C'est ce qui rend le diagnostic fiable.
- **Des variantes vraiment différentes** : changer les données (nombres, textes, listes de
  longueurs différentes), la mise en forme (variable intermédiaire ou non) et, si possible,
  le piège. Avec des variantes trop semblables, l'étudiant·e reconnaît le code et retient
  la réponse au lieu de raisonner.
- **Une explication par étape**, en nommant la notion utilisée à chaque étape.
- **Une ligne de réponse par ligne affichée** (`reponse: "5\n4"`) : des `print` simples, sans `end=" "`.
- Le code s'écrit **collé à la marge** dans le gabarit `` `...` `` : le premier et le dernier
  saut de ligne sont ignorés.
- `l(...)` joint des lignes de markdown, ce qui évite d'écrire des `\n`.

---

## 5. Vérifier et publier

1. **Vérifier les réponses avec Python.** Le script exécute le code de chaque variante et
   compare la sortie à `reponse`. Il vérifie aussi la structure : `id` uniques, `nombre`
   cohérent avec le nombre de variantes, codes identiques en double, etc.

   ```
   cd web
   node scripts/verifier-validations.js        # tous les questionnaires
   node scripts/verifier-validations.js r03    # un seul
   ```

   (Python doit être accessible via la commande `python`, ou la variable d'environnement `PYTHON`.
   R10 et R11 demandent aussi `numpy` et `pandas`.)

2. **Ajouter le composant dans la page de la rencontre**, dans l'onglet « 🏠 Activités à faire à la maison » :

   ```mdx
   import ValidationConnaissances from "@site/src/components/ValidationConnaissances";
   import validationR03 from "@site/src/data/validations/r03";

   <ValidationConnaissances questionnaire={validationR03} />
   ```

3. **Tester** avec `npm start`, puis faire une tentative complète.

> Corriger le texte d'une question ou d'une explication est sans risque. Changer l'`id`
> d'une question, ou retirer une variante, abandonne les tentatives en cours des étudiant·e·s.

---

## 6. Organisation du code

| Fichier | Contenu |
|---|---|
| `index.tsx` | L'interface : accueil, entraînement ciblé, questionnaire, résultats et correction |
| `correction.ts` | La logique, sans interface : correction et indices, tirage et ordre des variantes, entrelacement, sauvegarde |
| `types.ts` | Le format des questionnaires, commenté |
| `styles.module.css` | L'apparence (thèmes clair et sombre, animations) |
| `../../data/validations/rXX.ts` | Le contenu des questionnaires |
| `../../data/validations/commun.ts` | Éléments partagés : `l(...)` et les consignes habituelles |
| `../../../scripts/verifier-validations.js` | La vérification avec Python |

Quelques réglages, modifiables dans le code :

| Constante | Fichier | Valeur | Rôle |
|---|---|---|---|
| `MINIMUM_CIBLE` | `correction.ts` | 2 | Nombre minimal de fois qu'une notion est posée en entraînement ciblé |
| `SECONDES_PAR_QUESTION` | `index.tsx` | 40 | Sert à estimer la durée affichée sur l'accueil |
| `seuilReussite` | questionnaire | 90 | Seuil des confettis et du message de réussite |
| `duree` | questionnaire | « environ N min » (40 s par question) | Durée annoncée sur l'accueil (ex. `"20 minutes +"`) |

Le composant réutilise `QuestionText` du composant `Quiz` (le quiz en direct) pour
afficher le markdown et les blocs de code.

---

## 7. Limites connues et pistes

- **Pas encore de page de consultation pour l'enseignant·e.** Les règles permettent déjà à
  l'enseignant·e du groupe de lire (et de lister) les questionnaires d'un étudiant·e; reste à
  construire la page qui montrerait, par exemple, quelles notions résistent au groupe avant le cours.
- **La maîtrise ne retient que la dernière réponse** à chaque notion. Conserver les
  3 dernières permettrait d'afficher une tendance (✗ ✗ ✓), une idée évoquée lors de la
  conception de l'entraînement ciblé.
- **Rien n'empêche de consulter le code dans PyCharm.** Le questionnaire est formatif ;
  les consignes demandent de répondre sans outil, comme en classe.

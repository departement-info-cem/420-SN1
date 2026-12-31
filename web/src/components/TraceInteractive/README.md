# TraceInteractive — trace d'exécution interactive

Composant qui permet à l'étudiant·e de compléter un **tableau de trace d'exécution** directement
dans le site, de le faire corriger, puis de **lancer le code** pour voir l'exécution pas à pas
pendant que son tableau est corrigé au fur et à mesure.

- La correction et l'exécution se font dans le navigateur. La trace en cours et l'historique sont
  enregistrés dans le compte du cours (Firebase) : `progression/{uid}/traces/{id de la trace}`,
  champ `donnees` = JSON de la sauvegarde, revalidé par `lireSauvegarde` (`correction.ts`).
  Il faut être **connecté** : les traces viennent de Firestore; sans session, il n'y a qu'une invitation à se connecter (`src/components/Progression`). Accès : l'étudiant·e, et en lecture
  seule les enseignant·e·s qui ont son groupe dans leur liste `groupes` (`firestore.rules`, testé dans
  `firestore-tests/`). Les anciennes sauvegardes du navigateur sont effacées à la connexion.
  La version hors ligne du site ne contient pas les traces.
- Les conventions sont celles de la recette [Produire une trace](/recettes/produire-une-trace)
  et des solutionnaires PDF (cases barrées, ligne d'appel notée deux fois, etc.).
- Rencontres déjà couvertes (activités à faire à la maison) : **R01** (plus l'exemple de l'onglet Variables), **R02** (plus l'exercice
  de l'onglet Trace), **R03**, **R04** et **R05**.
  Les solutionnaires PDF de ces traces restent sur le site (`static/pdf`), mais ne sont plus liés dans les pages :
  la correction se fait dans le composant.

---

## 1. Le parcours de l'étudiant·e

```mermaid
flowchart LR
    E[Édition du tableau] -->|Valider ma trace| B[Bilan /2]
    B -->|Lancer le code pas à pas| L[Exécution + correction progressive]
    B -->|Modifier ma trace| E
    B -->|Recommencer à zéro| E
```

### Édition

- Le tableau reproduit la feuille de trace : `# ligne`, `contexte`, **Portées et variables**, `affichage`.
- **Les colonnes de variables sont construites par l'étudiant·e**, comme sur papier : nom de chaque
  portée (`globale` ou nom de fonction) et, dessous, une colonne par variable (paramètres compris).
  `＋ var`, au bout des variables d'une portée, ajoute une colonne, <kbd>Entrée</kbd> dans un nom de variable en crée
  une juste après, `＋ Portée` ajoute une portée (masqué quand `globale` et toutes les fonctions du code y sont), `✕` supprime (confirmation si la colonne contient des
  valeurs).
  Les valeurs sont rattachées à la colonne : ajouter, retirer ou renommer une colonne ne les déplace pas.
- **Contexte, portée et variable : choix fermé.** On choisit dans la liste (clic, bouton ▾ ou <kbd>Alt</kbd>+<kbd>↓</kbd>,
  qui montre tous les choix) ou on tape pour la filtrer (<kbd>↑</kbd> <kbd>↓</kbd>, <kbd>Entrée</kbd>, <kbd>Échap</kbd>).
  Un caractère qui ne mène à aucun choix est refusé; en quittant la case, un nom incomplet est complété s'il ne reste
  qu'un choix, sinon annulé. Les choix viennent **du code** (`noms.ts`), jamais de la solution (absente du navigateur
  pendant une évaluation) : `globale` et les fonctions, puis les variables de la portée choisie. Un nom déjà utilisé par
  une autre portée ou une autre colonne n'est plus proposé, et `＋ var` disparaît quand toutes les variables y sont.
- **Colonne sans nom = cases verrouillées** : un clic amène dans l'en-tête à remplir (« Nom requis »). Un nom qui n'existe
  pas dans la portée (portée changée après coup, ancienne sauvegarde) est signalé « N'existe pas ici ».
  Si le nom est effacé après coup, les valeurs restent visibles et l'en-tête est signalé.
- **Cliquer sur une ligne du code** l'ajoute à la trace (remplit `# ligne` de la ligne active,
  sinon crée une nouvelle ligne). Le nombre d'utilisations de chaque ligne s'affiche (`×2`).
- **Recopier la ligne précédente** (activé par défaut) : une nouvelle ligne reprend le contexte et
  les valeurs de la précédente, comme on le fait sur papier. Bouton `⇣` par ligne pour recopier la
  ligne du dessus.
- Une variable laissée vide apparaît **barrée** (variable inexistante ou inaccessible).
- Une valeur différente de la ligne précédente s'affiche **en vert**, comme sur les solutionnaires.
- Clavier : <kbd>Entrée</kbd> ligne suivante (en crée une au besoin), <kbd>Maj</kbd>+<kbd>Entrée</kbd>
  et <kbd>↑</kbd> <kbd>↓</kbd> pour naviguer.
- **💡 Coup de pouce** : nombre de colonnes de variables, nombre de lignes de la trace, sortie complète du programme
  (chaque indice consulté est noté dans le bilan).
- **⛶ Plein écran** : code et tableau côte à côte.
- **Copier le code** : au survol du code, un bouton (le même que sur les blocs de code du site) copie le
  programme, par exemple pour le tester dans PyCharm.

### Guide pas à pas (au besoin)

- Bouton **Me guider pas à pas** (grande carte orange tant que le tableau est vide, discrète ensuite), offert là où la page le demande (`guide`, voir section 3) : une flèche et une bulle montrent
  le **prochain geste** (nommer une colonne, cliquer sur une ligne du code, écrire une valeur, valider). C'est toujours
  l'étudiant·e qui le fait; rien n'est rempli ni bloqué.
- L'étape est déduite de l'état du tableau (`prochaineEtape`, `etapesGuide.ts`) : on peut ouvrir ou fermer le guide en tout temps,
  et il revient de lui-même sur une case effacée ou erronée.
- Aide graduée : consigne, puis « 💡 Un indice », puis « Voir la réponse ». Seules les **réponses** consultées comptent dans les indices du bilan.
- Couvre les séquences, les **appels de fonctions**, les **conditions** (`if`/`elif`/`else`) et les **boucles** (`while`, `for`).
  Pas `try`, `raise`, `match`, `with`, les classes : le bouton n'apparaît pas (`guideOffert`). La récursivité et `+=` n'ont pas d'explication adaptée.

### Bilan

- **Score sur 2** : 1 point pour la colonne `# ligne`, 1 point pour tout le reste (avec seuil, voir section 2).
  Le bilan affiche le nombre et le pourcentage de cases exactes, ainsi que le barème appliqué.
- Détail par colonne (colonnes de variables trouvées, contexte, chaque portée, affichage), écart avec la tentative précédente,
  historique des tentatives, record.
- **🔎 Ce qu'il faut revoir** : rappels ciblés selon les erreurs détectées (variables oubliées ou
  en trop, nom de portée inconnu, ligne `def` notée,
  ligne de l'appel ou retour oubliés, ordre des arguments, valeurs hors portée, valeurs non
  recopiées, contexte, affichage avec guillemets…).

### Exécution pas à pas

- Dès la validation, le tableau est **entièrement corrigé** (erreurs visibles tout de suite, frise des étapes
  colorée). « ▶ Lancer » rejoue ensuite l'exécution depuis le début, ligne par ligne.
- Une ligne `def` notée est surlignée normalement et expliquée (« acceptée sans pénalité »); une ligne en trop
  ou déplacée est surlignée en rouge.
- La ligne exécutée est surlignée (flèche ➜, la ligne précédente reste légèrement marquée).
- Le tableau se corrige ligne par ligne : ✓ exact (vert), ~~votre réponse~~ → bonne réponse,
  lignes **oubliées** et **en trop** signalées. Les lignes à venir restent grisées.
- Les **colonnes oubliées** sont ajoutées au tableau corrigé (en-tête « oubliée », cases hachurées où
  la bonne valeur apparaît au fil de l'exécution); les **colonnes en trop** sont barrées (« en trop »).
- Bulle d'explication de chaque étape (rédigée dans les données), variables modifiées, appel/retour.
- **Pile d'appels** (déduite du contexte) et **console** qui se remplit.
- Commandes : lecture/pause, étape précédente/suivante, début/fin, 3 vitesses, frise des étapes
  colorée (cliquable), « Afficher seulement la solution ».
  Clavier : <kbd>Espace</kbd>, <kbd>←</kbd> <kbd>→</kbd>, <kbd>Origine</kbd> <kbd>Fin</kbd>.
- Sur un grand écran, « Lancer le code » passe en plein écran pour tout voir en même temps.

---

## 2. Correction

- Les **colonnes** saisies sont appariées à celles de la solution par portée et nom de variable
  (l'ordre des colonnes dans une portée n'a pas d'importance; `Global`, `f()` acceptés pour les portées).
- Les lignes saisies sont **alignées** sur la solution (programmation dynamique) : une ligne oubliée
  ou ajoutée ne décale pas la correction de toutes les suivantes.
- `# ligne` : **1 point moins une pénalité par erreur**, minimum 0 :

  | Erreur | Pénalité par défaut |
  | --- | --- |
  | Ligne oubliée (étape exécutée absente) | −0,2 |
  | Ligne en trop (ne correspond à aucune étape) | −0,2 |
  | Ligne mal placée (mauvais numéro à cet endroit, ou ligne **déplacée**) | −0,3 |

  - Une ligne **déplacée** (une ligne en trop et une ligne oubliée portant le même numéro, ex. deux lignes
    inversées) compte pour **une** ligne mal placée. Ses valeurs sont corrigées une seule fois, par rapport à
    sa vraie étape; le tableau corrigé montre « déplacée » à sa position et à sa vraie place.
  - Les lignes **`def`** (et `class`, décorateurs) notées sont **acceptées sans pénalité** : elles ne sont ni
    alignées ni corrigées, et apparaissent « def ✓ » dans le tableau corrigé.
  - Réglable par trace : `penalites: { oubliee: 0.2, enTrop: 0.2, malPlacee: 0.3 }` (valeurs absentes = défaut).
  - Le bilan détaille les erreurs et leur coût, ex. « 1 ligne oubliée (−0,2) · 1 ligne mal placée (−0,3) ».
- Reste : correction **« information nouvelle + erreur reportée »**. Pour chaque case de chaque ligne :

  | Type de case | Effet |
  | --- | --- |
  | **Nouvelle** : valeur créée ou modifiée, variable qui **disparaît** ou devient inaccessible (à barrer), contexte qui change, affichage | Corrigée selon la solution : exacte → rapporte; fausse → coûte |
  | **Recopiée** (rien ne change), exacte | Ne compte pas (vert pâle « exacte, recopiée ») |
  | **Recopiée**, fausse (vide alors que la variable existe, valeur alors qu'elle devrait être barrée, valeur erronée) | Coûte |
  | **Erreur reportée** : valeur de variable fausse, mais identique à celle de la ligne précédente de l'étudiant·e | Ne coûte pas : l'erreur a déjà été comptée là où elle est apparue (orange) |
  | **En-tête de colonne de variable** | Trouvée → rapporte; oubliée ou en trop → coûte |

  - L'erreur reportée ne vaut que pour les **valeurs de variables** (données calculées qui se propagent) : un
    contexte ou un affichage faux coûte à chaque ligne. Une case recopiée **vide** n'est jamais « reportée » :
    ne pas recopier les valeurs coûte.
  - **Ligne oubliée** : déjà pénalisée à `# ligne`; seules ses cases nouvelles comptent (ex. : dernier test d'un
    `while` → aucune case; affectation oubliée → la case de la nouvelle valeur). Ses valeurs recopiées
    apparaissent en repère (italique).
  - **Ligne en trop** : comparée à l'état de la dernière étape atteinte, comme des cases recopiées (une ligne
    qui répète l'état ne coûte que sa pénalité à `# ligne`).
  - **Colonne oubliée** : son en-tête et ses cases nouvelles comptent; ses cases recopiées non.
  - Proportion = informations exactes ÷ (informations nouvelles + en-têtes + erreurs de recopie), puis **seuil** :
    `points = (proportion − seuil) ÷ (1 − seuil)`, minimum 0. Seuil par défaut : **50 %** (100 % → 1;
    90 % → 0,8; 75 % → 0,5; 50 % ou moins → 0). Réglable par trace avec `seuil` (en %); `seuil: 0` donne la proportion brute.
  - Exemples sur la trace 1 de R03 (seuil 50 %) : ordre des arguments inversé et propagé → 0,62 (5 erreurs,
    7 reportées); locales non effacées après le retour → 0,69; `x = x - 3` oublié → 0,85; contexte toujours
    `globale` → 0,79; valeurs non recopiées (seulement ce qui change) → 0; colonne `z` locale oubliée → 0,84.
- Tolérances : `global`/`Globale`/`globale`, `f()` pour `f`, guillemets facultatifs pour une chaîne,
  espaces autour des virgules ignorés, `/`, `-` ou `∅` acceptés pour une case barrée.
  `4`, `4.0` et `4.00` sont équivalents (aussi dans une liste, un tuple ou l'affichage), mais pas `'4'` et `'4.0'`
  (des chaînes). Sinon, l'affichage doit être exact.

---

## 3. Ajouter ou modifier une trace

Espace enseignant › Contenu du cours › **Traces** (`src/components/EditeurTraces`) :

- On écrit le code; Python calcule la solution dans le navigateur (`scripts/trace_python.py`, le même traceur que pour les
  exemples). L'enregistrement est bloqué si le programme échoue, utilise `input()` ou contient une variable impossible à choisir.
- L'explication de chaque étape se rédige dans l'éditeur. Sans texte, l'étudiant·e voit l'explication automatique
  (`explications.ts`). Si le code change, chaque explication suit son étape; elle est marquée « à relire » si l'étape n'est plus la même.
- « Enregistrer » met la modification en ligne tout de suite, pour tous les groupes (document Firestore `tracesCours/rXX`,
  un JSON par rencontre, format dans `cours.ts`). Ni brouillon ni historique : « Exporter en JSON » garde une copie.
- Une trace enregistrée est **retirée**, jamais effacée : le travail des étudiant·es est rangé sous son `id`.
- Si un·e collègue a enregistré entre-temps, l'enregistrement est refusé.
- **Il n'y a pas d'autre copie** : le site ne contient plus les traces. Les versions d'origine restent dans l'historique Git
  (`web/src/data/traces/`, jusqu'au commit `04073c8`).
- Les règles Firestore (`firestore.rules`) doivent être déployées : sans elles, aucune trace ne s'affiche.
- Une trace commencée avant une modification du code est corrigée avec le nouveau code.

### Afficher les traces dans une page

```mdx
import TracesDuCours from "@site/src/components/TraceInteractive/TracesDuCours";

<TracesDuCours rencontre={3} />
<TracesDuCours rencontre={1} id="r01-trace-variables-varient" guide />
```

Avec `guide` : le guide pas à pas est offert (s'il couvre la trace). Sans `id` : les activités à faire à la maison, dans l'ordre de l'éditeur. Avec `id` : une trace placée ailleurs dans la page
(`page: true` dans ses données, pour qu'elle ne soit pas montrée deux fois). Nouvelle rencontre : l'ajouter à
`RENCONTRES_TRACES` (`Notions/sources.ts`), créer son document (`{"id":"r09","traces":[]}`) et placer le composant dans la page.

`valeurs` donne, par portée, les valeurs **après** la ligne (`null` ou absente = case barrée); les chaînes s'écrivent comme
Python les représente (`"'allo'"`).

### Conventions appliquées par le traceur

| Situation | Convention |
| --- | --- |
| `def`, `class`, décorateurs, `import` | non notés dans la solution (si l'étudiant·e les note : acceptés sans pénalité, étiquette « def ✓ » ou « import ✓ ») |
| Ligne qui appelle une fonction | notée avant l'appel (valeurs avant l'affectation), puis **de nouveau** au retour |
| Appel « seul » (`f(100)`) | pas de deuxième ligne au retour (il ne reste rien à faire), comme l'exemple de la recette ; avec « Noter de nouveau la ligne d'un appel seul » (`retourApresAppelSeul`), la ligne est notée une deuxième fois, comme le débogueur et les solutionnaires de R04 |
| Variables d'une autre fonction (même en attente dans la pile) | barrées |
| `for` / `while` | la ligne de la boucle est notée à chaque test, y compris le dernier (sortie) |
| `if` / `elif` | notés; `else` n'est pas noté |

---

## 4. Organisation du code

| Fichier | Rôle |
| --- | --- |
| `index.tsx` | Composant : en-tête, édition, bilan, lecteur pas à pas |
| `evaluation.tsx` | La trace dans une évaluation (`src/components/Evaluations`) : `TraceASaisir` (même tableau, sans coup de pouce ni validation : la solution n'est pas dans le navigateur) et `TraceCorrigee` (correction ramenée aux points de l'élément, sans pile d'appels ni nouvelle tentative; explications d'étapes générées si le corrigé n'en a pas) |
| `partage.tsx` | Panneau de code, bouton Copier, liste des changements, vitesses : partagés avec l'exécution pas à pas des exemples (`src/components/ExecutionPasAPas`) |
| `correction.ts` | Normalisation, alignement, score, diagnostics, pile d'appels, sauvegarde |
| `noms.ts` | Portées et variables qui existent dans le code (choix offerts); testé par `noms.test.mjs` |
| `etapesGuide.ts`, `Guide.tsx`, `guide.module.css` | Guide pas à pas : prochain geste (testé par `etapesGuide.test.mjs`), bulle et flèche |
| `exemples.ts`, `TraceExemple.tsx` | Exemples de l'onglet Variables de R01, des onglets Trace de R03 à R05 et de la recette, dont la solution est publique (donc dans le site) : `ResultatTrace` (tableau attendu, même apparence que le tableau à remplir) et `TraceExemple` (à refaire avec le guide). `exemples.test.mjs` compare le code à celui de la page et la solution à celle de Python |
| `types.ts` | Format des données |
| `styles.module.css` | Style (palette du questionnaire `ValidationConnaissances`, requêtes de conteneur) |
| `scripts/trace_python.py` | Traceur Python (conventions du cours), aussi utilisé dans le navigateur (Pyodide) pour exécuter les exemples du site |
| `cours.ts`, `version.ts`, `TracesDuCours.tsx` | Les traces d'une rencontre : format, lecture dans Firestore (gardée 10 minutes), affichage dans les pages |
| `explications.ts` | Explication automatique d'une étape qui n'en a pas |
| `../EditeurTraces/` | L'éditeur : `brouillon.ts` (logique testée), `Editeur.tsx`, `Liste.tsx`, `Apercu.tsx` |

## 5. Limites connues et pistes

- Un affichage sur plusieurs lignes dans une même ligne de trace n'est pas encore géré en saisie
  (un seul champ texte).

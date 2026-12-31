# Exécution pas à pas des exemples

Les exemples Python du site peuvent être **exécutés pas à pas**, directement dans le navigateur. Au survol du code,
un bouton **▶ Exécuter pas à pas** ouvre un panneau sous le bloc :

- la ligne en cours est surlignée (flèche), la précédente est marquée;
- le **tableau de trace** se remplit ligne par ligne, avec les mêmes conventions que les exercices de trace
  (voir `src/components/TraceInteractive/README.md`);
- la **console** affiche les `print` au moment où ils s'exécutent, et les erreurs (traceback);
- une **bulle** explique chaque étape (générée automatiquement) : condition vraie ou fausse avec les valeurs
  substituées (`age >= 18` → `20 >= 18`), tour de boucle, appel de fonction et paramètres reçus, valeur renvoyée,
  `break`, `continue`, variables créées ou modifiées, erreur;
- lecture / pause, pas à pas (← →), trois vitesses, ligne du temps cliquable, pile d'appels, plein écran;
- **✏️ Modifier** : l'étudiant·e change le code (ex. `age = 15` au lieu de `age = 18`) et l'exécute de nouveau
  (bouton **▶ Exécuter** ou <kbd>Ctrl</kbd>+<kbd>Entrée</kbd>; <kbd>Tab</kbd> indente de 4 espaces, <kbd>Échap</kbd> annule).
  Une note rappelle que l'exécution montre sa version, avec un lien pour revenir au code original.
  La modification n'est pas sauvegardée : en fermant le panneau, on retrouve l'exemple d'origine.

## Rendre un exemple exécutable

Ajouter `executable` sur la ligne d'ouverture du bloc de code (fichiers `.md` et `.mdx`) :

````md
```python showLineNumbers executable
age = 20
if age >= 18:
    print("Vous êtes majeur.")
```
````

Options, sur la même ligne :

| Option | Effet |
| --- | --- |
| `entrees="20\|Alice"` | Valeurs données d'avance aux `input()`, séparées par `\|`. Sans cette option, le programme demande chaque valeur dans la console (l'étudiant·e la tape, puis l'exécution continue). |
| `retour-appels-seuls` | La ligne d'un appel de fonction « seul » (ex. `saluer("Ana")`) est notée de nouveau au retour, comme le débogueur. |
| `direct` | **Exécution directe**, sans trace : bouton **▶ Exécuter** au lieu du pas à pas (voir plus bas). |
| `direct pas-a-pas` | Les **deux** boutons, **▶ Pas à pas** et **▶ Exécuter**, quand les deux modes ont du sens. |
| `fichiers="/ressources/csv/a.csv"` | (mode direct) Fichiers du site copiés à côté du programme avant l'exécution, pour `pd.read_csv("a.csv")`. Plusieurs : séparés par `|`. |

À marquer : les programmes **complets** (qui s'exécutent seuls). Les exemples dont l'erreur est voulue
(`# ❌ SyntaxError…`, `raise ValueError`) sont intéressants aussi : l'erreur s'affiche à la bonne ligne.
À éviter : les fragments qui utilisent des variables définies ailleurs (ils provoquent un `NameError`) et les
blocs qui ne contiennent que des `def` (rien ne s'exécute).

Pour repérer les blocs d'une page qui s'exécutent sans erreur, on peut exécuter chaque bloc avec la fonction
`tracer()` de `scripts/trace_python.py`.

Exemples déjà marqués : R01 (24), R02 (40), R03 (33), R04 (46), R05 (50), R09 (29), R10 (7). Ont été laissés de côté :
- les blocs des onglets d'activités (« en classe », « à la maison », traces, exercices supplémentaires) : ce sont des
  exercices, l'exécution donnerait la réponse;
- les exemples pandas (R11) : un DataFrame ne s'affiche pas bien dans une case du tableau de trace;
- les blocs qui utilisent des fichiers, `matplotlib`, `random`, `time`, `os`… (résultat non reproductible ou
  impossible dans le navigateur), et les fragments qui dépendent de variables définies ailleurs.

Le composant accepte aussi `prealable` : du code exécuté avant le programme, sans être montré ni tracé (contrôles sur
pandas, après la soumission : voir `src/components/Evaluations`). Un DataFrame est noté par ses dimensions dans la trace.
`sansPile` retire la pile d'appels : la console prend toute la largeur (évaluations).

## Exécution directe (`direct`) : console et graphiques

Pour les simulations, les calculs NumPy et les graphiques, la trace pas à pas ne convient pas (des milliers de tours,
des tableaux trop gros pour une case) et ne montre pas les figures. Avec `direct`, le programme s'exécute **d'un coup** :

- la **console** affiche tout ce que le programme écrit (`print`, avertissements, erreur avec sa ligne);
- les **graphiques Matplotlib** s'affichent au-dessus de la console : chaque `plt.show()` capture les figures ouvertes (en PNG),
  et les figures encore ouvertes à la fin sont capturées aussi;
- **✏️ Modifier** fonctionne comme en pas à pas : on change un paramètre (`k`, le pas de temps, `n`…), puis on relance;
- **↻** relance le programme (les valeurs aléatoires changent);
- `input()` : les valeurs de `entrees="…"`, sinon un champ dans la console (le programme est relancé avec la valeur).
- **extraits sans import** : un extrait qui utilise `np.`, `pd.` ou `plt.` sans les importer (comme dans la suite d'un
  onglet) reçoit d'office `import numpy as np` (ou pandas, ou matplotlib); une note le signale au-dessus de la console;
- **Pandas** affiche toutes les colonnes (sinon la console du navigateur, de 80 colonnes, les couperait avec `...`);
- **fichiers de données** : `fichiers="/ressources/csv/elements.csv"` copie le fichier du site à côté du programme.

:::warning Versions du navigateur (Pyodide 0.28)
Python 3.13, **NumPy 2.2**, **pandas 2.3**, **Matplotlib 3.8**, en **32 bits** : les entiers NumPy y sont `int32`
(et non `int64` comme dans PyCharm), et pandas 2.3 affiche `object`/`None` là où pandas 3 affiche `str`/`NaN`.
N'activez `direct` que sur un exemple dont la sortie est **identique** à celle de PyCharm (pas de `dtype` entier
affiché, pas de texte manquant). `plt.boxplot(tick_labels=…)` est traduit pour Matplotlib 3.8.
:::

````md
```python showLineNumbers executable direct
import matplotlib.pyplot as plt
...
plt.show()
```
````

Quand choisir quoi :

| Exemple | Option |
| --- | --- |
| Petit programme dont on veut suivre l'exécution ligne par ligne | `executable` (pas à pas) |
| Simulation, gros calcul NumPy, graphique Matplotlib | `executable direct` |
| Boucle courte qui produit aussi un graphique (ex. le café qui refroidit, R10) | `executable direct pas-a-pas` (les deux) |

Exemples déjà marqués : R09 (Matplotlib), R10 (NumPy, NumPy et Matplotlib, Simulation) et R11 (quelques exemples
Pandas complets). Les exemples écartés l'ont été parce que la sortie diffère dans le navigateur (`int32`, pandas 2.3).

Fichiers : `ExecutionDirecte.tsx` (le panneau) et `executerDirect()` dans `moteur.ts` (même Web Worker et même
Pyodide que le pas à pas). Délais : 90 s pour charger Python et les bibliothèques (Matplotlib est plus long la
première fois), puis 20 s d'exécution; la console est tronquée au-delà de 100 000 caractères.

## Fonctionnement

| Fichier | Rôle |
| --- | --- |
| `src/theme/CodeBlock/index.tsx` | Enveloppe le bloc de code de Docusaurus : bouton au survol pour les blocs `python … executable`; le panneau n'est chargé qu'au clic (`React.lazy`). |
| `moteur.ts` | Exécute Python avec **Pyodide** (CPython en WebAssembly, chargé depuis le CDN jsDelivr au premier clic, environ 10 Mo, ensuite en cache), dans un **Web Worker**. |
| `scripts/trace_python.py` | Le traceur : importé tel quel dans le navigateur. Le **même** script calcule la solution des traces dans les éditeurs (`Evaluations/traceAuto.ts`). |
| `trace.ts` | Transforme la trace brute en étapes (colonnes, pile d'appels, valeurs modifiées) et génère les explications. |
| `index.tsx` | Le panneau : reprend le lecteur et les styles de la trace interactive (`TraceInteractive/partage.tsx`, `TraceInteractive/styles.module.css`). |
| `collage.ts` | Nettoie le code collé ou tapé dans les boîtes « ✏️ Modifier » (aussi utilisé par `TentativeExercice`) : sauts de ligne Unicode (U+2028…), espaces insécables et caractères invisibles, fréquents dans le code copié d'une page web. Sans ça, les numéros de ligne se décalaient et Python refusait le code (« invalid non-printable character »). |

Garde-fous :

- **Boucle infinie** : arrêt après 400 lignes de trace (`MAX_ETAPES`), avec un message.
- **Calcul trop long** (sans lignes de trace, ex. un très gros calcul) : le worker est arrêté après 10 secondes.
- **Erreur de syntaxe** : aucune ligne n'est exécutée; la ligne fautive est marquée et le message s'affiche.
- **Modules** : la bibliothèque standard fonctionne (`math`, `random`…); `numpy`, `pandas`… sont téléchargés au besoin.
- **Version hors-ligne** (`npm run offline`, examens) : le bouton n'apparaît pas (`customFields.horsLigne`).
- **Sans Internet** : Pyodide ne peut pas être chargé; le panneau l'indique et propose de réessayer.

Version de Pyodide : `VERSION_PYODIDE` dans `moteur.ts`.

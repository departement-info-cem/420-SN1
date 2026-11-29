import type { TraceExercice } from "@site/src/components/TraceInteractive/types";

/**
 * Traces d'exécution interactives — Rencontre 4 (activités à faire à la maison).
 *
 * Les solutions sont vérifiées en exécutant le code avec Python :
 *     node scripts/verifier-traces.js r04
 */

export const traceAndOr: TraceExercice = {
  id: "r04-trace-and-or",
  titre: "Exercice - Trace avec opérateurs and et or",
  notions: ["and / or", "Comparaisons", "Parenthèses", "if"],
  retourApresAppelSeul: true,
  code: `
def mystere(x, y, z):
    if (x >= 5 or y < 15) and z >= 10:
        print("Cas 1")
    if (x >= 5 and y < 15) or z >= 10:
        print("Cas 2")


mystere(0, 15, 15)
mystere(5, 10, 15)
`,
  portees: [{ nom: "mystere", variables: ["x", "y", "z"] }],
  etapes: [
    {
      ligne: 8,
      contexte: "globale",
      valeurs: {},
      explication:
        "Le `def` ne fait que définir la fonction : l'exécution commence à la ligne 8, qui **appelle** `mystere`. Aucune variable globale n'existe.",
    },
    {
      ligne: 2,
      contexte: "mystere",
      valeurs: { mystere: ["0", "15", "15"] },
      explication:
        "Les paramètres reçoivent `x = 0`, `y = 15`, `z = 15`. Parenthèses d'abord : `0 >= 5` est faux **ou** `15 < 15` est faux → `False`. Puis `False and ...` → `False` : on saute la ligne 3.",
    },
    {
      ligne: 4,
      contexte: "mystere",
      valeurs: { mystere: ["0", "15", "15"] },
      explication:
        "`(0 >= 5 and 15 < 15)` → `False`, mais `z >= 10` (15 ≥ 10) est vrai : `False or True` → `True`. On entre dans le `if`.",
    },
    {
      ligne: 5,
      contexte: "mystere",
      valeurs: { mystere: ["0", "15", "15"] },
      affichage: "Cas 2",
      explication: "Affichage de `Cas 2`. C'est la dernière ligne de la fonction : elle se termine.",
    },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: {},
      explication:
        "Retour à la ligne de l'appel, notée une **deuxième fois** comme le fait le débogueur. Les paramètres de `mystere` n'existent plus (cases barrées).",
    },
    {
      ligne: 9,
      contexte: "globale",
      valeurs: {},
      explication: "Deuxième appel de `mystere`, avec d'autres arguments.",
    },
    {
      ligne: 2,
      contexte: "mystere",
      valeurs: { mystere: ["5", "10", "15"] },
      explication:
        "Nouvel appel : `x = 5`, `y = 10`, `z = 15`. `(5 >= 5 or ...)` → `True` (un seul vrai suffit avec `or`), et `15 >= 10` → `True` : `True and True` → `True`.",
    },
    {
      ligne: 3,
      contexte: "mystere",
      valeurs: { mystere: ["5", "10", "15"] },
      affichage: "Cas 1",
      explication: "Affichage de `Cas 1`.",
    },
    {
      ligne: 4,
      contexte: "mystere",
      valeurs: { mystere: ["5", "10", "15"] },
      explication:
        "Le 2ᵉ `if` est **indépendant** du premier : il est testé lui aussi. `(5 >= 5 and 10 < 15)` → `True` : `True or ...` → `True`.",
    },
    {
      ligne: 5,
      contexte: "mystere",
      valeurs: { mystere: ["5", "10", "15"] },
      affichage: "Cas 2",
      explication: "Affichage de `Cas 2`, puis la fonction se termine.",
    },
    {
      ligne: 9,
      contexte: "globale",
      valeurs: {},
      explication: "Retour à la ligne 9, notée une deuxième fois. Le programme est terminé.",
    },
  ],
};

export const traceIfElif: TraceExercice = {
  id: "r04-trace-if-elif-elif",
  titre: "Exercice - Trace avec if/elif/elif",
  notions: ["if / elif", "Conditions imbriquées", "% et //"],
  retourApresAppelSeul: true,
  code: `
def mystere(n):
    if n % 2 == 0:
        print("!")
    elif n >= 10:
        print("E")
        if n // 10 == 5:
            print("X")
        print("P")
    elif n >= 20:
        print("F")

mystere(55)
print("33!")
`,
  portees: [{ nom: "mystere", variables: ["n"] }],
  etapes: [
    {
      ligne: 12,
      contexte: "globale",
      valeurs: {},
      explication: "L'exécution commence à la ligne 12, qui appelle `mystere(55)`.",
    },
    {
      ligne: 2,
      contexte: "mystere",
      valeurs: { mystere: ["55"] },
      explication: "`n` reçoit `55`. `55 % 2` → `1` (55 est impair) : `1 == 0` est faux, on passe au `elif`.",
    },
    {
      ligne: 4,
      contexte: "mystere",
      valeurs: { mystere: ["55"] },
      explication: "`55 >= 10` est vrai : on entre dans ce bloc.",
    },
    {
      ligne: 5,
      contexte: "mystere",
      valeurs: { mystere: ["55"] },
      affichage: "E",
      explication: "Affichage de `E`.",
    },
    {
      ligne: 6,
      contexte: "mystere",
      valeurs: { mystere: ["55"] },
      explication: "Condition **imbriquée** : `55 // 10` → `5` (division entière), et `5 == 5` est vrai.",
    },
    {
      ligne: 7,
      contexte: "mystere",
      valeurs: { mystere: ["55"] },
      affichage: "X",
      explication: "Affichage de `X`.",
    },
    {
      ligne: 8,
      contexte: "mystere",
      valeurs: { mystere: ["55"] },
      affichage: "P",
      explication:
        "Ligne 8 est au niveau du `elif` de la ligne 4 (hors du `if` imbriqué) : elle s'exécute. Affichage de `P`. Le dernier `elif` (ligne 9) n'est **pas testé** : une branche a déjà été choisie, même si `55 >= 20` serait vrai.",
    },
    {
      ligne: 12,
      contexte: "globale",
      valeurs: {},
      explication: "Retour à la ligne de l'appel, notée une deuxième fois comme le fait le débogueur.",
    },
    {
      ligne: 13,
      contexte: "globale",
      valeurs: {},
      affichage: "33!",
      explication: "Affichage de `33!`.",
    },
  ],
};

export const traceWhile: TraceExercice = {
  id: "r04-trace-while",
  titre: "Exercice - Trace while",
  notions: ["while", "Condition d'arrêt", "+="],
  code: `
mystere = 1
while mystere < 4:
    mystere += mystere
    print(mystere)
print("FIN DU PROGRAMME")
`,
  portees: [{ nom: "globale", variables: ["mystere"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["1"] }, explication: "Création de `mystere` avec la valeur `1`." },
    {
      ligne: 2,
      contexte: "globale",
      valeurs: { globale: ["1"] },
      explication: "Test de la boucle : `1 < 4` est vrai, on entre dans la boucle. La ligne du `while` est notée **à chaque test**.",
    },
    {
      ligne: 3,
      contexte: "globale",
      valeurs: { globale: ["2"] },
      explication: "`mystere += mystere` signifie `mystere = mystere + mystere` : 1 + 1 → `2`.",
    },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["2"] }, affichage: "2", explication: "Affichage de `2`." },
    {
      ligne: 2,
      contexte: "globale",
      valeurs: { globale: ["2"] },
      explication: "Retour au `while` : `2 < 4` est vrai, on recommence.",
    },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["4"] }, explication: "2 + 2 → `4`." },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["4"] }, affichage: "4", explication: "Affichage de `4`." },
    {
      ligne: 2,
      contexte: "globale",
      valeurs: { globale: ["4"] },
      explication: "`4 < 4` est **faux** : la boucle s'arrête. Ce dernier test est quand même noté dans la trace.",
    },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: { globale: ["4"] },
      affichage: "FIN DU PROGRAMME",
      explication: "On continue après la boucle : affichage de `FIN DU PROGRAMME`.",
    },
  ],
};

export const tracePgcd: TraceExercice = {
  id: "r04-trace-while-affectation-multiple",
  titre: "Exercice - Trace while avec affectation multiple",
  notions: ["while", "Affectation multiple", "%", "Algorithme d'Euclide"],
  code: `
a = 24
b = 18
while b != 0:
    a, b = b, a % b
print(f"Le PGCD est {a}")
`,
  portees: [{ nom: "globale", variables: ["a", "b"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["24"] }, explication: "Création de `a`." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["24", "18"] }, explication: "Création de `b`." },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["24", "18"] }, explication: "`18 != 0` est vrai : on entre dans la boucle." },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["18", "6"] },
      explication:
        "Le côté droit est calculé **en entier avec les anciennes valeurs** : `b` → 18 et `a % b` → 24 % 18 = 6. Puis, en même temps : `a = 18` et `b = 6`.",
    },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["18", "6"] }, explication: "`6 != 0` est vrai : on recommence." },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["6", "0"] },
      explication: "Avec les anciennes valeurs : `b` → 6 et `18 % 6` → 0. Donc `a = 6` et `b = 0`.",
    },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["6", "0"] }, explication: "`0 != 0` est **faux** : la boucle s'arrête." },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: { globale: ["6", "0"] },
      affichage: "Le PGCD est 6",
      explication: "Le PGCD est la dernière valeur non nulle, dans `a` : `Le PGCD est 6`.",
    },
  ],
};

export default [traceAndOr, traceIfElif, traceWhile, tracePgcd];

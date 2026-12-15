import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 3 (fonctions, portée, tuples et ensembles).
 * Les questions sur les ensembles viennent de R09, adaptées sans boucle (`for` n'est vu qu'en R05).
 *
 * Questions reprises du formulaire Google R03, plus les questions sur les tuples
 * (auparavant dans le formulaire R09), adaptées sans boucle puisque `for` n'est vu qu'en R05.
 * Une seule variante par question pour l'instant.
 * Vérification : node scripts/verifier-validations.js r03
 */
const questionnaire: Questionnaire = {
  id: "r03",
  titre: "Rencontre 3 · Fonctions, portée, tuples et set",
  seuilReussite: 90,
  consignes: CONSIGNES_SORTIE,
  questions: [
    // ─────────────────────────────────────────────────────────────── Fonctions
    {
      id: "ordre-appels",
      notion: "Définir et appeler une fonction",
      lien: "?onglet=intro",
      justification: l(
        "Vérifie que vous savez qu'une fonction définie avec `def` ne s'exécute **pas** au moment de sa définition :",
        "son code ne s'exécute qu'au moment où elle est **appelée**, et chaque appel l'exécute au complet.",
        "",
        "Une fonction peut aussi en appeler une autre (`z()` appelle `m()`).",
      ),
      variantes: [
        {
          code: `
print("a", end=" ")

def m():
    print("b", end=" ")

def z():
    print("c", end=" ")
    m()

print("d", end=" ")
m()
z()
print("e", end=" ")
`,
          reponse: "a d b c b e",
          explication: l(
            "1. Ligne 1 : affiche `a`.",
            "2. Lignes 3 à 8 : les fonctions sont **définies**, mais rien n'est exécuté.",
            "3. Ligne 10 : affiche `d`.",
            "4. Ligne 11 : `m()` affiche `b`.",
            "5. Ligne 12 : `z()` affiche `c`, puis appelle `m()` qui affiche `b`.",
            "6. Ligne 13 : affiche `e`. Affichage : `a d b c b e`.",
          ),
        },
      ],
    },
    {
      id: "parametres-defaut-nommes",
      notion: "Paramètres par défaut et arguments nommés",
      lien: "?onglet=parametres",
      justification: l(
        "Vérifie que vous savez quelle valeur reçoit chaque paramètre :",
        "",
        "- un argument passé remplace la valeur par défaut ;",
        "- un paramètre omis garde sa valeur par défaut ;",
        "- un argument nommé (`y=2`) cible un paramètre précis, peu importe sa position.",
        "",
        "Vérifie aussi que chaque appel exécute **tout** le corps de la fonction (le `print` aussi).",
      ),
      variantes: [
        {
          code: `
print("a", end=" ")

def m(x = 5, y = 10):
    print("b", end=" ")
    return x * y

resultat = m(10,10)
print(resultat, end=" ")
print(m(), end=" ")
print(m(30), end=" ")
print(m(y = 2), end=" ")
`,
          reponse: "a b 100 b 50 b 300 b 10",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(10, 10)` affiche `b` et retourne 10 × 10 = `100`, qui est affiché ensuite.",
            "3. `m()` : `x` et `y` gardent leurs valeurs par défaut. Affiche `b`, puis le retour 5 × 10 = `50`.",
            "4. `m(30)` : `x = 30`, `y = 10`. Affiche `b`, puis `300`.",
            "5. `m(y = 2)` : `x = 5` (défaut), `y = 2`. Affiche `b`, puis `10`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord, puis `print` affiche ce qu'elle retourne.",
          ),
        },
      ],
    },
    {
      id: "parametres-position",
      notion: "Ordre des arguments, défaut et nommés",
      lien: "?onglet=parametres",
      justification: l(
        "Vérifie que les arguments sont associés aux paramètres **dans l'ordre**, que les paramètres omis",
        "prennent leur valeur par défaut, et qu'un argument nommé peut sauter un paramètre (`d=\"x\"` sans donner `c`).",
      ),
      variantes: [
        {
          code: `
def m(a, b, c="z", d="y"):
    print(f"{a} {c} {d}", end=" ")

m(1,2,3,4)
m("a", 2)
m("a", "b", d="x")
`,
          reponse: "1 3 4 a z y a z x",
          explication: l(
            "1. `m(1, 2, 3, 4)` : `a=1`, `b=2`, `c=3`, `d=4` → affiche `1 3 4` (`b` n'est pas affiché).",
            "2. `m(\"a\", 2)` : `c` et `d` gardent leurs valeurs par défaut → `a z y`.",
            "3. `m(\"a\", \"b\", d=\"x\")` : `c` garde `\"z\"`, `d` reçoit `\"x\"` → `a z x`.",
            "4. Affichage : `1 3 4 a z y a z x`.",
          ),
        },
      ],
    },
    {
      id: "retour-none",
      notion: "Fonction sans return : None",
      lien: "?onglet=retour",
      justification: l(
        "Vérifie que vous savez qu'une fonction **sans `return`** retourne `None`, même si elle fait un calcul.",
        "",
        "Calculer `a * b` dans la fonction ne suffit pas : sans `return`, le résultat est perdu.",
      ),
      variantes: [
        {
          code: `
def m(a, b):
    a * b

resultat = m(5,2)
print(resultat, end=" ")
`,
          reponse: "None",
          explication: l(
            "1. `m(5, 2)` calcule `5 * 2`, mais ce résultat n'est ni conservé, ni retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Affichage : `None`.",
          ),
        },
      ],
    },
    {
      id: "retour-none-min-max",
      notion: "Expression calculée mais non retournée",
      lien: "?onglet=retour",
      justification: l(
        "Même piège que la question précédente, avec des fonctions prédéfinies : `min()` et `max()` retournent",
        "une valeur, mais si la fonction `m` ne la **retourne** pas à son tour, l'appel `m(...)` vaut `None`.",
      ),
      variantes: [
        {
          code: `
def m(a, b, c):
    min(a, b) + max(b,c)

print(m(1,2,3))
`,
          reponse: "None",
          explication: l(
            "1. Dans `m(1, 2, 3)`, `min(1, 2) + max(2, 3)` vaut 1 + 3 = 4…",
            "2. … mais il n'y a pas de `return` : la valeur `4` est perdue.",
            "3. `m(1, 2, 3)` retourne donc `None`. Affichage : `None`.",
          ),
        },
      ],
    },
    {
      id: "composition-fonctions",
      notion: "Utiliser la valeur de retour d'une fonction dans une autre",
      lien: "?onglet=retour",
      justification: l(
        "Vérifie que vous savez suivre des fonctions qui s'appellent entre elles : la valeur **retournée** par",
        "une fonction peut être stockée, puis passée en argument à une autre fonction.",
      ),
      variantes: [
        {
          code: `
def m1(x, y):
    return x + y

def m2(x, y):
    return x * y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(2, 3, 4)
print(valeur)
`,
          reponse: "20",
          explication: l(
            "1. `c(2, 3, 4)` : `a=2`, `b=3`, `c=4`.",
            "2. `r1 = m1(2, 3)` → 2 + 3 = `5`.",
            "3. `r2 = m2(5, 4)` → 5 × 4 = `20`.",
            "4. `c` retourne `20`. Affichage : `20`.",
          ),
        },
      ],
    },
    {
      id: "fonction-listes",
      notion: "Appeler une fonction avec des éléments de listes",
      lien: "?onglet=parametres",
      justification: l(
        "Vérifie que vous savez qu'un argument peut être n'importe quelle expression, par exemple `l1[0]` :",
        "elle est évaluée **avant** l'appel, et c'est sa valeur que reçoit le paramètre.",
      ),
      variantes: [
        {
          code: `
def m(x, y):
    r = x * y
    return r

l1 = [1, 2]
l2 = [2, 3]

print(m(l1[0], l2[0]), end=" ")
print(m(l1[1], l2[1]), end=" ")
`,
          reponse: "2 6",
          explication: l(
            "1. `m(l1[0], l2[0])` → `m(1, 2)` → 1 × 2 = `2`.",
            "2. `m(l1[1], l2[1])` → `m(2, 3)` → 2 × 3 = `6`.",
            "3. Affichage : `2 6`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Tuples
    {
      id: "tuples-liste-indices",
      notion: "Liste de tuples : double indice",
      lien: "?onglet=tuple",
      justification: l(
        "Vérifie que vous savez accéder à un élément d'un tuple placé dans une liste :",
        "le premier indice choisit le tuple, le deuxième choisit l'élément dans ce tuple.",
        "",
        "Les indices négatifs fonctionnent aussi : `points[-1]` est le dernier tuple.",
      ),
      variantes: [
        {
          code: `
points = [(1, 2, 3), (3, 4, 5), (5, 6, 7)]

print(points[0][0] + points[0][1], end=" ")
print(points[1][0] + points[1][1], end=" ")
print(points[-1][0] + points[-1][1], end=" ")
`,
          reponse: "3 7 11",
          explication: l(
            "1. `points[0]` → `(1, 2, 3)`, donc `points[0][0] + points[0][1]` → 1 + 2 = `3`.",
            "2. `points[1]` → `(3, 4, 5)` → 3 + 4 = `7`.",
            "3. `points[-1]` → le dernier tuple, `(5, 6, 7)` → 5 + 6 = `11`.",
            "4. Affichage : `3 7 11`.",
          ),
        },
      ],
    },
    {
      id: "tuple-indices-len",
      notion: "Indices et longueur d'un tuple",
      lien: "?onglet=tuple",
      justification: l(
        "Vérifie qu'un tuple s'utilise comme une liste pour **lire** ses éléments : indices (positifs et négatifs) et `len()`.",
      ),
      variantes: [
        {
          code: `
t = (3, 2, 1)

print(len(t), end=" ")
print(t[0] + t[2], end=" ")
print(t[-1], end=" ")
`,
          reponse: "3 4 1",
          explication: l(
            "1. `len(t)` → le tuple contient `3` éléments.",
            "2. `t[0] + t[2]` → 3 + 1 = `4`.",
            "3. `t[-1]` → le dernier élément, `1`.",
            "4. Affichage : `3 4 1`.",
          ),
        },
      ],
    },
    {
      id: "tuple-deballage",
      notion: "Déballage d'un tuple et échange de variables",
      lien: "?onglet=tuple",
      justification: l(
        "Vérifie que vous savez **déballer** un tuple (`a, b, c = t` range les valeurs dans l'ordre) et",
        "échanger deux variables avec `a, c = c, a` (le côté droit est évalué en entier **avant** l'affectation).",
      ),
      variantes: [
        {
          code: `
t = (3, 2, 1)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, c = c, a
print(a, end=" ")
print(c, end=" ")
`,
          reponse: "3 3 1 3",
          explication: l(
            "1. Déballage : `a = 3`, `b = 2`, `c = 1`.",
            "2. Affiche `a` → `3`, puis `b + c` → 2 + 1 = `3`.",
            "3. `a, c = c, a` : le côté droit crée le tuple `(1, 3)`, puis `a = 1` et `c = 3`.",
            "4. Affiche `1`, puis `3`. Affichage : `3 3 1 3`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Ensembles (set)
    {
      id: "liste-vs-set",
      notion: "Liste ou ensemble (set) : doublons",
      lien: "?onglet=set",
      justification: l(
        "Vérifie les différences entre une liste et un ensemble :",
        "",
        "- une liste accepte les doublons, un ensemble **non** (`add` d'un élément déjà présent ne change rien) ;",
        "- `remove` retire l'élément dans les deux cas.",
      ),
      variantes: [
        {
          code: `
l1 = ["a", "b", "c"]
e1 = {"a", "b", "c"}
l1.append("a")
e1.add("a")
l1.remove("b")
e1.remove("b")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `[\"a\", \"b\", \"c\"]` → `append(\"a\")` → `[\"a\", \"b\", \"c\", \"a\"]` → `remove(\"b\")` → `[\"a\", \"c\", \"a\"]` : 3 éléments.",
            "2. Ensemble : `add(\"a\")` ne change rien (`\"a\"` y est déjà) → `remove(\"b\")` → `{\"a\", \"c\"}` : 2 éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
      ],
    },
    {
      id: "not-in",
      notion: "Tester l'absence avec not in",
      lien: "?onglet=set",
      justification: l(
        "Vérifie que vous savez utiliser `in` et `not in` pour tester si un élément est **présent** ou **absent**",
        "d'un ensemble : le résultat est un booléen (`True` ou `False`).",
      ),
      variantes: [
        {
          code: `
e1 = {2, 3, 4}
print(1 not in e1, end=" ")
print(3 not in e1, end=" ")
print(4 in e1, end=" ")
`,
          reponse: "True False True",
          explication: l(
            "1. `1` n'est pas dans `e1` : `1 not in e1` → `True`.",
            "2. `3` est dans `e1` : `3 not in e1` → `False`.",
            "3. `4` est dans `e1` : `4 in e1` → `True`.",
            "4. Affichage : `True False True`.",
          ),
        },
      ],
    },
    {
      id: "set-doublons",
      notion: "Convertir une liste en ensemble",
      lien: "?onglet=set",
      justification: l(
        "Vérifie que vous savez que `set(liste)` **élimine les doublons** : c'est une façon simple de",
        "compter les valeurs **distinctes** d'une liste.",
      ),
      variantes: [
        {
          code: `
l1 = [1,2,3]
l1.append(2)
l1.append(3)
l1.append(4)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "4",
          explication: l(
            "1. Après les `append` : `l1 = [1, 2, 3, 2, 3, 4]` (6 éléments).",
            "2. `set(l1)` → `{1, 2, 3, 4}` : les doublons disparaissent.",
            "3. `len(e1)` → `4`.",
          ),
        },
      ],
    },
    {
      id: "set-operations",
      notion: "Intersection (&) et différence (-) d'ensembles",
      lien: "?onglet=set",
      justification: l(
        "Vérifie que vous connaissez les opérations sur les ensembles :",
        "",
        "- `e1 & e2` : les éléments présents dans **les deux** ensembles ;",
        "- `e2 - e1` : les éléments de `e2` qui ne sont **pas** dans `e1`.",
        "",
        "`sorted()` retourne les éléments dans une liste triée : l'affichage ne dépend donc pas de l'ordre de l'ensemble.",
      ),
      variantes: [
        {
          code: `
e1 = {1,2,3}
e2 = {2,3,4}
e3 = {3,4,5}
print(sorted(e1 & e2 & e3), end=" ")
print(sorted(e1 & e2), end=" ")
print(sorted(e2 - e1), end=" ")
`,
          reponse: "[3] [2, 3] [4]",
          explication: l(
            "1. `e1 & e2 & e3` → seul `3` est dans les trois ensembles → `[3]`.",
            "2. `e1 & e2` → `{2, 3}` → `[2, 3]`.",
            "3. `e2 - e1` → les éléments de `e2` absents de `e1` → `[4]`.",
            "4. Affichage : `[3] [2, 3] [4]`.",
          ),
        },
      ],
    },
    // ─────────────────────────────────────────────────────────────── Portée
    {
      id: "portee-locale",
      notion: "Variable locale qui porte le même nom qu'une globale",
      lien: "?onglet=portee",
      justification: l(
        "Vérifie que vous savez qu'une affectation **dans** une fonction crée une variable **locale** :",
        "elle n'existe que pendant l'appel et ne modifie pas la variable globale du même nom.",
      ),
      variantes: [
        {
          code: `
a = 10

print(f"{a}", end=" ")
def m():
    a = 5
    print(f"{a}", end=" ")

m()
print(f"{a}", end=" ")
`,
          reponse: "10 5 10",
          explication: l(
            "1. Affiche le `a` global : `10`.",
            "2. Dans `m()`, `a = 5` crée une variable **locale** `a` : la fonction affiche `5`.",
            "3. Après l'appel, la variable locale disparaît : le `a` global vaut toujours `10`.",
            "4. Affichage : `10 5 10`.",
          ),
        },
      ],
    },
    {
      id: "portee-lecture-globale",
      notion: "Lire une variable globale dans une fonction",
      lien: "?onglet=portee",
      justification: l(
        "Vérifie qu'une fonction qui **lit** une variable globale (sans l'affecter) utilise sa valeur",
        "**au moment de l'appel**, et non au moment où la fonction a été définie.",
      ),
      variantes: [
        {
          code: `
a = 0

print(f"{a}", end=" ")
def m():
    print(f"{a + 1}", end=" ")

m()
a = a + 1
m()
a = a + 1
m()
`,
          reponse: "0 1 2 3",
          explication: l(
            "1. Affiche `0`.",
            "2. Premier appel : `a` vaut 0, la fonction affiche 0 + 1 = `1`.",
            "3. `a` devient 1. Deuxième appel : affiche `2`.",
            "4. `a` devient 2. Troisième appel : affiche `3`.",
            "5. La fonction ne modifie jamais `a` : elle lit sa valeur actuelle. Affichage : `0 1 2 3`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

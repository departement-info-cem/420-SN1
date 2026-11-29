import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 9 (if compact, compréhension de liste, set et dict).
 *
 * Questions reprises du formulaire Google R09 (celles sur les tuples seuls sont passées en R03),
 * plus celle sur le `if` compact (auparavant dans le formulaire R04).
 * Une seule variante par question pour l'instant.
 * Vérification : node scripts/verifier-validations.js r09
 */
const questionnaire: Questionnaire = {
  id: "r09",
  titre: "Rencontre 9 · Graphiques, set et dict",
  seuilReussite: 90,
  consignes: CONSIGNES_SORTIE,
  questions: [
    // ─────────────────────────────────────────────────────────────── Révision et if compact
    {
      id: "if-compact",
      notion: "if compact (expression conditionnelle)",
      lien: "?onglet=compacte",
      justification: l(
        "Vérifie que vous savez lire la forme compacte `valeur_si_vrai if condition else valeur_si_faux` :",
        "la condition est au **milieu**, et la valeur retenue dépend de son résultat.",
      ),
      variantes: [
        {
          code: `
a = 2
resultat = "a" if a >= 5 else "b"
print(resultat)
`,
          reponse: "b",
          explication: l(
            "1. La condition `a >= 5` → `2 >= 5` → `False`.",
            "2. On prend donc la valeur après `else` : `\"b\"`.",
            "3. Affichage (sans guillemets) : `b`.",
          ),
        },
      ],
    },
    {
      id: "for-liste-tranche",
      notion: "Parcourir une liste et une tranche",
      lien: "/cours/rencontre2?onglet=liste",
      justification: l(
        "Révision essentielle : vérifie que vous savez parcourir une liste avec `for x in liste` et qu'une",
        "**tranche** `liste[2:5]` va de l'indice 2 **inclus** à l'indice 5 **exclu**.",
      ),
      variantes: [
        {
          code: `
l0 = ["x","y","z"]
l1 = ["a","b","c","d","e"]

for x in l0 :
    print(x, end=" ")

for x in l1[2:5] :
    print(x, end=" ")
`,
          reponse: "x y z c d e",
          explication: l(
            "1. Première boucle : affiche `x y z`.",
            "2. `l1[2:5]` → les indices 2, 3 et 4 → `[\"c\", \"d\", \"e\"]`.",
            "3. Deuxième boucle : affiche `c d e`. Affichage : `x y z c d e`.",
          ),
        },
      ],
    },
    {
      id: "listes-imbriquees-for",
      notion: "Parcourir une liste de listes",
      lien: "/cours/rencontre2?onglet=liste",
      justification: l(
        "Révision : vérifie que vous savez accéder à une liste de listes avec deux indices, et la parcourir",
        "avec deux boucles imbriquées (une pour les sous-listes, une pour leurs éléments).",
      ),
      variantes: [
        {
          code: `
l3 = [[1,2],[3,4,5],[6,7]]

print(l3[0][0], end=" ")
print(l3[2][1], end=" ")

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x, end=" ")
`,
          reponse: "1 7 1 2 6 7",
          explication: l(
            "1. `l3[0][0]` → `1` ; `l3[2][1]` → `[6, 7][1]` → `7`.",
            "2. La boucle garde seulement les sous-listes de longueur 2 : `[1, 2]` et `[6, 7]` (`[3, 4, 5]` en a 3).",
            "3. Elle affiche leurs éléments : `1 2 6 7`. Affichage : `1 7 1 2 6 7`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Compréhension de liste
    {
      id: "comprehension-liste",
      notion: "Compréhension de liste avec condition",
      lien: "?onglet=listcomp",
      justification: l(
        "Vérifie que vous savez lire `[expression for x in liste if condition]` : on garde seulement les `x`",
        "qui respectent la condition, puis on ajoute à la nouvelle liste le résultat de l'**expression**.",
      ),
      variantes: [
        {
          code: `
l1 = [0,1,2,3,4,5,6,7,8,9,10]

l2 = [x * 2 for x in l1 if x % 2 == 0]

for x in l2 :
    print(x, end=" ")
`,
          reponse: "0 4 8 12 16 20",
          explication: l(
            "1. La condition `x % 2 == 0` garde les nombres pairs : 0, 2, 4, 6, 8, 10.",
            "2. L'expression `x * 2` les double : 0, 4, 8, 12, 16, 20.",
            "3. Affichage : `0 4 8 12 16 20`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Ensembles (set)
    {
      id: "liste-vs-set",
      notion: "Liste ou ensemble (set) : doublons et ordre",
      lien: "?onglet=set",
      justification: l(
        "Vérifie les différences entre une liste et un ensemble :",
        "",
        "- une liste accepte les doublons, un ensemble **non** (`add` d'un élément déjà présent ne change rien) ;",
        "- l'ordre d'un ensemble n'est **pas garanti** : ici, `a c` et `c a` sont acceptés pour l'ensemble.",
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

for x in l1:
    print(x, end=" ")

for x in e1:
    print(x, end=" ")
`,
          reponse: "a c a a c",
          acceptees: ["a c a c a"],
          explication: l(
            "1. Liste : `[\"a\", \"b\", \"c\"]` → `append(\"a\")` → `[\"a\", \"b\", \"c\", \"a\"]` → `remove(\"b\")` → `[\"a\", \"c\", \"a\"]`.",
            "2. Ensemble : `add(\"a\")` ne change rien (`\"a\"` y est déjà) → `remove(\"b\")` → `{\"a\", \"c\"}`.",
            "3. La liste affiche `a c a` ; l'ensemble affiche `a c` (ou `c a` : son ordre n'est pas garanti).",
            "4. Affichage : `a c a a c` (ou `a c a c a`).",
          ),
        },
      ],
    },
    {
      id: "not-in",
      notion: "Tester l'absence avec not in",
      lien: "?onglet=set",
      justification: l(
        "Vérifie que vous savez utiliser `not in` pour tester qu'un élément n'est **pas** dans une collection :",
        "c'est la base des opérations de différence entre deux collections.",
      ),
      variantes: [
        {
          code: `
l1 = [1,2,3,4,5]
l2 = [2,3,4]

for x in l1:
    if x not in l2:
        print(x, end=" ")
`,
          reponse: "1 5",
          explication: l(
            "1. On parcourt `l1` et on garde les éléments absents de `l2`.",
            "2. 2, 3 et 4 sont dans `l2` : ils sont ignorés.",
            "3. Affichage : `1 5`.",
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
      ),
      variantes: [
        {
          code: `
e1 = {1,2,3}
e2 = {2,3,4}
e3 = {3,4,5}

resultat1 = e1 & e2 & e3
print("a", end=" ")
for x in resultat1:
    print(x, end=" ")

resultat2 = e1 & e2
print("b", end=" ")
for x in resultat2:
    print(x, end=" ")

resultat3 = e2 - e1
print("c", end=" ")
for x in resultat3:
    print(x, end=" ")
`,
          reponse: "a 3 b 2 3 c 4",
          explication: l(
            "1. `e1 & e2 & e3` → seul `3` est dans les trois ensembles → affiche `a 3`.",
            "2. `e1 & e2` → `{2, 3}` → affiche `b 2 3`.",
            "3. `e2 - e1` → les éléments de `e2` absents de `e1` → `{4}` → affiche `c 4`.",
            "4. Affichage : `a 3 b 2 3 c 4`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Dictionnaires (dict)
    {
      id: "dict-values-keys",
      notion: "Parcourir les valeurs et les clés d'un dictionnaire",
      lien: "?onglet=dict",
      justification: l(
        "Vérifie que vous distinguez `d.values()` (les valeurs) et `d.keys()` (les clés).",
        "Un dictionnaire conserve l'ordre dans lequel les clés ont été ajoutées.",
      ),
      variantes: [
        {
          code: `
d = {"a": 1, "b": 2, "c": 3}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "1 2 3 a b c",
          explication: l(
            "1. `d.values()` → 1, 2, 3.",
            "2. `d.keys()` → a, b, c.",
            "3. Affichage : `1 2 3 a b c`.",
          ),
        },
      ],
    },
    {
      id: "dict-modification",
      notion: "Modifier et ajouter des clés d'un dictionnaire",
      lien: "?onglet=dict",
      justification: l(
        "Vérifie que vous savez que `d[cle] = valeur` **remplace** la valeur si la clé existe déjà,",
        "et **ajoute** une nouvelle paire sinon. `len(d)` compte le nombre de clés.",
      ),
      variantes: [
        {
          code: `
d = {"a": 1, "b": 2, "c": 3}
d["b"] = 3
d["d"] = 1

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "8 4 2.0",
          explication: l(
            "1. `d[\"b\"] = 3` remplace la valeur de `\"b\"` ; `d[\"d\"] = 1` ajoute une clé.",
            "2. `d` vaut `{\"a\": 1, \"b\": 3, \"c\": 3, \"d\": 1}` : `n = 4`.",
            "3. Somme des valeurs : 1 + 3 + 3 + 1 = `8`.",
            "4. `s / n` → 8 / 4 = `2.0` (la division `/` donne un `float`).",
            "5. Affichage : `8 4 2.0`.",
          ),
        },
      ],
    },
    {
      id: "dict-items",
      notion: "Parcourir un dictionnaire avec items()",
      lien: "?onglet=dict",
      justification: l(
        "Vérifie que vous savez parcourir les paires clé-valeur avec `for k, v in d.items()` :",
        "à chaque tour, `k` reçoit la clé et `v` la valeur (déballage du tuple `(clé, valeur)`).",
      ),
      variantes: [
        {
          code: `
d = {"a": 1, "b": 2, "c": 3}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "i p b 2 i",
          explication: l(
            "1. `(\"a\", 1)` : 1 est impair → affiche `i`.",
            "2. `(\"b\", 2)` : 2 est pair → affiche `p`, puis la clé `b` et la valeur `2`.",
            "3. `(\"c\", 3)` : impair → affiche `i`.",
            "4. Affichage : `i p b 2 i`.",
          ),
        },
      ],
    },
    {
      id: "dict-structures-len",
      notion: "Dictionnaire dont les valeurs sont des collections",
      lien: "?onglet=dict",
      justification: l(
        "Vérifie que vous savez qu'une valeur de dictionnaire peut être une liste, un dictionnaire ou un",
        "ensemble, et que `len()` compte alors **ses** éléments. `set()` crée un ensemble vide.",
      ),
      variantes: [
        {
          code: `
d = {
    "a": [(1, 2), (3, 4), (5, 6)],
    "b": [(7, 8), (5, 6), (1, 2)],
    "c": {"a": 1, "b": 2},
    "e": set()
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "3 3 2 0",
          explication: l(
            "1. `d[\"a\"]` : une liste de 3 tuples → `3`.",
            "2. `d[\"b\"]` : une liste de 3 tuples → `3`.",
            "3. `d[\"c\"]` : un dictionnaire de 2 clés → `2`.",
            "4. `d[\"e\"]` : un ensemble vide → `0`.",
            "5. Affichage : `3 3 2 0`.",
          ),
        },
      ],
    },
    {
      id: "dict-tuples-in",
      notion: "Dictionnaire de listes de tuples et opérateur in",
      lien: "?onglet=dict",
      justification: l(
        "Vérifie que vous savez parcourir la liste associée à une clé, tester si un tuple est présent dans",
        "une autre liste avec `in` (les deux tuples doivent être **identiques**), puis lire un élément du tuple.",
      ),
      variantes: [
        {
          code: `
d = {
    "a" : [(1,2),(3,4),(5,6)],
    "b" : [(7,8),(5,6),(1,2)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[1], end=" ")
`,
          reponse: "2 6",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` : `(1, 2)`, `(3, 4)`, `(5, 6)`.",
            "2. `(1, 2)` est dans `d[\"b\"]` → affiche son élément d'indice 1 : `2`.",
            "3. `(3, 4)` n'y est pas → rien.",
            "4. `(5, 6)` y est → affiche `6`. Affichage : `2 6`.",
          ),
        },
      ],
    },
    {
      id: "dict-imbrique",
      notion: "Dictionnaire imbriqué",
      lien: "?onglet=dict",
      justification: l(
        "Vérifie que vous savez enchaîner les accès dans des structures imbriquées : `d[\"b\"][\"b2\"][1]` lit",
        "la clé `\"b\"`, puis la clé `\"b2\"` du dictionnaire obtenu, puis l'élément d'indice 1 du tuple.",
      ),
      variantes: [
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [1,3,5],
        "b2": ("a", "b")
    },
    "c": 4.5
}
c = d["b"]

print(d["b"]["b2"][1], end=" ")

for x in d.keys():
    print(x, end=" ")

for x in c["b1"]:
    print(x, end=" ")
`,
          reponse: "b a b c 1 3 5",
          explication: l(
            "1. `d[\"b\"]` → le dictionnaire intérieur ; `[\"b2\"]` → `(\"a\", \"b\")` ; `[1]` → `b`.",
            "2. Les clés de `d` : `a b c`.",
            "3. `c` désigne `d[\"b\"]`, donc `c[\"b1\"]` → `[1, 3, 5]` → affiche `1 3 5`.",
            "4. Affichage : `b a b c 1 3 5`.",
          ),
        },
      ],
    },
    {
      id: "liste-de-dict",
      notion: "Liste de dictionnaires",
      lien: "?onglet=dict",
      justification: l(
        "Vérifie que vous savez parcourir une liste de dictionnaires, puis les clés de chacun, et additionner",
        "seulement les valeurs dont la clé fait partie d'une liste de clés recherchées.",
      ),
      variantes: [
        {
          code: `
l = [{"a":4,"b":3},{"b":3},{"c":2},{"d":1}]
c = ["b", "c"]

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "8",
          explication: l(
            "1. `{\"a\": 4, \"b\": 3}` : seule la clé `\"b\"` est recherchée → `s = 3`.",
            "2. `{\"b\": 3}` → `s = 6`.",
            "3. `{\"c\": 2}` → `s = 8`.",
            "4. `{\"d\": 1}` : `\"d\"` n'est pas recherchée → `s` reste `8`.",
            "5. Affichage : `8`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

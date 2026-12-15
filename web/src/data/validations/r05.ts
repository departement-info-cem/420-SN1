import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 5 (for, zip, dictionnaires et try/except).
 * Les questions sur les dictionnaires viennent de R09.
 *
 * Questions reprises du formulaire Google R05 (celles sur `while` et l'affectation composée
 * sont passées en R04), plus celle sur `raise` / `try/except` (auparavant dans le formulaire R04).
 * Une seule variante par question pour l'instant.
 * Vérification : node scripts/verifier-validations.js r05
 */
const questionnaire: Questionnaire = {
  id: "r05",
  titre: "Rencontre 5 · For, zip, dict et try/except",
  seuilReussite: 90,
  consignes: CONSIGNES_SORTIE,
  questions: [
    {
      id: "for-range",
      notion: "Boucle for avec range()",
      lien: "?onglet=for",
      justification: l(
        "Vérifie que vous savez quelles valeurs produit `range(n)` : de `0` jusqu'à `n - 1`.",
        "",
        "Piège classique : croire que `range(5)` va jusqu'à 5, ou qu'il commence à 1.",
      ),
      variantes: [
        {
          code: `
for i in range(5):
    print(i, end=" ")
`,
          reponse: "0 1 2 3 4",
          explication: l(
            "1. `range(5)` produit les valeurs 0, 1, 2, 3 et 4 (la borne 5 est **exclue**).",
            "2. La boucle affiche chacune d'elles. Affichage : `0 1 2 3 4`.",
          ),
        },
      ],
    },
    {
      id: "for-if-modulo",
      notion: "for + if : filtrer avec le modulo",
      lien: "?onglet=forif",
      justification: l(
        "Vérifie que vous savez combiner une boucle et une condition pour ne garder que certaines valeurs.",
        "`i % 2 == 1` est vrai pour les nombres **impairs** (reste 1 quand on divise par 2).",
      ),
      variantes: [
        {
          code: `
for i in range(7):
    if i % 2 == 1:
        print(i, end=" ")
`,
          reponse: "1 3 5",
          explication: l(
            "1. `i` prend les valeurs 0 à 6.",
            "2. Seuls les impairs ont un reste de 1 : 1, 3 et 5.",
            "3. Affichage : `1 3 5`.",
          ),
        },
      ],
    },
    {
      id: "for-if-else-pass",
      notion: "for + if / else avec pass",
      lien: "?onglet=forif",
      justification: l(
        "Vérifie que vous savez que `pass` ne fait **rien** : il sert seulement à remplir un bloc vide.",
        "Ici, seuls les tours qui passent dans le `else` affichent quelque chose.",
      ),
      variantes: [
        {
          code: `
for i in range(6):
    if i >= 3:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "0 1 2",
          explication: l(
            "1. `i` prend les valeurs 0 à 5.",
            "2. Pour 0, 1 et 2, `i >= 3` est faux : le `else` affiche `i`.",
            "3. Pour 3, 4 et 5, on passe dans le `if` qui ne fait rien (`pass`).",
            "4. Affichage : `0 1 2`.",
          ),
        },
      ],
    },
    {
      id: "for-indices-condition",
      notion: "Parcourir une liste avec range(len(...))",
      lien: "?onglet=forif",
      justification: l(
        "Vérifie que vous savez parcourir une liste par ses **indices** avec `range(len(liste))`,",
        "faire un calcul sur chaque élément, et afficher seulement ceux qui respectent une condition.",
        "",
        "Attention : on affiche `nombres[i]`, pas `triple`.",
      ),
      variantes: [
        {
          code: `
nombres = [2,3,4]

for i in range(len(nombres)):
    triple = nombres[i] * 3
    if triple % 2 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "2 4",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. `i = 0` : triple = 6, pair → affiche `nombres[0]`, soit `2`.",
            "3. `i = 1` : triple = 9, impair → rien.",
            "4. `i = 2` : triple = 12, pair → affiche `4`.",
            "5. Affichage : `2 4`.",
          ),
        },
      ],
    },
    {
      id: "for-accumulateurs",
      notion: "Compteur et somme dans une boucle",
      lien: "?onglet=for",
      justification: l(
        "Vérifie que vous savez utiliser des **accumulateurs** : un compteur (`c += 1`) et une somme (`s += n`)",
        "initialisés **avant** la boucle et affichés **après** la boucle.",
      ),
      variantes: [
        {
          code: `
l1 = [2,1,3]
l2 = [1,1,1]

c = 0
s = 0
for i in range(len(l1)):
    n = l1[i] + l2[i]
    print(n, end=" ")
    c += 1
    s += n
print(c, end=" ")
print(s, end=" ")
`,
          reponse: "3 2 4 3 9",
          explication: l(
            "1. Tour 1 : `n = 2 + 1 = 3`, affiche `3` ; `c = 1`, `s = 3`.",
            "2. Tour 2 : `n = 1 + 1 = 2`, affiche `2` ; `c = 2`, `s = 5`.",
            "3. Tour 3 : `n = 3 + 1 = 4`, affiche `4` ; `c = 3`, `s = 9`.",
            "4. Après la boucle : affiche `c` (`3`), puis `s` (`9`).",
            "5. Affichage : `3 2 4 3 9`.",
          ),
        },
      ],
    },
    {
      id: "boucles-imbriquees",
      notion: "Boucles imbriquées",
      lien: "?onglet=forfor",
      justification: l(
        "Vérifie que vous savez que la boucle **intérieure** fait tous ses tours pour **chaque** tour de la boucle extérieure.",
        "Rappel : `range(1, 3)` produit 1 et 2.",
      ),
      variantes: [
        {
          code: `
for n1 in range(1, 3):
    for n2 in range(1, 3):
        print(n1 * n2, end=" ")
`,
          reponse: "1 2 2 4",
          explication: l(
            "1. `n1 = 1` : `n2` vaut 1 puis 2 → affiche `1`, puis `2`.",
            "2. `n1 = 2` : `n2` vaut 1 puis 2 → affiche `2`, puis `4`.",
            "3. Affichage : `1 2 2 4`.",
          ),
        },
      ],
    },
    {
      id: "break",
      notion: "Interrompre une boucle avec break",
      lien: "?onglet=break",
      justification: l(
        "Vérifie que vous savez que `break` arrête **immédiatement** la boucle : les instructions qui le suivent",
        "dans le bloc ne sont pas exécutées, et l'exécution reprend après la boucle.",
      ),
      variantes: [
        {
          code: `
c = 0
print("a", end=" ")
while c < 10:
    if c == 3:
        break
    print(c, end=" ")
    c += 1
print("z", end=" ")
`,
          reponse: "a 0 1 2 z",
          explication: l(
            "1. Affiche `a`.",
            "2. `c` vaut 0, 1, 2 : à chaque tour, `c == 3` est faux, on affiche `c` puis on l'augmente.",
            "3. Quand `c` vaut 3, `break` arrête la boucle **avant** le `print` : `3` n'est pas affiché.",
            "4. Affiche `z`. Affichage : `a 0 1 2 z`.",
          ),
        },
      ],
    },
    {
      id: "raise-try-except",
      notion: "Lever une exception (raise) et l'intercepter (try/except)",
      lien: "?onglet=try-except",
      justification: l(
        "Vérifie que vous savez suivre une exception :",
        "",
        "- `raise` interrompt la fonction **immédiatement** (la ligne suivante n'est pas exécutée) ;",
        "- dans le `try`, les instructions qui suivent l'erreur sont **sautées** ;",
        "- le bloc `except` s'exécute, et `print(e)` affiche le message de l'exception ;",
        "- le programme continue ensuite normalement après le `try/except`.",
      ),
      variantes: [
        {
          code: `
def mystere(m):
    if m < 5:
        raise ValueError(f"{m} est invalide")
    print(m / 2, end=" ")

print("a", end=" ")
try:
    mystere(10)
    print("b", end=" ")
    mystere(4)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 5.0 b 4 est invalide z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(10)` : 10 n'est pas < 5, donc affiche `10 / 2` → `5.0` (la division `/` donne un `float`).",
            "3. Affiche `b`.",
            "4. `mystere(4)` : 4 < 5, donc `raise ValueError(\"4 est invalide\")` : la fonction s'arrête, `print(m / 2)` n'est pas exécuté.",
            "5. Dans le `try`, `print(\"c\")` est **sauté** : on va directement au `except`, qui affiche le message `4 est invalide`.",
            "6. Affiche `z`. Affichage : `a 5.0 b 4 est invalide z`.",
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

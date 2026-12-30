import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 9 (if compact, compréhension de liste).
 * Les questions sur les ensembles sont passées en R03, celles sur les dictionnaires en R05.
 *
 * Questions reprises du formulaire Google R09 (celles sur les tuples seuls sont passées en R03),
 * plus celle sur le `if` compact (auparavant dans le formulaire R04).
 * Dix variantes par question, et une banque de 15 défis dont 3 sont tirés à chaque tentative.
 * Vérification : node scripts/verifier-validations.js r09
 */
const questionnaire: Questionnaire = {
  id: "r09",
  titre: "Rencontre 9 · Fichiers et graphiques",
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
        {
          code: `
a = 7
resultat = "a" if a >= 5 else "b"
print(resultat)
`,
          reponse: "a",
          explication: l(
            "1. La condition `a >= 5` → `7 >= 5` → `True`.",
            "2. On prend donc la valeur avant le `if` : `a` (sans guillemets).",
            "3. Affichage : `a`.",
          ),
        },
        {
          code: `
a = 3
resultat = "c" if a > 8 else "d"
print(resultat)
`,
          reponse: "d",
          explication: l(
            "1. La condition `a > 8` → `3 > 8` → `False`.",
            "2. On prend donc la valeur après le `else` : `d` (sans guillemets).",
            "3. Affichage : `d`.",
          ),
        },
        {
          code: `
a = 10
resultat = "e" if a < 4 else "f"
print(resultat)
`,
          reponse: "f",
          explication: l(
            "1. La condition `a < 4` → `10 < 4` → `False`.",
            "2. On prend donc la valeur après le `else` : `f` (sans guillemets).",
            "3. Affichage : `f`.",
          ),
        },
        {
          code: `
a = 6
resultat = "oui" if a == 6 else "non"
print(resultat)
`,
          reponse: "oui",
          explication: l(
            "1. La condition `a == 6` → `6 == 6` → `True`.",
            "2. On prend donc la valeur avant le `if` : `oui` (sans guillemets).",
            "3. Affichage : `oui`.",
          ),
        },
        {
          code: `
a = 9
resultat = "g" if a <= 9 else "h"
print(resultat)
`,
          reponse: "g",
          explication: l(
            "1. La condition `a <= 9` → `9 <= 9` → `True`.",
            "2. On prend donc la valeur avant le `if` : `g` (sans guillemets).",
            "3. Affichage : `g`.",
          ),
        },
        {
          code: `
a = 4
resultat = "haut" if a != 4 else "bas"
print(resultat)
`,
          reponse: "bas",
          explication: l(
            "1. La condition `a != 4` → `4 != 4` → `False`.",
            "2. On prend donc la valeur après le `else` : `bas` (sans guillemets).",
            "3. Affichage : `bas`.",
          ),
        },
        {
          code: `
a = 12
resultat = "grand" if a > 10 else "petit"
print(resultat)
`,
          reponse: "grand",
          explication: l(
            "1. La condition `a > 10` → `12 > 10` → `True`.",
            "2. On prend donc la valeur avant le `if` : `grand` (sans guillemets).",
            "3. Affichage : `grand`.",
          ),
        },
        {
          code: `
a = 1
resultat = "m" if a >= 2 else "n"
print(resultat)
`,
          reponse: "n",
          explication: l(
            "1. La condition `a >= 2` → `1 >= 2` → `False`.",
            "2. On prend donc la valeur après le `else` : `n` (sans guillemets).",
            "3. Affichage : `n`.",
          ),
        },
        {
          code: `
a = 8
resultat = "u" if a < 20 else "v"
print(resultat)
`,
          reponse: "u",
          explication: l(
            "1. La condition `a < 20` → `8 < 20` → `True`.",
            "2. On prend donc la valeur avant le `if` : `u` (sans guillemets).",
            "3. Affichage : `u`.",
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
    print(x)

for x in l1[2:5] :
    print(x)
`,
          reponse: "x\ny\nz\nc\nd\ne",
          explication: l(
            "1. Première boucle : affiche `x`, `y`, `z`.",
            "2. `l1[2:5]` → les indices 2, 3 et 4 → `[\"c\", \"d\", \"e\"]`.",
            "3. Deuxième boucle : affiche `c`, `d`, `e`. Affichage : `x`, `y`, `z`, `c`, `d`, `e`.",
          ),
        },
        {
          code: `
l0 = ['a', 'b']
l1 = ['m', 'n', 'o', 'p', 'q']

for x in l0 :
    print(x)

for x in l1[1:4] :
    print(x)
`,
          reponse: "a\nb\nn\no\np",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `a`, `b`.",
            "2. `l1[1:4]` va de l'indice 1 **inclus** à l'indice 4 **exclu** → `n`, `o`, `p`.",
            "3. Affichage : `a`, `b`, `n`, `o`, `p`.",
          ),
        },
        {
          code: `
l0 = [1, 2, 3]
l1 = [10, 20, 30, 40, 50]

for x in l0 :
    print(x)

for x in l1[2:4] :
    print(x)
`,
          reponse: "1\n2\n3\n30\n40",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `1`, `2`, `3`.",
            "2. `l1[2:4]` va de l'indice 2 **inclus** à l'indice 4 **exclu** → `30`, `40`.",
            "3. Affichage : `1`, `2`, `3`, `30`, `40`.",
          ),
        },
        {
          code: `
l0 = ['u', 'v', 'w']
l1 = ['f', 'g', 'h', 'i', 'j']

for x in l0 :
    print(x)

for x in l1[0:2] :
    print(x)
`,
          reponse: "u\nv\nw\nf\ng",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `u`, `v`, `w`.",
            "2. `l1[0:2]` va de l'indice 0 **inclus** à l'indice 2 **exclu** → `f`, `g`.",
            "3. Affichage : `u`, `v`, `w`, `f`, `g`.",
          ),
        },
        {
          code: `
l0 = [7, 8]
l1 = [1, 2, 3, 4, 5, 6]

for x in l0 :
    print(x)

for x in l1[3:6] :
    print(x)
`,
          reponse: "7\n8\n4\n5\n6",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `7`, `8`.",
            "2. `l1[3:6]` va de l'indice 3 **inclus** à l'indice 6 **exclu** → `4`, `5`, `6`.",
            "3. Affichage : `7`, `8`, `4`, `5`, `6`.",
          ),
        },
        {
          code: `
l0 = ['k', 'l', 'm']
l1 = ['r', 's', 't', 'u', 'v']

for x in l0 :
    print(x)

for x in l1[1:3] :
    print(x)
`,
          reponse: "k\nl\nm\ns\nt",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `k`, `l`, `m`.",
            "2. `l1[1:3]` va de l'indice 1 **inclus** à l'indice 3 **exclu** → `s`, `t`.",
            "3. Affichage : `k`, `l`, `m`, `s`, `t`.",
          ),
        },
        {
          code: `
l0 = [5, 6, 7]
l1 = ['a', 'b', 'c', 'd', 'e']

for x in l0 :
    print(x)

for x in l1[3:5] :
    print(x)
`,
          reponse: "5\n6\n7\nd\ne",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `5`, `6`, `7`.",
            "2. `l1[3:5]` va de l'indice 3 **inclus** à l'indice 5 **exclu** → `d`, `e`.",
            "3. Affichage : `5`, `6`, `7`, `d`, `e`.",
          ),
        },
        {
          code: `
l0 = ['x']
l1 = [2, 4, 6, 8, 10]

for x in l0 :
    print(x)

for x in l1[1:5] :
    print(x)
`,
          reponse: "x\n4\n6\n8\n10",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `x`.",
            "2. `l1[1:5]` va de l'indice 1 **inclus** à l'indice 5 **exclu** → `4`, `6`, `8`, `10`.",
            "3. Affichage : `x`, `4`, `6`, `8`, `10`.",
          ),
        },
        {
          code: `
l0 = [9, 8]
l1 = ['z', 'y', 'x', 'w', 'v']

for x in l0 :
    print(x)

for x in l1[2:5] :
    print(x)
`,
          reponse: "9\n8\nx\nw\nv",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `9`, `8`.",
            "2. `l1[2:5]` va de l'indice 2 **inclus** à l'indice 5 **exclu** → `x`, `w`, `v`.",
            "3. Affichage : `9`, `8`, `x`, `w`, `v`.",
          ),
        },
        {
          code: `
l0 = ['n', 'o']
l1 = [11, 22, 33, 44, 55]

for x in l0 :
    print(x)

for x in l1[0:3] :
    print(x)
`,
          reponse: "n\no\n11\n22\n33",
          explication: l(
            "1. Première boucle : tous les éléments de `l0`, soit `n`, `o`.",
            "2. `l1[0:3]` va de l'indice 0 **inclus** à l'indice 3 **exclu** → `11`, `22`, `33`.",
            "3. Affichage : `n`, `o`, `11`, `22`, `33`.",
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

print(l3[0][0])
print(l3[2][1])

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x)
`,
          reponse: "1\n7\n1\n2\n6\n7",
          explication: l(
            "1. `l3[0][0]` → `1` ; `l3[2][1]` → `[6, 7][1]` → `7`.",
            "2. La boucle garde seulement les sous-listes de longueur 2 : `[1, 2]` et `[6, 7]` (`[3, 4, 5]` en a 3).",
            "3. Elle affiche leurs éléments : `1`, `2`, `6`, `7`. Affichage : `1`, `7`, `1`, `2`, `6`, `7`.",
          ),
        },
        {
          code: `
l3 = [[5, 6], [7, 8, 9], [1, 3]]

print(l3[0][0])
print(l3[2][1])

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x)
`,
          reponse: "5\n3\n5\n6\n1\n3",
          explication: l(
            "1. `l3[0][0]` → `5` ; `l3[2][1]` → `3`.",
            "2. La boucle garde seulement les sous-listes de longueur 2.",
            "3. Elle affiche leurs éléments : `5`, `6`, `1`, `3`.",
            "4. Affichage : `5`, `3`, `5`, `6`, `1`, `3`.",
          ),
        },
        {
          code: `
l3 = [[2, 4], [6], [8, 9]]

print(l3[0][1])
print(l3[2][0])

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x)
`,
          reponse: "4\n8\n2\n4\n8\n9",
          explication: l(
            "1. `l3[0][1]` → `4` ; `l3[2][0]` → `8`.",
            "2. La boucle garde seulement les sous-listes de longueur 2.",
            "3. Elle affiche leurs éléments : `2`, `4`, `8`, `9`.",
            "4. Affichage : `4`, `8`, `2`, `4`, `8`, `9`.",
          ),
        },
        {
          code: `
l3 = [[1, 2, 3], [4, 5], [6, 7, 8]]

print(l3[0][0])
print(l3[2][2])

for sousliste in l3 :
    if len(sousliste) == 3:
        for x in sousliste :
            print(x)
`,
          reponse: "1\n8\n1\n2\n3\n6\n7\n8",
          explication: l(
            "1. `l3[0][0]` → `1` ; `l3[2][2]` → `8`.",
            "2. La boucle garde seulement les sous-listes de longueur 3.",
            "3. Elle affiche leurs éléments : `1`, `2`, `3`, `6`, `7`, `8`.",
            "4. Affichage : `1`, `8`, `1`, `2`, `3`, `6`, `7`, `8`.",
          ),
        },
        {
          code: `
l3 = [[9, 8], [7, 6], [5, 4, 3]]

print(l3[0][1])
print(l3[2][2])

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x)
`,
          reponse: "8\n3\n9\n8\n7\n6",
          explication: l(
            "1. `l3[0][1]` → `8` ; `l3[2][2]` → `3`.",
            "2. La boucle garde seulement les sous-listes de longueur 2.",
            "3. Elle affiche leurs éléments : `9`, `8`, `7`, `6`.",
            "4. Affichage : `8`, `3`, `9`, `8`, `7`, `6`.",
          ),
        },
        {
          code: `
l3 = [[3], [1, 4], [5, 9]]

print(l3[0][0])
print(l3[2][1])

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x)
`,
          reponse: "3\n9\n1\n4\n5\n9",
          explication: l(
            "1. `l3[0][0]` → `3` ; `l3[2][1]` → `9`.",
            "2. La boucle garde seulement les sous-listes de longueur 2.",
            "3. Elle affiche leurs éléments : `1`, `4`, `5`, `9`.",
            "4. Affichage : `3`, `9`, `1`, `4`, `5`, `9`.",
          ),
        },
        {
          code: `
l3 = [[4, 5, 6], [1, 2], [3, 3, 3]]

print(l3[0][2])
print(l3[2][0])

for sousliste in l3 :
    if len(sousliste) == 3:
        for x in sousliste :
            print(x)
`,
          reponse: "6\n3\n4\n5\n6\n3\n3\n3",
          explication: l(
            "1. `l3[0][2]` → `6` ; `l3[2][0]` → `3`.",
            "2. La boucle garde seulement les sous-listes de longueur 3.",
            "3. Elle affiche leurs éléments : `4`, `5`, `6`, `3`, `3`, `3`.",
            "4. Affichage : `6`, `3`, `4`, `5`, `6`, `3`, `3`, `3`.",
          ),
        },
        {
          code: `
l3 = [[10, 20], [30, 40, 50], [60, 70]]

print(l3[0][1])
print(l3[2][0])

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x)
`,
          reponse: "20\n60\n10\n20\n60\n70",
          explication: l(
            "1. `l3[0][1]` → `20` ; `l3[2][0]` → `60`.",
            "2. La boucle garde seulement les sous-listes de longueur 2.",
            "3. Elle affiche leurs éléments : `10`, `20`, `60`, `70`.",
            "4. Affichage : `20`, `60`, `10`, `20`, `60`, `70`.",
          ),
        },
        {
          code: `
l3 = [['a', 'b'], ['c'], ['d', 'e']]

print(l3[0][0])
print(l3[2][1])

for sousliste in l3 :
    if len(sousliste) == 2:
        for x in sousliste :
            print(x)
`,
          reponse: "a\ne\na\nb\nd\ne",
          explication: l(
            "1. `l3[0][0]` → `a` ; `l3[2][1]` → `e`.",
            "2. La boucle garde seulement les sous-listes de longueur 2.",
            "3. Elle affiche leurs éléments : `a`, `b`, `d`, `e`.",
            "4. Affichage : `a`, `e`, `a`, `b`, `d`, `e`.",
          ),
        },
        {
          code: `
l3 = [[2, 2], [4, 4, 4], [8, 8]]

print(l3[0][0])
print(l3[2][0])

for sousliste in l3 :
    if len(sousliste) == 3:
        for x in sousliste :
            print(x)
`,
          reponse: "2\n8\n4\n4\n4",
          explication: l(
            "1. `l3[0][0]` → `2` ; `l3[2][0]` → `8`.",
            "2. La boucle garde seulement les sous-listes de longueur 3.",
            "3. Elle affiche leurs éléments : `4`, `4`, `4`.",
            "4. Affichage : `2`, `8`, `4`, `4`, `4`.",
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
    print(x)
`,
          reponse: "0\n4\n8\n12\n16\n20",
          explication: l(
            "1. La condition `x % 2 == 0` garde les nombres pairs : 0, 2, 4, 6, 8, 10.",
            "2. L'expression `x * 2` les double : 0, 4, 8, 12, 16, 20.",
            "3. Affichage : `0`, `4`, `8`, `12`, `16`, `20`.",
          ),
        },
        {
          code: `
l1 = [1, 2, 3, 4, 5, 6]

l2 = [x * 10 for x in l1 if x % 2 == 0]

for x in l2 :
    print(x)
`,
          reponse: "20\n40\n60",
          explication: l(
            "1. La condition `x % 2 == 0` garde : `2 4 6`.",
            "2. L'expression `x * 10` est appliquée à chaque valeur gardée.",
            "3. Affichage : `20`, `40`, `60`.",
          ),
        },
        {
          code: `
l1 = [1, 2, 3, 4, 5, 6, 7]

l2 = [x * 3 for x in l1 if x % 2 == 1]

for x in l2 :
    print(x)
`,
          reponse: "3\n9\n15\n21",
          explication: l(
            "1. La condition `x % 2 == 1` garde : `1 3 5 7`.",
            "2. L'expression `x * 3` est appliquée à chaque valeur gardée.",
            "3. Affichage : `3`, `9`, `15`, `21`.",
          ),
        },
        {
          code: `
l1 = [2, 4, 5, 6, 8, 9]

l2 = [x + 1 for x in l1 if x % 2 == 0]

for x in l2 :
    print(x)
`,
          reponse: "3\n5\n7\n9",
          explication: l(
            "1. La condition `x % 2 == 0` garde : `2 4 6 8`.",
            "2. L'expression `x + 1` est appliquée à chaque valeur gardée.",
            "3. Affichage : `3`, `5`, `7`, `9`.",
          ),
        },
        {
          code: `
l1 = [3, 4, 5, 6, 7, 8, 9]

l2 = [x * 2 for x in l1 if x % 3 == 0]

for x in l2 :
    print(x)
`,
          reponse: "6\n12\n18",
          explication: l(
            "1. La condition `x % 3 == 0` garde : `3 6 9`.",
            "2. L'expression `x * 2` est appliquée à chaque valeur gardée.",
            "3. Affichage : `6`, `12`, `18`.",
          ),
        },
        {
          code: `
l1 = [1, 3, 4, 7, 8, 9]

l2 = [x - 1 for x in l1 if x % 2 == 1]

for x in l2 :
    print(x)
`,
          reponse: "0\n2\n6\n8",
          explication: l(
            "1. La condition `x % 2 == 1` garde : `1 3 7 9`.",
            "2. L'expression `x - 1` est appliquée à chaque valeur gardée.",
            "3. Affichage : `0`, `2`, `6`, `8`.",
          ),
        },
        {
          code: `
l1 = [10, 11, 12, 13, 14]

l2 = [x + 5 for x in l1 if x % 2 == 0]

for x in l2 :
    print(x)
`,
          reponse: "15\n17\n19",
          explication: l(
            "1. La condition `x % 2 == 0` garde : `10 12 14`.",
            "2. L'expression `x + 5` est appliquée à chaque valeur gardée.",
            "3. Affichage : `15`, `17`, `19`.",
          ),
        },
        {
          code: `
l1 = [1, 2, 3, 4, 5, 6, 7, 8]

l2 = [x * 5 for x in l1 if x % 4 == 0]

for x in l2 :
    print(x)
`,
          reponse: "20\n40",
          explication: l(
            "1. La condition `x % 4 == 0` garde : `4 8`.",
            "2. L'expression `x * 5` est appliquée à chaque valeur gardée.",
            "3. Affichage : `20`, `40`.",
          ),
        },
        {
          code: `
l1 = [5, 10, 12, 15, 18, 20]

l2 = [x + 2 for x in l1 if x % 5 == 0]

for x in l2 :
    print(x)
`,
          reponse: "7\n12\n17\n22",
          explication: l(
            "1. La condition `x % 5 == 0` garde : `5 10 15 20`.",
            "2. L'expression `x + 2` est appliquée à chaque valeur gardée.",
            "3. Affichage : `7`, `12`, `17`, `22`.",
          ),
        },
        {
          code: `
l1 = [0, 1, 2, 3, 4, 5, 6]

l2 = [x * 4 for x in l1 if x % 3 == 1]

for x in l2 :
    print(x)
`,
          reponse: "4\n16",
          explication: l(
            "1. La condition `x % 3 == 1` garde : `1 4`.",
            "2. L'expression `x * 4` est appliquée à chaque valeur gardée.",
            "3. Affichage : `4`, `16`.",
          ),
        },
      ],
    },


    // ─────────────────────────────────────────────────────────────── Défis (3 tirés parmi 15)
    {
      id: "defi-formes-compactes",
      defi: true,
      nombre: 3,
      notion: "enumerate + if compact + compréhension + listes",
      justification: l(
        "Défi : il faut combiner plusieurs notions (`enumerate`, `if` compact, compréhension de liste, tranches",
        "et boucles). Construisez d'abord chaque liste, puis suivez l'affichage.",
      ),
      variantes: [
        {
          code: `
noms = ["Ana", "Bo", "Cam"]
for i, nom in enumerate(noms):
    if i % 2 == 0:
        print(i, nom)
`,
          reponse: "0 Ana\n2 Cam",
          explication: l(
            "1. `enumerate` donne l'indice et l'élément : (0, Ana), (1, Bo), (2, Cam).",
            "2. Seuls les indices pairs, 0 et 2, sont affichés.",
            "3. Affichage : `0 Ana`, `2 Cam`.",
          ),
        },
        {
          code: `
notes = [45, 80, 62]
res = ["ok" if n >= 60 else "non" for n in notes]
for r in res:
    print(r)
`,
          reponse: "non\nok\nok",
          explication: l(
            "1. Le `if` compact choisit un mot pour **chaque** note.",
            "2. 45 → `non` ; 80 → `ok` ; 62 → `ok`.",
            "3. Affichage : `non`, `ok`, `ok`.",
          ),
        },
        {
          code: `
l = [1, 2, 3, 4, 5]
c = [x * x for x in l if x > 2]
print(sum(c), len(c))
`,
          reponse: "50 3",
          explication: l(
            "1. On garde 3, 4 et 5, puis on les met au carré : 9, 16, 25.",
            "2. La somme est `50` et il y a `3` éléments.",
            "3. Affichage : `50 3`.",
          ),
        },
        {
          code: `
mots = ["chat", "ours", "lama", "lynx"]
for i, m in enumerate(mots[1:3]):
    print(i, m)
`,
          reponse: "0 ours\n1 lama",
          explication: l(
            "1. La tranche `mots[1:3]` contient `ours` et `lama`.",
            "2. `enumerate` recommence à 0 sur la tranche.",
            "3. Affichage : `0 ours`, `1 lama`.",
          ),
        },
        {
          code: `
t = [[1, 2], [3, 4], [5, 6]]
p = [s[1] for s in t]
for x in p[1:]:
    print(x)
`,
          reponse: "4\n6",
          explication: l(
            "1. La compréhension prend le 2e élément de chaque sous-liste : 2, 4, 6.",
            "2. `p[1:]` commence à l'indice 1 : `4`, `6`.",
            "3. Affichage : `4`, `6`.",
          ),
        },
        {
          code: `
ages = [12, 30, 17, 45]
majeurs = [a for a in ages if a >= 18]
texte = "plusieurs" if len(majeurs) > 1 else "un"
print(len(majeurs), texte)
`,
          reponse: "2 plusieurs",
          explication: l(
            "1. Les majeurs sont 30 et 45 : `2`.",
            "2. Comme 2 > 1, le `if` compact choisit `plusieurs`.",
            "3. Affichage : `2 plusieurs`.",
          ),
        },
        {
          code: `
l = [8, 3, 6]
for i, v in enumerate(l):
    s = "pair" if v % 2 == 0 else "impair"
    print(s, i)
`,
          reponse: "pair 0\nimpair 1\npair 2",
          explication: l(
            "1. 8 est pair, 3 est impair, 6 est pair.",
            "2. Chaque mot est suivi de l'indice : 0, 1, 2.",
            "3. Affichage : `pair 0`, `impair 1`, `pair 2`.",
          ),
        },
        {
          code: `
n = [4, 9, 2, 7]
maxi = 0
for i, v in enumerate(n):
    if v > maxi:
        maxi = v
        pos = i
print(maxi, pos)
`,
          reponse: "9 1",
          explication: l(
            "1. La boucle garde la plus grande valeur vue et son indice.",
            "2. Le maximum est `9`, à l'indice `1`.",
            "3. Affichage : `9 1`.",
          ),
        },
        {
          code: `
a = [x for x in range(10) if x % 3 == 0]
for v in a[1:3]:
    print(v)
print(len(a))
`,
          reponse: "3\n6\n4",
          explication: l(
            "1. `a` contient 0, 3, 6, 9.",
            "2. `a[1:3]` → `3`, `6`, et la longueur est `4`.",
            "3. Affichage : `3`, `6`, `4`.",
          ),
        },
        {
          code: `
temps = [-5, 12, -1, 20]
pos = [t if t > 0 else 0 for t in temps]
for p in pos:
    print(p)
`,
          reponse: "0\n12\n0\n20",
          explication: l(
            "1. Les valeurs négatives sont remplacées par 0.",
            "2. Les valeurs positives restent inchangées.",
            "3. Affichage : `0`, `12`, `0`, `20`.",
          ),
        },
        {
          code: `
grille = [[1, 2, 3], [4, 5, 6]]
total = 0
for ligne in grille:
    total += ligne[-1]
    print(total)
`,
          reponse: "3\n9",
          explication: l(
            "1. On ajoute le dernier élément de chaque ligne : 3, puis 6.",
            "2. `total` vaut `3`, puis `9`.",
            "3. Affichage : `3`, `9`.",
          ),
        },
        {
          code: `
prenoms = ["li", "noa", "zoe"]
longs = [p.upper() for p in prenoms if len(p) > 2]
for i, p in enumerate(longs):
    print(i + 1, p)
`,
          reponse: "1 NOA\n2 ZOE",
          explication: l(
            "1. Seuls `noa` et `zoe` ont plus de 2 lettres ; ils passent en majuscules.",
            "2. `i + 1` numérote à partir de 1.",
            "3. Affichage : `1 NOA`, `2 ZOE`.",
          ),
        },
        {
          code: `
ligne = "7,3,5"
valeurs = [int(v) for v in ligne.split(",")]
print(sum(valeurs), max(valeurs))
`,
          reponse: "15 7",
          explication: l(
            "1. `split(\",\")` découpe le texte en `\"7\"`, `\"3\"` et `\"5\"`.",
            "2. Après conversion : somme `15`, maximum `7`.",
            "3. Affichage : `15 7`.",
          ),
        },
        {
          code: `
stock = [3, 0, 5]
for i, q in enumerate(stock):
    print(i if q > 0 else "vide")
`,
          reponse: "0\nvide\n2",
          explication: l(
            "1. On affiche l'indice si la quantité est positive.",
            "2. L'indice 1 a une quantité de 0 : `vide`.",
            "3. Affichage : `0`, `vide`, `2`.",
          ),
        },
        {
          code: `
l = [2, 5, 8, 11]
a = [x for x in l if x % 2 == 0]
b = [x for x in l if x % 2 == 1]
r = "a" if sum(a) > sum(b) else "b"
print(sum(a), sum(b), r)
`,
          reponse: "10 16 b",
          explication: l(
            "1. Pairs : 2 + 8 = `10`. Impairs : 5 + 11 = `16`.",
            "2. 10 n'est pas plus grand que 16 : on obtient `b`.",
            "3. Affichage : `10 16 b`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

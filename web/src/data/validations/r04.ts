import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 4 (conditions, while et raise).
 *
 * Questions reprises du formulaire Google R04, plus celles sur `while` et l'affectation
 * composée (auparavant dans le formulaire R05). La question sur le `if` compact est passée
 * en R09 et celle sur `try/except` en R05.
 * Dix variantes par question, et une banque de 15 défis dont 3 sont tirés à chaque tentative.
 * Vérification : node scripts/verifier-validations.js r04
 */
const questionnaire: Questionnaire = {
  id: "r04",
  titre: "Rencontre 4 · Conditions, while et raise",
  seuilReussite: 90,
  consignes: CONSIGNES_SORTIE,
  questions: [
    {
      id: "expressions-booleennes",
      notion: "Expressions booléennes (and, or, not)",
      lien: "?onglet=expressions",
      justification: l(
        "Vérifie que vous savez évaluer une expression booléenne :",
        "",
        "- les comparaisons (`>`, `<`, `!=`) et les calculs sont évalués **avant** `and`, `or` et `not` ;",
        "- `or` est vrai si **au moins une** partie est vraie, `and` seulement si **les deux** le sont ;",
        "- `not` inverse la valeur.",
      ),
      variantes: [
        {
          code: `
a = 10
b = 20
c = 30
print(a > 10 or a < b, end=" ")
print(a < b and b - 10 != b, end=" ")
print(not a < b, end=" ")
`,
          reponse: "True True False",
          explication: l(
            "1. `a > 10` → `False` (10 n'est pas plus grand que 10), `a < b` → `True`. `False or True` → `True`.",
            "2. `a < b` → `True` ; `b - 10 != b` → `10 != 20` → `True`. `True and True` → `True`.",
            "3. `a < b` → `True`, donc `not True` → `False`.",
            "4. Affichage : `True True False`.",
          ),
        },
        {
          code: `
a = 5
b = 15
c = 25
print(a > 5 or a < b, end=" ")
print(a < b and b - 5 != b, end=" ")
print(not a < b, end=" ")
`,
          reponse: "True True False",
          explication: l(
            "1. `a > 5` → `False` (`a` vaut exactement 5) ; `a < b` → `True`. Le `or` donne `True`.",
            "2. `a < b` → `True` ; `b - 5 != b` → `10 != 15` → `True`. Le `and` donne `True`.",
            "3. `a < b` → `True`, et `not` inverse : `False`.",
            "4. Affichage : `True True False`.",
          ),
        },
        {
          code: `
a = 2
b = 8
c = 9
print(a > 2 or a < b, end=" ")
print(a < b and b - 2 != b, end=" ")
print(not a > b, end=" ")
`,
          reponse: "True True True",
          explication: l(
            "1. `a > 2` → `False` (`a` vaut exactement 2) ; `a < b` → `True`. Le `or` donne `True`.",
            "2. `a < b` → `True` ; `b - 2 != b` → `6 != 8` → `True`. Le `and` donne `True`.",
            "3. `a > b` → `False`, et `not` inverse : `True`.",
            "4. Affichage : `True True True`.",
          ),
        },
        {
          code: `
a = 20
b = 30
c = 40
print(a > 20 or a < b, end=" ")
print(a < b and b - 20 != b, end=" ")
print(not a == b, end=" ")
`,
          reponse: "True True True",
          explication: l(
            "1. `a > 20` → `False` (`a` vaut exactement 20) ; `a < b` → `True`. Le `or` donne `True`.",
            "2. `a < b` → `True` ; `b - 20 != b` → `10 != 30` → `True`. Le `and` donne `True`.",
            "3. `a == b` → `False`, et `not` inverse : `True`.",
            "4. Affichage : `True True True`.",
          ),
        },
        {
          code: `
a = 30
b = 10
c = 50
print(a > 30 or a < b, end=" ")
print(a < b and b - 30 != b, end=" ")
print(not a < b, end=" ")
`,
          reponse: "False False True",
          explication: l(
            "1. `a > 30` → `False` (`a` vaut exactement 30) ; `a < b` → `False`. Le `or` donne `False`.",
            "2. `a < b` → `False` ; `b - 30 != b` → `-20 != 10` → `True`. Le `and` donne `False`.",
            "3. `a < b` → `False`, et `not` inverse : `True`.",
            "4. Affichage : `False False True`.",
          ),
        },
        {
          code: `
a = 3
b = 4
c = 5
print(a > 3 or a < b, end=" ")
print(a < b and b - 3 != b, end=" ")
print(not a >= b, end=" ")
`,
          reponse: "True True True",
          explication: l(
            "1. `a > 3` → `False` (`a` vaut exactement 3) ; `a < b` → `True`. Le `or` donne `True`.",
            "2. `a < b` → `True` ; `b - 3 != b` → `1 != 4` → `True`. Le `and` donne `True`.",
            "3. `a >= b` → `False`, et `not` inverse : `True`.",
            "4. Affichage : `True True True`.",
          ),
        },
        {
          code: `
a = 15
b = 25
c = 35
print(a > 15 or a < b, end=" ")
print(a < b and b - 15 != b, end=" ")
print(not a != b, end=" ")
`,
          reponse: "True True False",
          explication: l(
            "1. `a > 15` → `False` (`a` vaut exactement 15) ; `a < b` → `True`. Le `or` donne `True`.",
            "2. `a < b` → `True` ; `b - 15 != b` → `10 != 25` → `True`. Le `and` donne `True`.",
            "3. `a != b` → `True`, et `not` inverse : `False`.",
            "4. Affichage : `True True False`.",
          ),
        },
        {
          code: `
a = 50
b = 40
c = 60
print(a > 50 or a < b, end=" ")
print(a < b and b - 50 != b, end=" ")
print(not a > b, end=" ")
`,
          reponse: "False False False",
          explication: l(
            "1. `a > 50` → `False` (`a` vaut exactement 50) ; `a < b` → `False`. Le `or` donne `False`.",
            "2. `a < b` → `False` ; `b - 50 != b` → `-10 != 40` → `True`. Le `and` donne `False`.",
            "3. `a > b` → `True`, et `not` inverse : `False`.",
            "4. Affichage : `False False False`.",
          ),
        },
        {
          code: `
a = 1
b = 9
c = 7
print(a > 1 or a < b, end=" ")
print(a < b and b - 1 != b, end=" ")
print(not a <= b, end=" ")
`,
          reponse: "True True False",
          explication: l(
            "1. `a > 1` → `False` (`a` vaut exactement 1) ; `a < b` → `True`. Le `or` donne `True`.",
            "2. `a < b` → `True` ; `b - 1 != b` → `8 != 9` → `True`. Le `and` donne `True`.",
            "3. `a <= b` → `True`, et `not` inverse : `False`.",
            "4. Affichage : `True True False`.",
          ),
        },
        {
          code: `
a = 100
b = 200
c = 300
print(a > 100 or a < b, end=" ")
print(a < b and b - 100 != b, end=" ")
print(not a == b, end=" ")
`,
          reponse: "True True True",
          explication: l(
            "1. `a > 100` → `False` (`a` vaut exactement 100) ; `a < b` → `True`. Le `or` donne `True`.",
            "2. `a < b` → `True` ; `b - 100 != b` → `100 != 200` → `True`. Le `and` donne `True`.",
            "3. `a == b` → `False`, et `not` inverse : `True`.",
            "4. Affichage : `True True True`.",
          ),
        },
      ],
    },
    {
      id: "if-faux",
      notion: "if dont la condition est fausse",
      lien: "?onglet=if",
      justification: l(
        "Vérifie que vous savez que le bloc indenté sous un `if` est **sauté** quand la condition est fausse,",
        "et que l'exécution reprend à la première ligne non indentée.",
        "",
        "Piège : quand `a` vaut `n`, `a > n` est **faux** (pas strictement plus grand).",
      ),
      variantes: [
        {
          code: `
a = 2
print("a", end=" ")
if a > 2 :
    print("b", end=" ")
print("c", end=" ")
`,
          reponse: "a c",
          explication: l(
            "1. Affiche `a`.",
            "2. `a > 2` → `2 > 2` → `False` : la ligne 4 est sautée.",
            "3. La ligne 5 n'est pas dans le `if` : elle s'exécute toujours → `c`.",
            "4. Affichage : `a c`.",
          ),
        },
        {
          code: `
a = 5
print("a", end=" ")
if a > 5 :
    print("b", end=" ")
print("c", end=" ")
`,
          reponse: "a c",
          explication: l(
            "1. Affiche `a`.",
            "2. `a > 5` → `5 > 5` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `c`.",
            "4. Affichage : `a c`.",
          ),
        },
        {
          code: `
a = 3
print("d", end=" ")
if a < 3 :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "d f",
          explication: l(
            "1. Affiche `d`.",
            "2. `a < 3` → `3 < 3` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `f`.",
            "4. Affichage : `d f`.",
          ),
        },
        {
          code: `
a = 10
print("x", end=" ")
if a > 10 :
    print("y", end=" ")
print("z", end=" ")
`,
          reponse: "x z",
          explication: l(
            "1. Affiche `x`.",
            "2. `a > 10` → `10 > 10` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `z`.",
            "4. Affichage : `x z`.",
          ),
        },
        {
          code: `
a = 7
print("m", end=" ")
if a != 7 :
    print("n", end=" ")
print("p", end=" ")
`,
          reponse: "m p",
          explication: l(
            "1. Affiche `m`.",
            "2. `a != 7` → `7 != 7` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `p`.",
            "4. Affichage : `m p`.",
          ),
        },
        {
          code: `
a = 4
print("r", end=" ")
if a < 4 :
    print("s", end=" ")
print("t", end=" ")
`,
          reponse: "r t",
          explication: l(
            "1. Affiche `r`.",
            "2. `a < 4` → `4 < 4` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `t`.",
            "4. Affichage : `r t`.",
          ),
        },
        {
          code: `
a = 8
print("1", end=" ")
if a > 8 :
    print("2", end=" ")
print("3", end=" ")
`,
          reponse: "1 3",
          explication: l(
            "1. Affiche `1`.",
            "2. `a > 8` → `8 > 8` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `3`.",
            "4. Affichage : `1 3`.",
          ),
        },
        {
          code: `
a = 6
print("go", end=" ")
if a != 6 :
    print("non", end=" ")
print("fin", end=" ")
`,
          reponse: "go fin",
          explication: l(
            "1. Affiche `go`.",
            "2. `a != 6` → `6 != 6` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `fin`.",
            "4. Affichage : `go fin`.",
          ),
        },
        {
          code: `
a = 1
print("u", end=" ")
if a < 1 :
    print("v", end=" ")
print("w", end=" ")
`,
          reponse: "u w",
          explication: l(
            "1. Affiche `u`.",
            "2. `a < 1` → `1 < 1` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `w`.",
            "4. Affichage : `u w`.",
          ),
        },
        {
          code: `
a = 20
print("k", end=" ")
if a > 20 :
    print("l", end=" ")
print("m", end=" ")
`,
          reponse: "k m",
          explication: l(
            "1. Affiche `k`.",
            "2. `a > 20` → `20 > 20` → `False` : le bloc du `if` est sauté.",
            "3. La dernière ligne n'est pas dans le `if` : elle affiche toujours `m`.",
            "4. Affichage : `k m`.",
          ),
        },
      ],
    },
    {
      id: "if-vrai-superieur-egal",
      notion: "Opérateur >= dans un if",
      lien: "?onglet=if",
      justification: l(
        "Vérifie la différence entre `>` (strictement plus grand) et `>=` (plus grand **ou égal**) :",
        "quand `a` vaut `n`, `a >= n` est **vrai**.",
      ),
      variantes: [
        {
          code: `
a = 2
print("a", end=" ")
if a >= 2 :
    print("b", end=" ")
print("c", end=" ")
`,
          reponse: "a b c",
          explication: l(
            "1. Affiche `a`.",
            "2. `a >= 2` → `2 >= 2` → `True` : le bloc du `if` s'exécute → `b`.",
            "3. Affiche `c`. Affichage : `a b c`.",
          ),
        },
        {
          code: `
a = 5
print("a", end=" ")
if a >= 5 :
    print("b", end=" ")
print("c", end=" ")
`,
          reponse: "a b c",
          explication: l(
            "1. Affiche `a`.",
            "2. `a >= 5` → `5 >= 5` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `b`.",
            "3. Affiche ensuite `c`.",
            "4. Affichage : `a b c`.",
          ),
        },
        {
          code: `
a = 3
print("d", end=" ")
if a <= 3 :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "d e f",
          explication: l(
            "1. Affiche `d`.",
            "2. `a <= 3` → `3 <= 3` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `e`.",
            "3. Affiche ensuite `f`.",
            "4. Affichage : `d e f`.",
          ),
        },
        {
          code: `
a = 10
print("x", end=" ")
if a >= 10 :
    print("y", end=" ")
print("z", end=" ")
`,
          reponse: "x y z",
          explication: l(
            "1. Affiche `x`.",
            "2. `a >= 10` → `10 >= 10` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `y`.",
            "3. Affiche ensuite `z`.",
            "4. Affichage : `x y z`.",
          ),
        },
        {
          code: `
a = 7
print("m", end=" ")
if a == 7 :
    print("n", end=" ")
print("p", end=" ")
`,
          reponse: "m n p",
          explication: l(
            "1. Affiche `m`.",
            "2. `a == 7` → `7 == 7` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `n`.",
            "3. Affiche ensuite `p`.",
            "4. Affichage : `m n p`.",
          ),
        },
        {
          code: `
a = 4
print("r", end=" ")
if a <= 4 :
    print("s", end=" ")
print("t", end=" ")
`,
          reponse: "r s t",
          explication: l(
            "1. Affiche `r`.",
            "2. `a <= 4` → `4 <= 4` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `s`.",
            "3. Affiche ensuite `t`.",
            "4. Affichage : `r s t`.",
          ),
        },
        {
          code: `
a = 8
print("1", end=" ")
if a >= 8 :
    print("2", end=" ")
print("3", end=" ")
`,
          reponse: "1 2 3",
          explication: l(
            "1. Affiche `1`.",
            "2. `a >= 8` → `8 >= 8` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `2`.",
            "3. Affiche ensuite `3`.",
            "4. Affichage : `1 2 3`.",
          ),
        },
        {
          code: `
a = 6
print("go", end=" ")
if a == 6 :
    print("oui", end=" ")
print("fin", end=" ")
`,
          reponse: "go oui fin",
          explication: l(
            "1. Affiche `go`.",
            "2. `a == 6` → `6 == 6` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `oui`.",
            "3. Affiche ensuite `fin`.",
            "4. Affichage : `go oui fin`.",
          ),
        },
        {
          code: `
a = 1
print("u", end=" ")
if a <= 1 :
    print("v", end=" ")
print("w", end=" ")
`,
          reponse: "u v w",
          explication: l(
            "1. Affiche `u`.",
            "2. `a <= 1` → `1 <= 1` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `v`.",
            "3. Affiche ensuite `w`.",
            "4. Affichage : `u v w`.",
          ),
        },
        {
          code: `
a = 20
print("k", end=" ")
if a >= 20 :
    print("l", end=" ")
print("m", end=" ")
`,
          reponse: "k l m",
          explication: l(
            "1. Affiche `k`.",
            "2. `a >= 20` → `20 >= 20` → `True` (l'égalité suffit) : le bloc du `if` s'exécute → `l`.",
            "3. Affiche ensuite `m`.",
            "4. Affichage : `k l m`.",
          ),
        },
      ],
    },
    {
      id: "if-else",
      notion: "if / else",
      lien: "?onglet=else",
      justification: l(
        "Vérifie qu'avec `if` / `else`, **exactement un** des deux blocs s'exécute :",
        "celui du `if` si la condition est vraie, sinon celui du `else`.",
      ),
      variantes: [
        {
          code: `
a = 2
print("a", end=" ")
if a > 2 :
    print("b", end=" ")
else :
    print("c", end=" ")
print("d", end=" ")
`,
          reponse: "a c d",
          explication: l(
            "1. Affiche `a`.",
            "2. `2 > 2` → `False` : le bloc du `else` s'exécute → `c`.",
            "3. Affiche `d`. Affichage : `a c d`.",
          ),
        },
        {
          code: `
a = 5
print("a", end=" ")
if a > 3 :
    print("b", end=" ")
else :
    print("c", end=" ")
print("d", end=" ")
`,
          reponse: "a b d",
          explication: l(
            "1. Affiche `a`.",
            "2. `5 > 3` → `True` : c'est le bloc du `if` qui s'exécute → `b`.",
            "3. Affiche `d`.",
            "4. Affichage : `a b d`.",
          ),
        },
        {
          code: `
a = 4
print("a", end=" ")
if a < 4 :
    print("b", end=" ")
else :
    print("c", end=" ")
print("d", end=" ")
`,
          reponse: "a c d",
          explication: l(
            "1. Affiche `a`.",
            "2. `4 < 4` → `False` : c'est le bloc du `else` qui s'exécute → `c`.",
            "3. Affiche `d`.",
            "4. Affichage : `a c d`.",
          ),
        },
        {
          code: `
a = 7
print("e", end=" ")
if a > 9 :
    print("f", end=" ")
else :
    print("g", end=" ")
print("h", end=" ")
`,
          reponse: "e g h",
          explication: l(
            "1. Affiche `e`.",
            "2. `7 > 9` → `False` : c'est le bloc du `else` qui s'exécute → `g`.",
            "3. Affiche `h`.",
            "4. Affichage : `e g h`.",
          ),
        },
        {
          code: `
a = 8
print("m", end=" ")
if a == 8 :
    print("n", end=" ")
else :
    print("p", end=" ")
print("q", end=" ")
`,
          reponse: "m n q",
          explication: l(
            "1. Affiche `m`.",
            "2. `8 == 8` → `True` : c'est le bloc du `if` qui s'exécute → `n`.",
            "3. Affiche `q`.",
            "4. Affichage : `m n q`.",
          ),
        },
        {
          code: `
a = 6
print("r", end=" ")
if a < 2 :
    print("s", end=" ")
else :
    print("t", end=" ")
print("u", end=" ")
`,
          reponse: "r t u",
          explication: l(
            "1. Affiche `r`.",
            "2. `6 < 2` → `False` : c'est le bloc du `else` qui s'exécute → `t`.",
            "3. Affiche `u`.",
            "4. Affichage : `r t u`.",
          ),
        },
        {
          code: `
a = 10
print("1", end=" ")
if a >= 10 :
    print("2", end=" ")
else :
    print("3", end=" ")
print("4", end=" ")
`,
          reponse: "1 2 4",
          explication: l(
            "1. Affiche `1`.",
            "2. `10 >= 10` → `True` : c'est le bloc du `if` qui s'exécute → `2`.",
            "3. Affiche `4`.",
            "4. Affichage : `1 2 4`.",
          ),
        },
        {
          code: `
a = 3
print("w", end=" ")
if a != 3 :
    print("x", end=" ")
else :
    print("y", end=" ")
print("z", end=" ")
`,
          reponse: "w y z",
          explication: l(
            "1. Affiche `w`.",
            "2. `3 != 3` → `False` : c'est le bloc du `else` qui s'exécute → `y`.",
            "3. Affiche `z`.",
            "4. Affichage : `w y z`.",
          ),
        },
        {
          code: `
a = 12
print("k", end=" ")
if a <= 11 :
    print("l", end=" ")
else :
    print("m", end=" ")
print("n", end=" ")
`,
          reponse: "k m n",
          explication: l(
            "1. Affiche `k`.",
            "2. `12 <= 11` → `False` : c'est le bloc du `else` qui s'exécute → `m`.",
            "3. Affiche `n`.",
            "4. Affichage : `k m n`.",
          ),
        },
        {
          code: `
a = 9
print("5", end=" ")
if a > 1 :
    print("6", end=" ")
else :
    print("7", end=" ")
print("8", end=" ")
`,
          reponse: "5 6 8",
          explication: l(
            "1. Affiche `5`.",
            "2. `9 > 1` → `True` : c'est le bloc du `if` qui s'exécute → `6`.",
            "3. Affiche `8`.",
            "4. Affichage : `5 6 8`.",
          ),
        },
      ],
    },
    {
      id: "elif-premiere-vraie",
      notion: "Chaîne if / elif / else",
      lien: "?onglet=elif",
      justification: l(
        "Vérifie que, dans une chaîne `if` / `elif` / `else`, Python exécute **seulement le premier bloc**",
        "dont la condition est vraie, puis saute tous les autres, même si leur condition est vraie aussi.",
      ),
      variantes: [
        {
          code: `
a = 6
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
elif a > 5 :
    print("c", end=" ")
elif a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a c f",
          explication: l(
            "1. Affiche `a`.",
            "2. `6 > 10` → faux. `6 > 5` → vrai : affiche `c`.",
            "3. `6 > 3` est vrai aussi, mais ce `elif` est **sauté** : un bloc de la chaîne a déjà été exécuté.",
            "4. Affiche `f`. Affichage : `a c f`.",
          ),
        },
        {
          code: `
a = 12
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
elif a > 5 :
    print("c", end=" ")
elif a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a b f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `12 > 10` → `True`, `12 > 5` → `True`, `12 > 3` → `True`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `b`.",
            "4. Affiche `f`.",
            "5. Affichage : `a b f`.",
          ),
        },
        {
          code: `
a = 4
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
elif a > 5 :
    print("c", end=" ")
elif a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `4 > 10` → `False`, `4 > 5` → `False`, `4 > 3` → `True`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a d f`.",
          ),
        },
        {
          code: `
a = 2
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
elif a > 5 :
    print("c", end=" ")
elif a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a e f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `2 > 10` → `False`, `2 > 5` → `False`, `2 > 3` → `False`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `e`.",
            "4. Affiche `f`.",
            "5. Affichage : `a e f`.",
          ),
        },
        {
          code: `
a = 8
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
elif a > 7 :
    print("c", end=" ")
elif a > 1 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a c f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `8 > 20` → `False`, `8 > 7` → `True`, `8 > 1` → `True`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `c`.",
            "4. Affiche `f`.",
            "5. Affichage : `a c f`.",
          ),
        },
        {
          code: `
a = 15
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
elif a > 10 :
    print("c", end=" ")
elif a > 5 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a c f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `15 > 20` → `False`, `15 > 10` → `True`, `15 > 5` → `True`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `c`.",
            "4. Affiche `f`.",
            "5. Affichage : `a c f`.",
          ),
        },
        {
          code: `
a = 25
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
elif a > 10 :
    print("c", end=" ")
elif a > 5 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a b f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `25 > 20` → `True`, `25 > 10` → `True`, `25 > 5` → `True`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `b`.",
            "4. Affiche `f`.",
            "5. Affichage : `a b f`.",
          ),
        },
        {
          code: `
a = 7
print("a", end=" ")
if a > 9 :
    print("b", end=" ")
elif a > 7 :
    print("c", end=" ")
elif a > 4 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `7 > 9` → `False`, `7 > 7` → `False`, `7 > 4` → `True`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a d f`.",
          ),
        },
        {
          code: `
a = 50
print("a", end=" ")
if a > 40 :
    print("b", end=" ")
elif a > 30 :
    print("c", end=" ")
elif a > 20 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a b f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `50 > 40` → `True`, `50 > 30` → `True`, `50 > 20` → `True`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `b`.",
            "4. Affiche `f`.",
            "5. Affichage : `a b f`.",
          ),
        },
        {
          code: `
a = 6
print("a", end=" ")
if a > 8 :
    print("b", end=" ")
elif a > 6 :
    print("c", end=" ")
elif a > 6 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a e f",
          explication: l(
            "1. Affiche `a`.",
            "2. Les conditions sont testées dans l'ordre : `6 > 8` → `False`, `6 > 6` → `False`, `6 > 6` → `False`.",
            "3. **Seul** le bloc de la première condition vraie (sinon le `else`) s'exécute : `e`.",
            "4. Affiche `f`.",
            "5. Affichage : `a e f`.",
          ),
        },
      ],
    },
    {
      id: "if-ou-elif",
      notion: "Plusieurs if indépendants (if ou elif?)",
      lien: "?onglet=comparaison",
      justification: l(
        "Vérifie la différence entre une chaîne `if` / `elif` et des `if` **indépendants** :",
        "chaque `if` est testé séparément, et un `else` appartient seulement au `if` juste au-dessus de lui.",
      ),
      variantes: [
        {
          code: `
a = 6
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
if a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a c d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `6 > 10` → faux, rien.",
            "3. Deuxième `if` (indépendant) : `6 > 5` → vrai, affiche `c`.",
            "4. Troisième `if` (indépendant) : `6 > 3` → vrai, affiche `d`. Le `else` n'appartient qu'à ce `if` : il est sauté.",
            "5. Affiche `f`. Affichage : `a c d f`.",
          ),
        },
        {
          code: `
a = 12
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
if a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a b c d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `12 > 10` → `True`. Deuxième (indépendant) : `12 > 5` → `True`.",
            "3. Troisième : `12 > 3` → `True` ; son `else` n'appartient qu'à lui, on affiche donc `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a b c d f`.",
          ),
        },
        {
          code: `
a = 4
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
if a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `4 > 10` → `False`. Deuxième (indépendant) : `4 > 5` → `False`.",
            "3. Troisième : `4 > 3` → `True` ; son `else` n'appartient qu'à lui, on affiche donc `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a d f`.",
          ),
        },
        {
          code: `
a = 2
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
if a > 3 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a e f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `2 > 10` → `False`. Deuxième (indépendant) : `2 > 5` → `False`.",
            "3. Troisième : `2 > 3` → `False` ; son `else` n'appartient qu'à lui, on affiche donc `e`.",
            "4. Affiche `f`.",
            "5. Affichage : `a e f`.",
          ),
        },
        {
          code: `
a = 8
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
if a > 7 :
    print("c", end=" ")
if a > 1 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a c d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `8 > 20` → `False`. Deuxième (indépendant) : `8 > 7` → `True`.",
            "3. Troisième : `8 > 1` → `True` ; son `else` n'appartient qu'à lui, on affiche donc `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a c d f`.",
          ),
        },
        {
          code: `
a = 15
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
if a > 10 :
    print("c", end=" ")
if a > 5 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a c d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `15 > 20` → `False`. Deuxième (indépendant) : `15 > 10` → `True`.",
            "3. Troisième : `15 > 5` → `True` ; son `else` n'appartient qu'à lui, on affiche donc `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a c d f`.",
          ),
        },
        {
          code: `
a = 25
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
if a > 10 :
    print("c", end=" ")
if a > 5 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a b c d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `25 > 20` → `True`. Deuxième (indépendant) : `25 > 10` → `True`.",
            "3. Troisième : `25 > 5` → `True` ; son `else` n'appartient qu'à lui, on affiche donc `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a b c d f`.",
          ),
        },
        {
          code: `
a = 7
print("a", end=" ")
if a > 9 :
    print("b", end=" ")
if a > 7 :
    print("c", end=" ")
if a > 4 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `7 > 9` → `False`. Deuxième (indépendant) : `7 > 7` → `False`.",
            "3. Troisième : `7 > 4` → `True` ; son `else` n'appartient qu'à lui, on affiche donc `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a d f`.",
          ),
        },
        {
          code: `
a = 50
print("a", end=" ")
if a > 40 :
    print("b", end=" ")
if a > 30 :
    print("c", end=" ")
if a > 20 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a b c d f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `50 > 40` → `True`. Deuxième (indépendant) : `50 > 30` → `True`.",
            "3. Troisième : `50 > 20` → `True` ; son `else` n'appartient qu'à lui, on affiche donc `d`.",
            "4. Affiche `f`.",
            "5. Affichage : `a b c d f`.",
          ),
        },
        {
          code: `
a = 6
print("a", end=" ")
if a > 8 :
    print("b", end=" ")
if a > 3 :
    print("c", end=" ")
if a > 6 :
    print("d", end=" ")
else :
    print("e", end=" ")
print("f", end=" ")
`,
          reponse: "a c e f",
          explication: l(
            "1. Affiche `a`.",
            "2. Premier `if` : `6 > 8` → `False`. Deuxième (indépendant) : `6 > 3` → `True`.",
            "3. Troisième : `6 > 6` → `False` ; son `else` n'appartient qu'à lui, on affiche donc `e`.",
            "4. Affiche `f`.",
            "5. Affichage : `a c e f`.",
          ),
        },
      ],
    },
    {
      id: "conditions-imbriquees",
      notion: "Conditions imbriquées",
      lien: "?onglet=imbrication",
      justification: l(
        "Vérifie que vous savez suivre des conditions **imbriquées** : le `if` intérieur n'est testé que si",
        "le `if` extérieur est vrai. L'indentation indique à quel bloc appartient chaque ligne.",
      ),
      variantes: [
        {
          code: `
a = 6
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
    if a >= 6 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 3 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a c d f g i",
          explication: l(
            "1. Affiche `a`. `6 > 10` → faux.",
            "2. `6 > 5` → vrai : affiche `c`, puis teste le `if` intérieur : `6 >= 6` → vrai, affiche `d`. Ligne 11 (dans le bloc extérieur) : affiche `f`.",
            "3. `6 > 3` → vrai : affiche `g` (le `else` est sauté).",
            "4. Affiche `i`. Affichage : `a c d f g i`.",
          ),
        },
        {
          code: `
a = 12
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
    if a >= 6 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 3 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a b c d f g i",
          explication: l(
            "1. Affiche `a`. `12 > 10` → `True`.",
            "2. `12 > 5` → `True` : on entre dans le bloc (c, puis d ou e selon `a >= 6`, puis f).",
            "3. `12 > 3` → `True` : affiche `g`.",
            "4. Affiche `i`.",
            "5. Affichage : `a b c d f g i`.",
          ),
        },
        {
          code: `
a = 6
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
    if a >= 8 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 3 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a c e f g i",
          explication: l(
            "1. Affiche `a`. `6 > 10` → `False`.",
            "2. `6 > 5` → `True` : on entre dans le bloc (c, puis d ou e selon `a >= 8`, puis f).",
            "3. `6 > 3` → `True` : affiche `g`.",
            "4. Affiche `i`.",
            "5. Affichage : `a c e f g i`.",
          ),
        },
        {
          code: `
a = 4
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
    if a >= 6 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 3 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a g i",
          explication: l(
            "1. Affiche `a`. `4 > 10` → `False`.",
            "2. `4 > 5` → `False` : tout le bloc imbriqué est sauté.",
            "3. `4 > 3` → `True` : affiche `g`.",
            "4. Affiche `i`.",
            "5. Affichage : `a g i`.",
          ),
        },
        {
          code: `
a = 2
print("a", end=" ")
if a > 10 :
    print("b", end=" ")
if a > 5 :
    print("c", end=" ")
    if a >= 6 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 3 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a h i",
          explication: l(
            "1. Affiche `a`. `2 > 10` → `False`.",
            "2. `2 > 5` → `False` : tout le bloc imbriqué est sauté.",
            "3. `2 > 3` → `False` : affiche `h`.",
            "4. Affiche `i`.",
            "5. Affichage : `a h i`.",
          ),
        },
        {
          code: `
a = 8
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
if a > 7 :
    print("c", end=" ")
    if a >= 8 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 1 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a c d f g i",
          explication: l(
            "1. Affiche `a`. `8 > 20` → `False`.",
            "2. `8 > 7` → `True` : on entre dans le bloc (c, puis d ou e selon `a >= 8`, puis f).",
            "3. `8 > 1` → `True` : affiche `g`.",
            "4. Affiche `i`.",
            "5. Affichage : `a c d f g i`.",
          ),
        },
        {
          code: `
a = 15
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
if a > 10 :
    print("c", end=" ")
    if a >= 18 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 5 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a c e f g i",
          explication: l(
            "1. Affiche `a`. `15 > 20` → `False`.",
            "2. `15 > 10` → `True` : on entre dans le bloc (c, puis d ou e selon `a >= 18`, puis f).",
            "3. `15 > 5` → `True` : affiche `g`.",
            "4. Affiche `i`.",
            "5. Affichage : `a c e f g i`.",
          ),
        },
        {
          code: `
a = 25
print("a", end=" ")
if a > 20 :
    print("b", end=" ")
if a > 10 :
    print("c", end=" ")
    if a >= 30 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 5 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a b c e f g i",
          explication: l(
            "1. Affiche `a`. `25 > 20` → `True`.",
            "2. `25 > 10` → `True` : on entre dans le bloc (c, puis d ou e selon `a >= 30`, puis f).",
            "3. `25 > 5` → `True` : affiche `g`.",
            "4. Affiche `i`.",
            "5. Affichage : `a b c e f g i`.",
          ),
        },
        {
          code: `
a = 7
print("a", end=" ")
if a > 9 :
    print("b", end=" ")
if a > 4 :
    print("c", end=" ")
    if a >= 7 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 8 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a c d f h i",
          explication: l(
            "1. Affiche `a`. `7 > 9` → `False`.",
            "2. `7 > 4` → `True` : on entre dans le bloc (c, puis d ou e selon `a >= 7`, puis f).",
            "3. `7 > 8` → `False` : affiche `h`.",
            "4. Affiche `i`.",
            "5. Affichage : `a c d f h i`.",
          ),
        },
        {
          code: `
a = 30
print("a", end=" ")
if a > 40 :
    print("b", end=" ")
if a > 20 :
    print("c", end=" ")
    if a >= 30 :
        print("d", end=" ")
    else:
        print("e", end=" ")
    print("f", end=" ")
if a > 10 :
    print("g", end=" ")
else :
    print("h", end=" ")
print("i", end=" ")
`,
          reponse: "a c d f g i",
          explication: l(
            "1. Affiche `a`. `30 > 40` → `False`.",
            "2. `30 > 20` → `True` : on entre dans le bloc (c, puis d ou e selon `a >= 30`, puis f).",
            "3. `30 > 10` → `True` : affiche `g`.",
            "4. Affiche `i`.",
            "5. Affichage : `a c d f g i`.",
          ),
        },
      ],
    },
    {
      id: "fonction-if-return",
      notion: "Fonction qui retourne selon une condition",
      lien: "?onglet=else",
      justification: l(
        "Vérifie que vous savez combiner une fonction et une condition : selon le test, la fonction",
        "exécute un `return` différent. Les arguments viennent ici de deux listes lues avec un indice.",
      ),
      variantes: [
        {
          code: `
def ma_fonction(a, b):
    if a > b:
        return 1
    else:
        return 0

l1 = [3,4,5]
l2 = [5,2,4]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "0 1 1",
          explication: l(
            "1. `i = 0` : `ma_fonction(3, 5)` → `3 > 5` est faux → retourne `0`.",
            "2. `i = 1` : `ma_fonction(4, 2)` → `4 > 2` est vrai → retourne `1`.",
            "3. `i = 2` : `ma_fonction(5, 4)` → `5 > 4` est vrai → retourne `1`.",
            "4. Affichage : `0 1 1`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a > b:
        return 1
    else:
        return 0

l1 = [6, 1, 8]
l2 = [2, 5, 3]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "1 0 1",
          explication: l(
            "1. `i = 0` : `6 > 2` → `True`.",
            "2. `i = 1` : `1 > 5` → `False`.",
            "3. `i = 2` : `8 > 3` → `True`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `1 0 1`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a < b:
        return 1
    else:
        return 0

l1 = [2, 7, 4]
l2 = [5, 3, 9]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "1 0 1",
          explication: l(
            "1. `i = 0` : `2 < 5` → `True`.",
            "2. `i = 1` : `7 < 3` → `False`.",
            "3. `i = 2` : `4 < 9` → `True`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `1 0 1`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a > b:
        return 1
    else:
        return 0

l1 = [10, 20, 30]
l2 = [10, 15, 35]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "0 1 0",
          explication: l(
            "1. `i = 0` : `10 > 10` → `False`.",
            "2. `i = 1` : `20 > 15` → `True`.",
            "3. `i = 2` : `30 > 35` → `False`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `0 1 0`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a == b:
        return 1
    else:
        return 0

l1 = [1, 2, 3]
l2 = [1, 5, 3]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "1 0 1",
          explication: l(
            "1. `i = 0` : `1 == 1` → `True`.",
            "2. `i = 1` : `2 == 5` → `False`.",
            "3. `i = 2` : `3 == 3` → `True`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `1 0 1`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a >= b:
        return 1
    else:
        return 0

l1 = [4, 4, 4]
l2 = [5, 4, 3]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "0 1 1",
          explication: l(
            "1. `i = 0` : `4 >= 5` → `False`.",
            "2. `i = 1` : `4 >= 4` → `True`.",
            "3. `i = 2` : `4 >= 3` → `True`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `0 1 1`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a < b:
        return 1
    else:
        return 0

l1 = [8, 8, 1]
l2 = [9, 2, 6]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "1 0 1",
          explication: l(
            "1. `i = 0` : `8 < 9` → `True`.",
            "2. `i = 1` : `8 < 2` → `False`.",
            "3. `i = 2` : `1 < 6` → `True`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `1 0 1`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a > b:
        return 1
    else:
        return 0

l1 = [7, 9, 2]
l2 = [3, 4, 6]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "1 1 0",
          explication: l(
            "1. `i = 0` : `7 > 3` → `True`.",
            "2. `i = 1` : `9 > 4` → `True`.",
            "3. `i = 2` : `2 > 6` → `False`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `1 1 0`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a != b:
        return 1
    else:
        return 0

l1 = [5, 6, 7]
l2 = [5, 9, 7]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "0 1 0",
          explication: l(
            "1. `i = 0` : `5 != 5` → `False`.",
            "2. `i = 1` : `6 != 9` → `True`.",
            "3. `i = 2` : `7 != 7` → `False`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `0 1 0`.",
          ),
        },
        {
          code: `
def ma_fonction(a, b):
    if a <= b:
        return 1
    else:
        return 0

l1 = [3, 6, 9]
l2 = [3, 5, 10]

i = 0
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
i = i + 1
print(ma_fonction(l1[i], l2[i]), end=" ")
`,
          reponse: "1 0 1",
          explication: l(
            "1. `i = 0` : `3 <= 3` → `True`.",
            "2. `i = 1` : `6 <= 5` → `False`.",
            "3. `i = 2` : `9 <= 10` → `True`.",
            "4. `True` fait retourner `1`, `False` retourne `0`.",
            "5. Affichage : `1 0 1`.",
          ),
        },
      ],
    },
    {
      id: "affectation-composee",
      notion: "Affectation composée (+=, *=)",
      lien: "?onglet=affectation",
      justification: l(
        "Vérifie que vous savez que `a += 3` est un raccourci pour `a = a + 3` (et `a *= 3` pour `a = a * 3`) :",
        "on part de la valeur **actuelle** de `a`.",
      ),
      variantes: [
        {
          code: `
a = 0
a += 3
a *= 3
print(a)
`,
          reponse: "9",
          explication: l(
            "1. `a = 0`.",
            "2. `a += 3` → `a = 0 + 3` → `3`.",
            "3. `a *= 3` → `a = 3 * 3` → `9`.",
            "4. Affichage : `9`.",
          ),
        },
        {
          code: `
a = 1
a += 4
a *= 2
print(a)
`,
          reponse: "10",
          explication: l(
            "1. `a = 1`.",
            "2. `a += 4` → `1 + 4` = `5`.",
            "3. `a *= 2` part de cette nouvelle valeur → `10`.",
            "4. Affichage : `10`.",
          ),
        },
        {
          code: `
a = 2
a *= 5
a += 3
print(a)
`,
          reponse: "13",
          explication: l(
            "1. `a = 2`.",
            "2. `a *= 5` → `2 * 5` = `10`.",
            "3. `a += 3` part de cette nouvelle valeur → `13`.",
            "4. Affichage : `13`.",
          ),
        },
        {
          code: `
a = 10
a -= 4
a *= 3
print(a)
`,
          reponse: "18",
          explication: l(
            "1. `a = 10`.",
            "2. `a -= 4` → `10 - 4` = `6`.",
            "3. `a *= 3` part de cette nouvelle valeur → `18`.",
            "4. Affichage : `18`.",
          ),
        },
        {
          code: `
a = 0
a += 7
a *= 2
print(a)
`,
          reponse: "14",
          explication: l(
            "1. `a = 0`.",
            "2. `a += 7` → `0 + 7` = `7`.",
            "3. `a *= 2` part de cette nouvelle valeur → `14`.",
            "4. Affichage : `14`.",
          ),
        },
        {
          code: `
a = 3
a *= 3
a -= 1
print(a)
`,
          reponse: "8",
          explication: l(
            "1. `a = 3`.",
            "2. `a *= 3` → `3 * 3` = `9`.",
            "3. `a -= 1` part de cette nouvelle valeur → `8`.",
            "4. Affichage : `8`.",
          ),
        },
        {
          code: `
a = 5
a += 5
a -= 2
print(a)
`,
          reponse: "8",
          explication: l(
            "1. `a = 5`.",
            "2. `a += 5` → `5 + 5` = `10`.",
            "3. `a -= 2` part de cette nouvelle valeur → `8`.",
            "4. Affichage : `8`.",
          ),
        },
        {
          code: `
a = 4
a *= 2
a *= 5
print(a)
`,
          reponse: "40",
          explication: l(
            "1. `a = 4`.",
            "2. `a *= 2` → `4 * 2` = `8`.",
            "3. `a *= 5` part de cette nouvelle valeur → `40`.",
            "4. Affichage : `40`.",
          ),
        },
        {
          code: `
a = 20
a -= 5
a += 10
print(a)
`,
          reponse: "25",
          explication: l(
            "1. `a = 20`.",
            "2. `a -= 5` → `20 - 5` = `15`.",
            "3. `a += 10` part de cette nouvelle valeur → `25`.",
            "4. Affichage : `25`.",
          ),
        },
        {
          code: `
a = 6
a += 4
a *= 10
print(a)
`,
          reponse: "100",
          explication: l(
            "1. `a = 6`.",
            "2. `a += 4` → `6 + 4` = `10`.",
            "3. `a *= 10` part de cette nouvelle valeur → `100`.",
            "4. Affichage : `100`.",
          ),
        },
      ],
    },
    {
      id: "while-boucle",
      notion: "Boucle while",
      lien: "?onglet=while",
      justification: l(
        "Vérifie que vous savez suivre une boucle `while` : la condition est testée **avant chaque tour** ;",
        "dès qu'elle devient fausse, la boucle s'arrête et l'exécution continue après le bloc.",
      ),
      variantes: [
        {
          code: `
a = 2
print("a", end=" ")
while a < 7:
    print(a, end=" ")
    a += 2
print("c", end=" ")
`,
          reponse: "a 2 4 6 c",
          explication: l(
            "1. Affiche `a`.",
            "2. `2 < 7` → vrai : affiche `2`, `a` devient 4.",
            "3. `4 < 7` → vrai : affiche `4`, `a` devient 6.",
            "4. `6 < 7` → vrai : affiche `6`, `a` devient 8.",
            "5. `8 < 7` → faux : la boucle s'arrête. Affiche `c`. Affichage : `a 2 4 6 c`.",
          ),
        },
        {
          code: `
a = 1
print("a", end=" ")
while a < 8:
    print(a, end=" ")
    a += 3
print("c", end=" ")
`,
          reponse: "a 1 4 7 c",
          explication: l(
            "1. Affiche `a`.",
            "2. La boucle affiche `a` puis l'augmente de 3, tant que `a < 8` : `1 4 7`.",
            "3. Dès que `a < 8` est faux, on sort de la boucle et on affiche `c`.",
            "4. Affichage : `a 1 4 7 c`.",
          ),
        },
        {
          code: `
a = 0
print("a", end=" ")
while a < 10:
    print(a, end=" ")
    a += 5
print("c", end=" ")
`,
          reponse: "a 0 5 c",
          explication: l(
            "1. Affiche `a`.",
            "2. La boucle affiche `a` puis l'augmente de 5, tant que `a < 10` : `0 5`.",
            "3. Dès que `a < 10` est faux, on sort de la boucle et on affiche `c`.",
            "4. Affichage : `a 0 5 c`.",
          ),
        },
        {
          code: `
a = 3
print("d", end=" ")
while a < 10:
    print(a, end=" ")
    a += 3
print("f", end=" ")
`,
          reponse: "d 3 6 9 f",
          explication: l(
            "1. Affiche `d`.",
            "2. La boucle affiche `a` puis l'augmente de 3, tant que `a < 10` : `3 6 9`.",
            "3. Dès que `a < 10` est faux, on sort de la boucle et on affiche `f`.",
            "4. Affichage : `d 3 6 9 f`.",
          ),
        },
        {
          code: `
a = 5
print("m", end=" ")
while a < 12:
    print(a, end=" ")
    a += 2
print("p", end=" ")
`,
          reponse: "m 5 7 9 11 p",
          explication: l(
            "1. Affiche `m`.",
            "2. La boucle affiche `a` puis l'augmente de 2, tant que `a < 12` : `5 7 9 11`.",
            "3. Dès que `a < 12` est faux, on sort de la boucle et on affiche `p`.",
            "4. Affichage : `m 5 7 9 11 p`.",
          ),
        },
        {
          code: `
a = 10
print("a", end=" ")
while a < 40:
    print(a, end=" ")
    a += 10
print("b", end=" ")
`,
          reponse: "a 10 20 30 b",
          explication: l(
            "1. Affiche `a`.",
            "2. La boucle affiche `a` puis l'augmente de 10, tant que `a < 40` : `10 20 30`.",
            "3. Dès que `a < 40` est faux, on sort de la boucle et on affiche `b`.",
            "4. Affichage : `a 10 20 30 b`.",
          ),
        },
        {
          code: `
a = 1
print("x", end=" ")
while a < 5:
    print(a, end=" ")
    a += 1
print("z", end=" ")
`,
          reponse: "x 1 2 3 4 z",
          explication: l(
            "1. Affiche `x`.",
            "2. La boucle affiche `a` puis l'augmente de 1, tant que `a < 5` : `1 2 3 4`.",
            "3. Dès que `a < 5` est faux, on sort de la boucle et on affiche `z`.",
            "4. Affichage : `x 1 2 3 4 z`.",
          ),
        },
        {
          code: `
a = 4
print("r", end=" ")
while a < 13:
    print(a, end=" ")
    a += 4
print("s", end=" ")
`,
          reponse: "r 4 8 12 s",
          explication: l(
            "1. Affiche `r`.",
            "2. La boucle affiche `a` puis l'augmente de 4, tant que `a < 13` : `4 8 12`.",
            "3. Dès que `a < 13` est faux, on sort de la boucle et on affiche `s`.",
            "4. Affichage : `r 4 8 12 s`.",
          ),
        },
        {
          code: `
a = 0
print("g", end=" ")
while a < 9:
    print(a, end=" ")
    a += 3
print("h", end=" ")
`,
          reponse: "g 0 3 6 h",
          explication: l(
            "1. Affiche `g`.",
            "2. La boucle affiche `a` puis l'augmente de 3, tant que `a < 9` : `0 3 6`.",
            "3. Dès que `a < 9` est faux, on sort de la boucle et on affiche `h`.",
            "4. Affichage : `g 0 3 6 h`.",
          ),
        },
        {
          code: `
a = 2
print("u", end=" ")
while a < 11:
    print(a, end=" ")
    a += 4
print("v", end=" ")
`,
          reponse: "u 2 6 10 v",
          explication: l(
            "1. Affiche `u`.",
            "2. La boucle affiche `a` puis l'augmente de 4, tant que `a < 11` : `2 6 10`.",
            "3. Dès que `a < 11` est faux, on sort de la boucle et on affiche `v`.",
            "4. Affichage : `u 2 6 10 v`.",
          ),
        },
      ],
    },
    {
      id: "while-jamais",
      notion: "while dont la condition est fausse dès le départ",
      lien: "?onglet=while",
      justification: l(
        "Vérifie que vous savez qu'une boucle `while` peut s'exécuter **zéro fois** :",
        "si la condition est fausse au premier test, le bloc n'est jamais exécuté.",
      ),
      variantes: [
        {
          code: `
a = 5
print("a", end=" ")
while a > 8:
    print(a, end=" ")
    a -= 2
print("c", end=" ")
`,
          reponse: "a c",
          explication: l(
            "1. Affiche `a`.",
            "2. `5 > 8` → faux dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `c`. Affichage : `a c`.",
          ),
        },
        {
          code: `
a = 3
print("a", end=" ")
while a > 6:
    print(a, end=" ")
    a -= 1
print("c", end=" ")
`,
          reponse: "a c",
          explication: l(
            "1. Affiche `a`.",
            "2. `3 > 6` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `c`.",
            "4. Affichage : `a c`.",
          ),
        },
        {
          code: `
a = 10
print("a", end=" ")
while a < 5:
    print(a, end=" ")
    a += 1
print("c", end=" ")
`,
          reponse: "a c",
          explication: l(
            "1. Affiche `a`.",
            "2. `10 < 5` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `c`.",
            "4. Affichage : `a c`.",
          ),
        },
        {
          code: `
a = 4
print("d", end=" ")
while a > 4:
    print(a, end=" ")
    a -= 2
print("f", end=" ")
`,
          reponse: "d f",
          explication: l(
            "1. Affiche `d`.",
            "2. `4 > 4` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `f`.",
            "4. Affichage : `d f`.",
          ),
        },
        {
          code: `
a = 8
print("m", end=" ")
while a < 8:
    print(a, end=" ")
    a += 2
print("p", end=" ")
`,
          reponse: "m p",
          explication: l(
            "1. Affiche `m`.",
            "2. `8 < 8` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `p`.",
            "4. Affichage : `m p`.",
          ),
        },
        {
          code: `
a = 1
print("x", end=" ")
while a > 9:
    print(a, end=" ")
    a -= 3
print("z", end=" ")
`,
          reponse: "x z",
          explication: l(
            "1. Affiche `x`.",
            "2. `1 > 9` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `z`.",
            "4. Affichage : `x z`.",
          ),
        },
        {
          code: `
a = 20
print("r", end=" ")
while a < 10:
    print(a, end=" ")
    a += 5
print("s", end=" ")
`,
          reponse: "r s",
          explication: l(
            "1. Affiche `r`.",
            "2. `20 < 10` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `s`.",
            "4. Affichage : `r s`.",
          ),
        },
        {
          code: `
a = 0
print("g", end=" ")
while a > 0:
    print(a, end=" ")
    a -= 1
print("h", end=" ")
`,
          reponse: "g h",
          explication: l(
            "1. Affiche `g`.",
            "2. `0 > 0` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `h`.",
            "4. Affichage : `g h`.",
          ),
        },
        {
          code: `
a = 7
print("u", end=" ")
while a < 3:
    print(a, end=" ")
    a += 2
print("v", end=" ")
`,
          reponse: "u v",
          explication: l(
            "1. Affiche `u`.",
            "2. `7 < 3` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `v`.",
            "4. Affichage : `u v`.",
          ),
        },
        {
          code: `
a = 5
print("k", end=" ")
while a > 12:
    print(a, end=" ")
    a -= 2
print("l", end=" ")
`,
          reponse: "k l",
          explication: l(
            "1. Affiche `k`.",
            "2. `5 > 12` → `False` dès le premier test : le bloc de la boucle n'est jamais exécuté.",
            "3. Affiche `l`.",
            "4. Affichage : `k l`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Défis (3 tirés parmi 15)
    {
      id: "defi-conditions-boucles",
      defi: true,
      nombre: 3,
      notion: "Conditions + while + fonctions",
      justification: l(
        "Défi : il faut combiner plusieurs notions de la rencontre (expressions booléennes, `if` / `elif` / `else`,",
        "boucle `while` et fonctions). Suivez le code en notant la valeur de chaque variable.",
      ),
      variantes: [
        {
          code: `
s = 0
i = 1
while i <= 4:
    if i % 2 == 0:
        s += i
    i += 1
print(s, i)
`,
          reponse: "6 5",
          explication: l(
            "1. La boucle additionne seulement les pairs : 2 + 4 = `6`.",
            "2. Elle s'arrête quand `i` vaut `5`.",
            "3. Affichage : `6 5`.",
          ),
        },
        {
          code: `
def signe(n):
    if n > 0:
        return "plus"
    elif n < 0:
        return "moins"
    return "zero"

print(signe(3), signe(0), signe(-2))
`,
          reponse: "plus zero moins",
          explication: l(
            "1. `3 > 0` → `plus`.",
            "2. `0` n'est ni positif ni négatif : dernier `return` → `zero`.",
            "3. `-2 < 0` → `moins`.",
            "4. Affichage : `plus zero moins`.",
          ),
        },
        {
          code: `
x = 1
while x < 20:
    x *= 3
    print(x, end=" ")
`,
          reponse: "3 9 27",
          explication: l(
            "1. `x` devient 3, puis 9, puis 27, et est affiché après chaque multiplication.",
            "2. La condition n'est vérifiée qu'au début d'un tour : `27` est affiché avant la sortie.",
            "3. Affichage : `3 9 27`.",
          ),
        },
        {
          code: `
def verifie(age):
    if age < 0:
        return "erreur"
    return age >= 18

i = 0
ages = [20, 15, -1]
while i < len(ages):
    print(verifie(ages[i]), end=" ")
    i += 1
`,
          reponse: "True False erreur",
          explication: l(
            "1. `20 >= 18` → `True`.",
            "2. `15 >= 18` → `False`.",
            "3. `-1 < 0` : la fonction retourne tout de suite `erreur`.",
            "4. Affichage : `True False erreur`.",
          ),
        },
        {
          code: `
n = 17
c = 0
while n >= 5:
    n -= 5
    c += 1
print(c, n)
`,
          reponse: "3 2",
          explication: l(
            "1. On retire 5 trois fois : 17 → 12 → 7 → 2.",
            "2. `c` compte les tours (`3`) et `n` garde le reste (`2`).",
            "3. Affichage : `3 2`.",
          ),
        },
        {
          code: `
a = 4
b = 9
if a > b or b % 3 == 0:
    a += b
if not a > 10:
    print("petit", a)
else:
    print("grand", a)
`,
          reponse: "grand 13",
          explication: l(
            "1. `b % 3 == 0` est vrai : `a` devient 13.",
            "2. `not a > 10` est faux : on passe dans le `else`.",
            "3. Affichage : `grand 13`.",
          ),
        },
        {
          code: `
def bonus(note):
    if note >= 60 and note < 90:
        note += 5
    elif note >= 90:
        note = 100
    return note

print(bonus(55), bonus(60), bonus(92))
`,
          reponse: "55 65 100",
          explication: l(
            "1. 55 ne respecte aucune condition : `55`.",
            "2. 60 reçoit 5 points : `65`.",
            "3. 92 devient `100`.",
            "4. Affichage : `55 65 100`.",
          ),
        },
        {
          code: `
i = 10
while i > 0:
    i -= 3
    if i < 5:
        print(i, end=" ")
`,
          reponse: "4 1 -2",
          explication: l(
            "1. `i` prend les valeurs 7, 4, 1, -2.",
            "2. Seules les valeurs sous 5 sont affichées : `4 1 -2`.",
            "3. Affichage : `4 1 -2`.",
          ),
        },
        {
          code: `
total = 0
prix = [4, 12, 7]
i = 0
while i < len(prix):
    if prix[i] > 5:
        total += prix[i]
    else:
        total -= 1
    i += 1
print(total)
`,
          reponse: "18",
          explication: l(
            "1. 4 n'est pas > 5 : `total = -1`.",
            "2. 12 et 7 sont ajoutés : -1 + 12 + 7 = `18`.",
            "3. Affichage : `18`.",
          ),
        },
        {
          code: `
def diviser(a, b):
    if b == 0:
        return "impossible"
    return a // b

r = diviser(9, 2)
print(r, end=" ")
print(diviser(5, 0), end=" ")
print(r > 3 and diviser(8, 4) == 2)
`,
          reponse: "4 impossible True",
          explication: l(
            "1. `9 // 2` → `4`.",
            "2. Comme `b` vaut 0, la fonction retourne `impossible`.",
            "3. `4 > 3` et `8 // 4 == 2` sont vrais → `True`.",
            "4. Affichage : `4 impossible True`.",
          ),
        },
        {
          code: `
a = 8
b = 3
while a > b:
    a -= 1
    b += 1
print(a, b, a == b)
`,
          reponse: "5 6 False",
          explication: l(
            "1. (a, b) passe de 8 et 3 à 7 et 4, puis 6 et 5, puis 5 et 6.",
            "2. `5 > 6` est faux : la boucle s'arrête, et `a == b` → `False`.",
            "3. Affichage : `5 6 False`.",
          ),
        },
        {
          code: `
def categorie(t):
    if t < 0:
        return "gel"
    if t < 20:
        return "frais"
    else:
        return "chaud"

temps = [25, -3, 20]
print(categorie(temps[0]), categorie(temps[1]), categorie(temps[2]))
`,
          reponse: "chaud gel chaud",
          explication: l(
            "1. 25 → `chaud`.",
            "2. -3 → `gel`.",
            "3. 20 n'est pas < 20 : `chaud`.",
            "4. Affichage : `chaud gel chaud`.",
          ),
        },
        {
          code: `
n = 1
s = 0
while s < 10:
    s += n
    n += 1
print(n, s)
`,
          reponse: "5 10",
          explication: l(
            "1. `s` vaut 1, 3, 6 puis 10.",
            "2. Quand `s` atteint 10, la boucle s'arrête ; `n` vaut alors `5`.",
            "3. Affichage : `5 10`.",
          ),
        },
        {
          code: `
x = 6
if x % 2 == 0:
    x //= 2
if x % 2 == 0:
    x //= 2
elif x > 2:
    x += 10
else:
    x = 0
print(x)
`,
          reponse: "13",
          explication: l(
            "1. Premier `if` : 6 est pair → `x = 3`.",
            "2. Deuxième chaîne : 3 n'est pas pair, mais 3 > 2 → `13`.",
            "3. Affichage : `13`.",
          ),
        },
        {
          code: `
def compte(limite):
    i = 0
    while i < limite:
        i += 2
    return i

a = compte(5)
b = compte(4)
print(a, b, a > b and b > 3)
`,
          reponse: "6 4 True",
          explication: l(
            "1. `compte(5)` : 0 → 2 → 4 → 6, donc `6`.",
            "2. `compte(4)` s'arrête à `4`.",
            "3. `6 > 4 and 4 > 3` → `True`.",
            "4. Affichage : `6 4 True`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

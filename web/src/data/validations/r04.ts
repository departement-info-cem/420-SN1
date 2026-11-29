import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 4 (conditions, while et raise).
 *
 * Questions reprises du formulaire Google R04, plus celles sur `while` et l'affectation
 * composée (auparavant dans le formulaire R05). La question sur le `if` compact est passée
 * en R09 et celle sur `try/except` en R05.
 * Une seule variante par question pour l'instant.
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
        "Piège : `2 > 2` est **faux** (2 n'est pas strictement plus grand que 2).",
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
      ],
    },
    {
      id: "if-vrai-superieur-egal",
      notion: "Opérateur >= dans un if",
      lien: "?onglet=if",
      justification: l(
        "Vérifie la différence entre `>` (strictement plus grand) et `>=` (plus grand **ou égal**) :",
        "avec `a = 2`, `a >= 2` est **vrai**.",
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
      ],
    },
  ],
};

export default questionnaire;

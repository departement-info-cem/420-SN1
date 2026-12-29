import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 5 (for, zip, dictionnaires et try/except).
 * Les questions sur les dictionnaires viennent de R09.
 *
 * Questions reprises du formulaire Google R05 (celles sur `while` et l'affectation composée
 * sont passées en R04), plus celle sur `raise` / `try/except` (auparavant dans le formulaire R04).
 * Dix variantes par question, et une banque de 15 défis dont 3 sont tirés à chaque tentative.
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
        {
          code: `
for i in range(3):
    print(i, end=" ")
`,
          reponse: "0 1 2",
          explication: l(
            "1. `range(3)` commence à `0` et s'arrête **avant** `3`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1 2`.",
          ),
        },
        {
          code: `
for i in range(4):
    print(i, end=" ")
`,
          reponse: "0 1 2 3",
          explication: l(
            "1. `range(4)` commence à `0` et s'arrête **avant** `4`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1 2 3`.",
          ),
        },
        {
          code: `
for i in range(6):
    print(i, end=" ")
`,
          reponse: "0 1 2 3 4 5",
          explication: l(
            "1. `range(6)` commence à `0` et s'arrête **avant** `6`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1 2 3 4 5`.",
          ),
        },
        {
          code: `
for x in range(7):
    print(x, end=" ")
`,
          reponse: "0 1 2 3 4 5 6",
          explication: l(
            "1. `range(7)` commence à `0` et s'arrête **avant** `7`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1 2 3 4 5 6`.",
          ),
        },
        {
          code: `
for n in range(2):
    print(n, end=" ")
`,
          reponse: "0 1",
          explication: l(
            "1. `range(2)` commence à `0` et s'arrête **avant** `2`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1`.",
          ),
        },
        {
          code: `
for k in range(8):
    print(k, end=" ")
`,
          reponse: "0 1 2 3 4 5 6 7",
          explication: l(
            "1. `range(8)` commence à `0` et s'arrête **avant** `8`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1 2 3 4 5 6 7`.",
          ),
        },
        {
          code: `
for j in range(9):
    print(j, end=" ")
`,
          reponse: "0 1 2 3 4 5 6 7 8",
          explication: l(
            "1. `range(9)` commence à `0` et s'arrête **avant** `9`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1 2 3 4 5 6 7 8`.",
          ),
        },
        {
          code: `
for x in range(10):
    print(x, end=" ")
`,
          reponse: "0 1 2 3 4 5 6 7 8 9",
          explication: l(
            "1. `range(10)` commence à `0` et s'arrête **avant** `10`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0 1 2 3 4 5 6 7 8 9`.",
          ),
        },
        {
          code: `
for num in range(1):
    print(num, end=" ")
`,
          reponse: "0",
          explication: l(
            "1. `range(1)` commence à `0` et s'arrête **avant** `1`.",
            "2. La boucle affiche chaque valeur.",
            "3. Affichage : `0`.",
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
        {
          code: `
for i in range(8):
    if i % 2 == 0:
        print(i, end=" ")
`,
          reponse: "0 2 4 6",
          explication: l(
            "1. `i` prend les valeurs 0 à 7.",
            "2. On garde les valeurs dont le reste de la division par 2 vaut 0.",
            "3. Affichage : `0 2 4 6`.",
          ),
        },
        {
          code: `
for i in range(10):
    if i % 2 == 1:
        print(i, end=" ")
`,
          reponse: "1 3 5 7 9",
          explication: l(
            "1. `i` prend les valeurs 0 à 9.",
            "2. On garde les valeurs dont le reste de la division par 2 vaut 1.",
            "3. Affichage : `1 3 5 7 9`.",
          ),
        },
        {
          code: `
for i in range(9):
    if i % 3 == 0:
        print(i, end=" ")
`,
          reponse: "0 3 6",
          explication: l(
            "1. `i` prend les valeurs 0 à 8.",
            "2. On garde les valeurs dont le reste de la division par 3 vaut 0.",
            "3. Affichage : `0 3 6`.",
          ),
        },
        {
          code: `
for i in range(10):
    if i % 3 == 1:
        print(i, end=" ")
`,
          reponse: "1 4 7",
          explication: l(
            "1. `i` prend les valeurs 0 à 9.",
            "2. On garde les valeurs dont le reste de la division par 3 vaut 1.",
            "3. Affichage : `1 4 7`.",
          ),
        },
        {
          code: `
for i in range(12):
    if i % 4 == 0:
        print(i, end=" ")
`,
          reponse: "0 4 8",
          explication: l(
            "1. `i` prend les valeurs 0 à 11.",
            "2. On garde les valeurs dont le reste de la division par 4 vaut 0.",
            "3. Affichage : `0 4 8`.",
          ),
        },
        {
          code: `
for i in range(11):
    if i % 5 == 0:
        print(i, end=" ")
`,
          reponse: "0 5 10",
          explication: l(
            "1. `i` prend les valeurs 0 à 10.",
            "2. On garde les valeurs dont le reste de la division par 5 vaut 0.",
            "3. Affichage : `0 5 10`.",
          ),
        },
        {
          code: `
for i in range(9):
    if i % 4 == 1:
        print(i, end=" ")
`,
          reponse: "1 5",
          explication: l(
            "1. `i` prend les valeurs 0 à 8.",
            "2. On garde les valeurs dont le reste de la division par 4 vaut 1.",
            "3. Affichage : `1 5`.",
          ),
        },
        {
          code: `
for i in range(10):
    if i % 2 == 0:
        print(i, end=" ")
`,
          reponse: "0 2 4 6 8",
          explication: l(
            "1. `i` prend les valeurs 0 à 9.",
            "2. On garde les valeurs dont le reste de la division par 2 vaut 0.",
            "3. Affichage : `0 2 4 6 8`.",
          ),
        },
        {
          code: `
for i in range(12):
    if i % 5 == 2:
        print(i, end=" ")
`,
          reponse: "2 7",
          explication: l(
            "1. `i` prend les valeurs 0 à 11.",
            "2. On garde les valeurs dont le reste de la division par 5 vaut 2.",
            "3. Affichage : `2 7`.",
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
        {
          code: `
for i in range(5):
    if i >= 2:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "0 1",
          explication: l(
            "1. `i` prend les valeurs 0 à 4.",
            "2. Quand `i >= 2` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `0 1`.",
          ),
        },
        {
          code: `
for i in range(8):
    if i >= 5:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "0 1 2 3 4",
          explication: l(
            "1. `i` prend les valeurs 0 à 7.",
            "2. Quand `i >= 5` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `0 1 2 3 4`.",
          ),
        },
        {
          code: `
for i in range(6):
    if i < 3:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "3 4 5",
          explication: l(
            "1. `i` prend les valeurs 0 à 5.",
            "2. Quand `i < 3` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `3 4 5`.",
          ),
        },
        {
          code: `
for i in range(7):
    if i < 5:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "5 6",
          explication: l(
            "1. `i` prend les valeurs 0 à 6.",
            "2. Quand `i < 5` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `5 6`.",
          ),
        },
        {
          code: `
for i in range(5):
    if i == 2:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "0 1 3 4",
          explication: l(
            "1. `i` prend les valeurs 0 à 4.",
            "2. Quand `i == 2` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `0 1 3 4`.",
          ),
        },
        {
          code: `
for i in range(6):
    if i > 3:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "0 1 2 3",
          explication: l(
            "1. `i` prend les valeurs 0 à 5.",
            "2. Quand `i > 3` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `0 1 2 3`.",
          ),
        },
        {
          code: `
for i in range(8):
    if i <= 4:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "5 6 7",
          explication: l(
            "1. `i` prend les valeurs 0 à 7.",
            "2. Quand `i <= 4` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `5 6 7`.",
          ),
        },
        {
          code: `
for i in range(4):
    if i == 0:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "1 2 3",
          explication: l(
            "1. `i` prend les valeurs 0 à 3.",
            "2. Quand `i == 0` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `1 2 3`.",
          ),
        },
        {
          code: `
for i in range(9):
    if i >= 4:
        pass
    else:
        print(i, end=" ")
`,
          reponse: "0 1 2 3",
          explication: l(
            "1. `i` prend les valeurs 0 à 8.",
            "2. Quand `i >= 4` est vrai, `pass` ne fait rien.",
            "3. Sinon, le `else` affiche `i`.",
            "4. Affichage : `0 1 2 3`.",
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
        {
          code: `
nombres = [1, 2, 3]

for i in range(len(nombres)):
    double = nombres[i] * 2
    if double % 4 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "2",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `2, 4, 6` ; on garde ceux divisibles par 4.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `2`.",
          ),
        },
        {
          code: `
nombres = [3, 4, 5]

for i in range(len(nombres)):
    triple = nombres[i] * 3
    if triple % 2 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "4",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `9, 12, 15` ; on garde ceux divisibles par 2.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `4`.",
          ),
        },
        {
          code: `
nombres = [1, 2, 6]

for i in range(len(nombres)):
    triple = nombres[i] * 3
    if triple % 2 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "2 6",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `3, 6, 18` ; on garde ceux divisibles par 2.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `2 6`.",
          ),
        },
        {
          code: `
nombres = [5, 6, 7]

for i in range(len(nombres)):
    double = nombres[i] * 2
    if double % 4 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "6",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `10, 12, 14` ; on garde ceux divisibles par 4.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `6`.",
          ),
        },
        {
          code: `
nombres = [2, 3, 4]

for i in range(len(nombres)):
    produit = nombres[i] * 5
    if produit % 10 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "2 4",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `10, 15, 20` ; on garde ceux divisibles par 10.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `2 4`.",
          ),
        },
        {
          code: `
nombres = [4, 5, 6]

for i in range(len(nombres)):
    produit = nombres[i] * 5
    if produit % 2 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "4 6",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `20, 25, 30` ; on garde ceux divisibles par 2.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `4 6`.",
          ),
        },
        {
          code: `
nombres = [1, 3, 4]

for i in range(len(nombres)):
    double = nombres[i] * 2
    if double % 8 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "4",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `2, 6, 8` ; on garde ceux divisibles par 8.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `4`.",
          ),
        },
        {
          code: `
nombres = [6, 7, 8]

for i in range(len(nombres)):
    triple = nombres[i] * 3
    if triple % 2 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "6 8",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `18, 21, 24` ; on garde ceux divisibles par 2.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `6 8`.",
          ),
        },
        {
          code: `
nombres = [2, 5, 9]

for i in range(len(nombres)):
    triple = nombres[i] * 3
    if triple % 5 == 0:
        print(nombres[i], end=" ")
`,
          reponse: "5",
          explication: l(
            "1. `range(len(nombres))` → les indices 0, 1, 2.",
            "2. Calculs : `6, 15, 27` ; on garde ceux divisibles par 5.",
            "3. On affiche `nombres[i]`, la valeur d'origine, pas le résultat du calcul.",
            "4. Affichage : `5`.",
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
        {
          code: `
l1 = [1, 2, 3]
l2 = [1, 1, 1]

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
          reponse: "2 3 4 3 9",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `2 3 4`.",
            "2. `c` compte les tours : `3`.",
            "3. `s` cumule les sommes : `9`.",
            "4. Affichage : `2 3 4 3 9`.",
          ),
        },
        {
          code: `
l1 = [3, 1, 2]
l2 = [2, 2, 2]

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
          reponse: "5 3 4 3 12",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `5 3 4`.",
            "2. `c` compte les tours : `3`.",
            "3. `s` cumule les sommes : `12`.",
            "4. Affichage : `5 3 4 3 12`.",
          ),
        },
        {
          code: `
l1 = [4, 5]
l2 = [1, 0]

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
          reponse: "5 5 2 10",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `5 5`.",
            "2. `c` compte les tours : `2`.",
            "3. `s` cumule les sommes : `10`.",
            "4. Affichage : `5 5 2 10`.",
          ),
        },
        {
          code: `
l1 = [1, 1, 1]
l2 = [1, 2, 3]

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
          reponse: "2 3 4 3 9",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `2 3 4`.",
            "2. `c` compte les tours : `3`.",
            "3. `s` cumule les sommes : `9`.",
            "4. Affichage : `2 3 4 3 9`.",
          ),
        },
        {
          code: `
l1 = [5, 2, 1]
l2 = [0, 3, 4]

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
          reponse: "5 5 5 3 15",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `5 5 5`.",
            "2. `c` compte les tours : `3`.",
            "3. `s` cumule les sommes : `15`.",
            "4. Affichage : `5 5 5 3 15`.",
          ),
        },
        {
          code: `
l1 = [2, 2, 2]
l2 = [3, 1, 0]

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
          reponse: "5 3 2 3 10",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `5 3 2`.",
            "2. `c` compte les tours : `3`.",
            "3. `s` cumule les sommes : `10`.",
            "4. Affichage : `5 3 2 3 10`.",
          ),
        },
        {
          code: `
l1 = [6, 4]
l2 = [4, 6]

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
          reponse: "10 10 2 20",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `10 10`.",
            "2. `c` compte les tours : `2`.",
            "3. `s` cumule les sommes : `20`.",
            "4. Affichage : `10 10 2 20`.",
          ),
        },
        {
          code: `
l1 = [0, 5, 2]
l2 = [1, 5, 3]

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
          reponse: "1 10 5 3 16",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `1 10 5`.",
            "2. `c` compte les tours : `3`.",
            "3. `s` cumule les sommes : `16`.",
            "4. Affichage : `1 10 5 3 16`.",
          ),
        },
        {
          code: `
l1 = [1, 3, 5]
l2 = [2, 2, 2]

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
          reponse: "3 5 7 3 15",
          explication: l(
            "1. La boucle additionne les éléments de même indice et affiche `3 5 7`.",
            "2. `c` compte les tours : `3`.",
            "3. `s` cumule les sommes : `15`.",
            "4. Affichage : `3 5 7 3 15`.",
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
        "Rappel : `range(a, b)` produit les valeurs de `a` à `b - 1`.",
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
        {
          code: `
for n1 in range(1, 3):
    for n2 in range(2, 4):
        print(n1 * n2, end=" ")
`,
          reponse: "2 3 4 6",
          explication: l(
            "1. La boucle extérieure prend les valeurs `1 2`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `2 3`.",
            "3. On affiche `n1 * n2` à chaque tour.",
            "4. Affichage : `2 3 4 6`.",
          ),
        },
        {
          code: `
for n1 in range(2, 4):
    for n2 in range(1, 3):
        print(n1 * n2, end=" ")
`,
          reponse: "2 4 3 6",
          explication: l(
            "1. La boucle extérieure prend les valeurs `2 3`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `1 2`.",
            "3. On affiche `n1 * n2` à chaque tour.",
            "4. Affichage : `2 4 3 6`.",
          ),
        },
        {
          code: `
for n1 in range(1, 3):
    for n2 in range(1, 4):
        print(n1 + n2, end=" ")
`,
          reponse: "2 3 4 3 4 5",
          explication: l(
            "1. La boucle extérieure prend les valeurs `1 2`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `1 2 3`.",
            "3. On affiche `n1 + n2` à chaque tour.",
            "4. Affichage : `2 3 4 3 4 5`.",
          ),
        },
        {
          code: `
for n1 in range(0, 2):
    for n2 in range(3, 5):
        print(n1 + n2, end=" ")
`,
          reponse: "3 4 4 5",
          explication: l(
            "1. La boucle extérieure prend les valeurs `0 1`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `3 4`.",
            "3. On affiche `n1 + n2` à chaque tour.",
            "4. Affichage : `3 4 4 5`.",
          ),
        },
        {
          code: `
for n1 in range(3, 5):
    for n2 in range(1, 3):
        print(n1 * n2, end=" ")
`,
          reponse: "3 6 4 8",
          explication: l(
            "1. La boucle extérieure prend les valeurs `3 4`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `1 2`.",
            "3. On affiche `n1 * n2` à chaque tour.",
            "4. Affichage : `3 6 4 8`.",
          ),
        },
        {
          code: `
for n1 in range(1, 4):
    for n2 in range(1, 3):
        print(n1 + n2, end=" ")
`,
          reponse: "2 3 3 4 4 5",
          explication: l(
            "1. La boucle extérieure prend les valeurs `1 2 3`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `1 2`.",
            "3. On affiche `n1 + n2` à chaque tour.",
            "4. Affichage : `2 3 3 4 4 5`.",
          ),
        },
        {
          code: `
for n1 in range(5, 7):
    for n2 in range(0, 2):
        print(n1 - n2, end=" ")
`,
          reponse: "5 4 6 5",
          explication: l(
            "1. La boucle extérieure prend les valeurs `5 6`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `0 1`.",
            "3. On affiche `n1 - n2` à chaque tour.",
            "4. Affichage : `5 4 6 5`.",
          ),
        },
        {
          code: `
for n1 in range(2, 4):
    for n2 in range(3, 5):
        print(n1 * n2, end=" ")
`,
          reponse: "6 8 9 12",
          explication: l(
            "1. La boucle extérieure prend les valeurs `2 3`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `3 4`.",
            "3. On affiche `n1 * n2` à chaque tour.",
            "4. Affichage : `6 8 9 12`.",
          ),
        },
        {
          code: `
for n1 in range(10, 12):
    for n2 in range(1, 3):
        print(n1 + n2, end=" ")
`,
          reponse: "11 12 12 13",
          explication: l(
            "1. La boucle extérieure prend les valeurs `10 11`.",
            "2. Pour chacune, la boucle intérieure parcourt **au complet** `1 2`.",
            "3. On affiche `n1 + n2` à chaque tour.",
            "4. Affichage : `11 12 12 13`.",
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
        {
          code: `
c = 0
print("a", end=" ")
while c < 10:
    if c == 4:
        break
    print(c, end=" ")
    c += 1
print("z", end=" ")
`,
          reponse: "a 0 1 2 3 z",
          explication: l(
            "1. Affiche `a`.",
            "2. La boucle affiche `c` puis l'augmente de 1 : `0 1 2 3`.",
            "3. Quand `c` vaut 4, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `z`.",
            "5. Affichage : `a 0 1 2 3 z`.",
          ),
        },
        {
          code: `
c = 1
print("a", end=" ")
while c < 10:
    if c == 4:
        break
    print(c, end=" ")
    c += 1
print("z", end=" ")
`,
          reponse: "a 1 2 3 z",
          explication: l(
            "1. Affiche `a`.",
            "2. La boucle affiche `c` puis l'augmente de 1 : `1 2 3`.",
            "3. Quand `c` vaut 4, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `z`.",
            "5. Affichage : `a 1 2 3 z`.",
          ),
        },
        {
          code: `
c = 0
print("d", end=" ")
while c < 10:
    if c == 6:
        break
    print(c, end=" ")
    c += 2
print("f", end=" ")
`,
          reponse: "d 0 2 4 f",
          explication: l(
            "1. Affiche `d`.",
            "2. La boucle affiche `c` puis l'augmente de 2 : `0 2 4`.",
            "3. Quand `c` vaut 6, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `f`.",
            "5. Affichage : `d 0 2 4 f`.",
          ),
        },
        {
          code: `
c = 5
print("m", end=" ")
while c < 20:
    if c == 8:
        break
    print(c, end=" ")
    c += 1
print("n", end=" ")
`,
          reponse: "m 5 6 7 n",
          explication: l(
            "1. Affiche `m`.",
            "2. La boucle affiche `c` puis l'augmente de 1 : `5 6 7`.",
            "3. Quand `c` vaut 8, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `n`.",
            "5. Affichage : `m 5 6 7 n`.",
          ),
        },
        {
          code: `
c = 0
print("a", end=" ")
while c < 50:
    if c == 30:
        break
    print(c, end=" ")
    c += 10
print("b", end=" ")
`,
          reponse: "a 0 10 20 b",
          explication: l(
            "1. Affiche `a`.",
            "2. La boucle affiche `c` puis l'augmente de 10 : `0 10 20`.",
            "3. Quand `c` vaut 30, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `b`.",
            "5. Affichage : `a 0 10 20 b`.",
          ),
        },
        {
          code: `
c = 2
print("x", end=" ")
while c < 9:
    if c == 5:
        break
    print(c, end=" ")
    c += 1
print("y", end=" ")
`,
          reponse: "x 2 3 4 y",
          explication: l(
            "1. Affiche `x`.",
            "2. La boucle affiche `c` puis l'augmente de 1 : `2 3 4`.",
            "3. Quand `c` vaut 5, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `y`.",
            "5. Affichage : `x 2 3 4 y`.",
          ),
        },
        {
          code: `
c = 0
print("r", end=" ")
while c < 20:
    if c == 9:
        break
    print(c, end=" ")
    c += 3
print("s", end=" ")
`,
          reponse: "r 0 3 6 s",
          explication: l(
            "1. Affiche `r`.",
            "2. La boucle affiche `c` puis l'augmente de 3 : `0 3 6`.",
            "3. Quand `c` vaut 9, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `s`.",
            "5. Affichage : `r 0 3 6 s`.",
          ),
        },
        {
          code: `
c = 10
print("g", end=" ")
while c < 30:
    if c == 13:
        break
    print(c, end=" ")
    c += 1
print("h", end=" ")
`,
          reponse: "g 10 11 12 h",
          explication: l(
            "1. Affiche `g`.",
            "2. La boucle affiche `c` puis l'augmente de 1 : `10 11 12`.",
            "3. Quand `c` vaut 13, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `h`.",
            "5. Affichage : `g 10 11 12 h`.",
          ),
        },
        {
          code: `
c = 1
print("u", end=" ")
while c < 15:
    if c == 7:
        break
    print(c, end=" ")
    c += 2
print("v", end=" ")
`,
          reponse: "u 1 3 5 v",
          explication: l(
            "1. Affiche `u`.",
            "2. La boucle affiche `c` puis l'augmente de 2 : `1 3 5`.",
            "3. Quand `c` vaut 7, `break` arrête la boucle **avant** le `print`.",
            "4. Affiche `v`.",
            "5. Affichage : `u 1 3 5 v`.",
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
        {
          code: `
def mystere(m):
    if m < 5:
        raise ValueError(f"{m} est trop petit")
    print(m / 2, end=" ")

print("a", end=" ")
try:
    mystere(8)
    print("b", end=" ")
    mystere(3)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 4.0 b 3 est trop petit z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(8)` : 8 n'est pas < 5, on affiche `4.0`, puis `b`.",
            "3. `mystere(3)` : 3 < 5, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `3 est trop petit`, puis le programme continue : `z`.",
            "5. Affichage : `a 4.0 b 3 est trop petit z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 10:
        raise ValueError(f"{m} est invalide")
    print(m / 2, end=" ")

print("a", end=" ")
try:
    mystere(20)
    print("b", end=" ")
    mystere(6)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 10.0 b 6 est invalide z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(20)` : 20 n'est pas < 10, on affiche `10.0`, puis `b`.",
            "3. `mystere(6)` : 6 < 10, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `6 est invalide`, puis le programme continue : `z`.",
            "5. Affichage : `a 10.0 b 6 est invalide z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 3:
        raise ValueError(f"{m} est refuse")
    print(m * 2, end=" ")

print("a", end=" ")
try:
    mystere(6)
    print("b", end=" ")
    mystere(1)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 12 b 1 est refuse z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(6)` : 6 n'est pas < 3, on affiche `12`, puis `b`.",
            "3. `mystere(1)` : 1 < 3, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `1 est refuse`, puis le programme continue : `z`.",
            "5. Affichage : `a 12 b 1 est refuse z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 8:
        raise ValueError(f"{m} est invalide")
    print(m - 1, end=" ")

print("a", end=" ")
try:
    mystere(9)
    print("b", end=" ")
    mystere(2)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 8 b 2 est invalide z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(9)` : 9 n'est pas < 8, on affiche `8`, puis `b`.",
            "3. `mystere(2)` : 2 < 8, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `2 est invalide`, puis le programme continue : `z`.",
            "5. Affichage : `a 8 b 2 est invalide z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 4:
        raise ValueError(f"{m} est trop petit")
    print(m / 4, end=" ")

print("a", end=" ")
try:
    mystere(12)
    print("b", end=" ")
    mystere(2)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 3.0 b 2 est trop petit z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(12)` : 12 n'est pas < 4, on affiche `3.0`, puis `b`.",
            "3. `mystere(2)` : 2 < 4, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `2 est trop petit`, puis le programme continue : `z`.",
            "5. Affichage : `a 3.0 b 2 est trop petit z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 6:
        raise ValueError(f"{m} est refuse")
    print(m + 10, end=" ")

print("a", end=" ")
try:
    mystere(7)
    print("b", end=" ")
    mystere(5)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 17 b 5 est refuse z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(7)` : 7 n'est pas < 6, on affiche `17`, puis `b`.",
            "3. `mystere(5)` : 5 < 6, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `5 est refuse`, puis le programme continue : `z`.",
            "5. Affichage : `a 17 b 5 est refuse z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 2:
        raise ValueError(f"{m} est invalide")
    print(m * 3, end=" ")

print("a", end=" ")
try:
    mystere(5)
    print("b", end=" ")
    mystere(0)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 15 b 0 est invalide z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(5)` : 5 n'est pas < 2, on affiche `15`, puis `b`.",
            "3. `mystere(0)` : 0 < 2, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `0 est invalide`, puis le programme continue : `z`.",
            "5. Affichage : `a 15 b 0 est invalide z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 10:
        raise ValueError(f"{m} est trop petit")
    print(m / 5, end=" ")

print("a", end=" ")
try:
    mystere(30)
    print("b", end=" ")
    mystere(9)
    print("c", end=" ")
except ValueError as e:
    print(e, end=" ")
print("z", end=" ")
`,
          reponse: "a 6.0 b 9 est trop petit z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(30)` : 30 n'est pas < 10, on affiche `6.0`, puis `b`.",
            "3. `mystere(9)` : 9 < 10, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `9 est trop petit`, puis le programme continue : `z`.",
            "5. Affichage : `a 6.0 b 9 est trop petit z`.",
          ),
        },
        {
          code: `
def mystere(m):
    if m < 7:
        raise ValueError(f"{m} est refuse")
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
          reponse: "a 5.0 b 4 est refuse z",
          explication: l(
            "1. Affiche `a`.",
            "2. `mystere(10)` : 10 n'est pas < 7, on affiche `5.0`, puis `b`.",
            "3. `mystere(4)` : 4 < 7, le `raise` arrête la fonction ; `print(\"c\")` est sauté.",
            "4. Le `except` affiche le message `4 est refuse`, puis le programme continue : `z`.",
            "5. Affichage : `a 5.0 b 4 est refuse z`.",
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
        {
          code: `
d = {'x': 1, 'y': 2, 'z': 3}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "1 2 3 x y z",
          explication: l(
            "1. `d.values()` → les valeurs : `1 2 3`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `x y z`.",
            "3. Affichage : `1 2 3 x y z`.",
          ),
        },
        {
          code: `
d = {'a': 4, 'b': 5, 'c': 6}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "4 5 6 a b c",
          explication: l(
            "1. `d.values()` → les valeurs : `4 5 6`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `a b c`.",
            "3. Affichage : `4 5 6 a b c`.",
          ),
        },
        {
          code: `
d = {'m': 10, 'n': 20}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "10 20 m n",
          explication: l(
            "1. `d.values()` → les valeurs : `10 20`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `m n`.",
            "3. Affichage : `10 20 m n`.",
          ),
        },
        {
          code: `
d = {'k': 7, 'p': 8, 'q': 9}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "7 8 9 k p q",
          explication: l(
            "1. `d.values()` → les valeurs : `7 8 9`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `k p q`.",
            "3. Affichage : `7 8 9 k p q`.",
          ),
        },
        {
          code: `
d = {'c': 3, 'b': 2, 'a': 1}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "3 2 1 c b a",
          explication: l(
            "1. `d.values()` → les valeurs : `3 2 1`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `c b a`.",
            "3. Affichage : `3 2 1 c b a`.",
          ),
        },
        {
          code: `
d = {'r': 5, 's': 0}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "5 0 r s",
          explication: l(
            "1. `d.values()` → les valeurs : `5 0`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `r s`.",
            "3. Affichage : `5 0 r s`.",
          ),
        },
        {
          code: `
d = {'u': 2, 'v': 4, 'w': 6}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "2 4 6 u v w",
          explication: l(
            "1. `d.values()` → les valeurs : `2 4 6`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `u v w`.",
            "3. Affichage : `2 4 6 u v w`.",
          ),
        },
        {
          code: `
d = {'e': 9, 'f': 7, 'g': 5}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "9 7 5 e f g",
          explication: l(
            "1. `d.values()` → les valeurs : `9 7 5`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `e f g`.",
            "3. Affichage : `9 7 5 e f g`.",
          ),
        },
        {
          code: `
d = {'h': 1, 'i': 1, 'j': 2}

for x in d.values():
    print(x, end=" ")

for x in d.keys():
    print(x, end=" ")
`,
          reponse: "1 1 2 h i j",
          explication: l(
            "1. `d.values()` → les valeurs : `1 1 2`.",
            "2. `d.keys()` → les clés, dans l'ordre d'ajout : `h i j`.",
            "3. Affichage : `1 1 2 h i j`.",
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
        {
          code: `
d = {"a": 2, "b": 2, "c": 3}
d["a"] = 4
d["d"] = 3

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "12 4 3.0",
          explication: l(
            "1. `d[\"a\"] = 4` remplace une valeur ; `d[\"d\"] = 3` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `4 + 2 + 3 + 3` = `12`.",
            "3. `s / n` → 12 / 4 = `3.0` (la division `/` donne un `float`).",
            "4. Affichage : `12 4 3.0`.",
          ),
        },
        {
          code: `
d = {"a": 1, "b": 2, "c": 3}
d["c"] = 5
d["d"] = 4

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "12 4 3.0",
          explication: l(
            "1. `d[\"c\"] = 5` remplace une valeur ; `d[\"d\"] = 4` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `1 + 2 + 5 + 4` = `12`.",
            "3. `s / n` → 12 / 4 = `3.0` (la division `/` donne un `float`).",
            "4. Affichage : `12 4 3.0`.",
          ),
        },
        {
          code: `
d = {"a": 5, "b": 5, "c": 5}
d["b"] = 7
d["d"] = 2

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "19 4 4.75",
          explication: l(
            "1. `d[\"b\"] = 7` remplace une valeur ; `d[\"d\"] = 2` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `5 + 7 + 5 + 2` = `19`.",
            "3. `s / n` → 19 / 4 = `4.75` (la division `/` donne un `float`).",
            "4. Affichage : `19 4 4.75`.",
          ),
        },
        {
          code: `
d = {"a": 1, "b": 1, "c": 1}
d["a"] = 3
d["d"] = 2

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "7 4 1.75",
          explication: l(
            "1. `d[\"a\"] = 3` remplace une valeur ; `d[\"d\"] = 2` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `3 + 1 + 1 + 2` = `7`.",
            "3. `s / n` → 7 / 4 = `1.75` (la division `/` donne un `float`).",
            "4. Affichage : `7 4 1.75`.",
          ),
        },
        {
          code: `
d = {"a": 4, "b": 6, "c": 2}
d["c"] = 8
d["d"] = 2

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "20 4 5.0",
          explication: l(
            "1. `d[\"c\"] = 8` remplace une valeur ; `d[\"d\"] = 2` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `4 + 6 + 8 + 2` = `20`.",
            "3. `s / n` → 20 / 4 = `5.0` (la division `/` donne un `float`).",
            "4. Affichage : `20 4 5.0`.",
          ),
        },
        {
          code: `
d = {"a": 10, "b": 20, "c": 30}
d["a"] = 40
d["d"] = 10

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "100 4 25.0",
          explication: l(
            "1. `d[\"a\"] = 40` remplace une valeur ; `d[\"d\"] = 10` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `40 + 20 + 30 + 10` = `100`.",
            "3. `s / n` → 100 / 4 = `25.0` (la division `/` donne un `float`).",
            "4. Affichage : `100 4 25.0`.",
          ),
        },
        {
          code: `
d = {"a": 3, "b": 3, "c": 3}
d["b"] = 1
d["d"] = 9

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "16 4 4.0",
          explication: l(
            "1. `d[\"b\"] = 1` remplace une valeur ; `d[\"d\"] = 9` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `3 + 1 + 3 + 9` = `16`.",
            "3. `s / n` → 16 / 4 = `4.0` (la division `/` donne un `float`).",
            "4. Affichage : `16 4 4.0`.",
          ),
        },
        {
          code: `
d = {"a": 2, "b": 4, "c": 6}
d["c"] = 2
d["d"] = 8

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "16 4 4.0",
          explication: l(
            "1. `d[\"c\"] = 2` remplace une valeur ; `d[\"d\"] = 8` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `2 + 4 + 2 + 8` = `16`.",
            "3. `s / n` → 16 / 4 = `4.0` (la division `/` donne un `float`).",
            "4. Affichage : `16 4 4.0`.",
          ),
        },
        {
          code: `
d = {"a": 7, "b": 1, "c": 2}
d["b"] = 5
d["d"] = 6

s = 0
n = len(d)
for v in d.values():
    s += v
print(s, end=" ")
print(n, end=" ")
print(s/n, end=" ")
`,
          reponse: "20 4 5.0",
          explication: l(
            "1. `d[\"b\"] = 5` remplace une valeur ; `d[\"d\"] = 6` ajoute une clé : `n = 4`.",
            "2. Somme des valeurs : `7 + 5 + 2 + 6` = `20`.",
            "3. `s / n` → 20 / 4 = `5.0` (la division `/` donne un `float`).",
            "4. Affichage : `20 4 5.0`.",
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
        {
          code: `
d = {"a": 2, "b": 3, "c": 5}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "p a 2 i i",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `2`, `3`, `5`.",
            "4. Affichage : `p a 2 i i`.",
          ),
        },
        {
          code: `
d = {"x": 1, "y": 3, "z": 4}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "i i p z 4",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `1`, `3`, `4`.",
            "4. Affichage : `i i p z 4`.",
          ),
        },
        {
          code: `
d = {"a": 5, "b": 7, "c": 8}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "i i p c 8",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `5`, `7`, `8`.",
            "4. Affichage : `i i p c 8`.",
          ),
        },
        {
          code: `
d = {"m": 6, "n": 1, "o": 3}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "p m 6 i i",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `6`, `1`, `3`.",
            "4. Affichage : `p m 6 i i`.",
          ),
        },
        {
          code: `
d = {"r": 7, "s": 4, "t": 9}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "i p s 4 i",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `7`, `4`, `9`.",
            "4. Affichage : `i p s 4 i`.",
          ),
        },
        {
          code: `
d = {"a": 3, "b": 5, "c": 6}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "i i p c 6",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `3`, `5`, `6`.",
            "4. Affichage : `i i p c 6`.",
          ),
        },
        {
          code: `
d = {"u": 10, "v": 11, "w": 13}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "p u 10 i i",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `10`, `11`, `13`.",
            "4. Affichage : `p u 10 i i`.",
          ),
        },
        {
          code: `
d = {"e": 9, "f": 8, "g": 7}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "i p f 8 i",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `9`, `8`, `7`.",
            "4. Affichage : `i p f 8 i`.",
          ),
        },
        {
          code: `
d = {"h": 4, "j": 5, "k": 6}

for k, v in d.items():
    if v % 2 == 1:
        print("i", end=" ")
    else:
        print("p", end=" ")
        print(k, end=" ")
        print(v, end=" ")
`,
          reponse: "p h 4 i p k 6",
          explication: l(
            "1. Pour chaque paire, on teste si la **valeur** est impaire.",
            "2. Impaire : on affiche seulement `i`. Paire : on affiche `p`, la clé et la valeur.",
            "3. Valeurs dans l'ordre : `4`, `5`, `6`.",
            "4. Affichage : `p h 4 i p k 6`.",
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
        {
          code: `
d = {
    "a": [(1, 2), (3, 4)],
    "b": [(5, 6)],
    "c": {"a": 1, "b": 2, "c": 3},
    "e": set()
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "2 1 3 0",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `2` élément(s) ; `d[\"b\"]` → `1`.",
            "3. `d[\"c\"]` → `3` ; `d[\"e\"]` → `0`.",
            "4. Affichage : `2 1 3 0`.",
          ),
        },
        {
          code: `
d = {
    "a": [(1, 1)],
    "b": [(2, 2), (3, 3), (4, 4)],
    "c": {"x": 5},
    "e": set()
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "1 3 1 0",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `1` élément(s) ; `d[\"b\"]` → `3`.",
            "3. `d[\"c\"]` → `1` ; `d[\"e\"]` → `0`.",
            "4. Affichage : `1 3 1 0`.",
          ),
        },
        {
          code: `
d = {
    "a": [1, 2, 3, 4],
    "b": [(1, 2), (3, 4)],
    "c": {"a": 1, "b": 2},
    "e": set()
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "4 2 2 0",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `4` élément(s) ; `d[\"b\"]` → `2`.",
            "3. `d[\"c\"]` → `2` ; `d[\"e\"]` → `0`.",
            "4. Affichage : `4 2 2 0`.",
          ),
        },
        {
          code: `
d = {
    "a": set(),
    "b": [(7, 8), (9, 1)],
    "c": {"a": 1, "b": 2, "c": 3},
    "e": [5]
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "0 2 3 1",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `0` élément(s) ; `d[\"b\"]` → `2`.",
            "3. `d[\"c\"]` → `3` ; `d[\"e\"]` → `1`.",
            "4. Affichage : `0 2 3 1`.",
          ),
        },
        {
          code: `
d = {
    "a": [(1, 2), (3, 4), (5, 6)],
    "b": set(),
    "c": {"k": 0},
    "e": [1, 2]
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "3 0 1 2",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `3` élément(s) ; `d[\"b\"]` → `0`.",
            "3. `d[\"c\"]` → `1` ; `d[\"e\"]` → `2`.",
            "4. Affichage : `3 0 1 2`.",
          ),
        },
        {
          code: `
d = {
    "a": (4, 5, 6),
    "b": [(1, 2)],
    "c": {},
    "e": {7, 8}
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "3 1 0 2",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `3` élément(s) ; `d[\"b\"]` → `1`.",
            "3. `d[\"c\"]` → `0` ; `d[\"e\"]` → `2`.",
            "4. Affichage : `3 1 0 2`.",
          ),
        },
        {
          code: `
d = {
    "a": [(1, 2), (1, 2)],
    "b": {3, 3, 4},
    "c": {"a": [1, 2, 3]},
    "e": set()
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "2 2 1 0",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `2` élément(s) ; `d[\"b\"]` → `2`.",
            "3. `d[\"c\"]` → `1` ; `d[\"e\"]` → `0`.",
            "4. Affichage : `2 2 1 0`.",
          ),
        },
        {
          code: `
d = {
    "a": "abcd",
    "b": [(1, 2), (3, 4), (5, 6)],
    "c": {"a": 1, "b": 2},
    "e": []
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "4 3 2 0",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `4` élément(s) ; `d[\"b\"]` → `3`.",
            "3. `d[\"c\"]` → `2` ; `d[\"e\"]` → `0`.",
            "4. Affichage : `4 3 2 0`.",
          ),
        },
        {
          code: `
d = {
    "a": [[1, 2, 3]],
    "b": [1, 2, 3],
    "c": {"m": 1, "n": 2, "o": 3, "p": 4},
    "e": set()
}

for x in d.values():
    print(len(x), end=" ")
`,
          reponse: "1 3 4 0",
          explication: l(
            "1. On affiche `len()` de chaque valeur, dans l'ordre des clés.",
            "2. `d[\"a\"]` → `1` élément(s) ; `d[\"b\"]` → `3`.",
            "3. `d[\"c\"]` → `4` ; `d[\"e\"]` → `0`.",
            "4. Affichage : `1 3 4 0`.",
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
        {
          code: `
d = {
    "a" : [(1,3),(5,7),(9,2)],
    "b" : [(9,2),(1,3)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[1], end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(1, 3), (9, 2)`.",
            "3. Pour chacun, on affiche l'élément d'indice 1.",
            "4. Affichage : `3 2`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(2,4),(6,8),(1,5)],
    "b" : [(6,8),(1,5)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[0], end=" ")
`,
          reponse: "6 1",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(6, 8), (1, 5)`.",
            "3. Pour chacun, on affiche l'élément d'indice 0.",
            "4. Affichage : `6 1`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(3,1),(4,2),(5,3)],
    "b" : [(4,2),(1,3)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[1], end=" ")
`,
          reponse: "2",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(4, 2)`.",
            "3. Pour chacun, on affiche l'élément d'indice 1.",
            "4. Affichage : `2`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(7,8),(5,6),(3,4)],
    "b" : [(3,4),(7,8)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[0], end=" ")
`,
          reponse: "7 3",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(7, 8), (3, 4)`.",
            "3. Pour chacun, on affiche l'élément d'indice 0.",
            "4. Affichage : `7 3`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(1,1),(2,2),(3,3)],
    "b" : [(3,3),(1,1),(4,4)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[1], end=" ")
`,
          reponse: "1 3",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(1, 1), (3, 3)`.",
            "3. Pour chacun, on affiche l'élément d'indice 1.",
            "4. Affichage : `1 3`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(8,2),(6,4),(4,6)],
    "b" : [(2,8),(6,4)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[0], end=" ")
`,
          reponse: "6",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(6, 4)`.",
            "3. Pour chacun, on affiche l'élément d'indice 0.",
            "4. Affichage : `6`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(5,9),(9,5),(1,7)],
    "b" : [(9,5),(7,1)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[1], end=" ")
`,
          reponse: "5",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(9, 5)`.",
            "3. Pour chacun, on affiche l'élément d'indice 1.",
            "4. Affichage : `5`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(10,20),(30,40),(50,60)],
    "b" : [(50,60),(10,20)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[1], end=" ")
`,
          reponse: "20 60",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(10, 20), (50, 60)`.",
            "3. Pour chacun, on affiche l'élément d'indice 1.",
            "4. Affichage : `20 60`.",
          ),
        },
        {
          code: `
d = {
    "a" : [(2,3),(4,5),(6,7)],
    "b" : [(3,2),(4,5),(6,7)]
}

for x in d["a"]:
    if x in d["b"]:
        print(x[0], end=" ")
`,
          reponse: "4 6",
          explication: l(
            "1. On parcourt les tuples de `d[\"a\"]` et on garde ceux qui sont **identiques** à un tuple de `d[\"b\"]` (l'ordre compte).",
            "2. Tuples communs : `(4, 5), (6, 7)`.",
            "3. Pour chacun, on affiche l'élément d'indice 0.",
            "4. Affichage : `4 6`.",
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
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [2, 4, 6],
        "b2": ("x", "y")
    },
    "c": 4.5
}
c = d["b"]

print(d["b"]["b2"][0], end=" ")

for x in d.keys():
    print(x, end=" ")

for x in c["b1"]:
    print(x, end=" ")
`,
          reponse: "x a b c 2 4 6",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"x\", \"y\")` ; l'indice 0 donne `x`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[2, 4, 6]`.",
            "4. Affichage : `x a b c 2 4 6`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [7, 8, 9],
        "b2": ("m", "n")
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
          reponse: "n a b c 7 8 9",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"m\", \"n\")` ; l'indice 1 donne `n`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[7, 8, 9]`.",
            "4. Affichage : `n a b c 7 8 9`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [1, 2],
        "b2": ("u", "v")
    },
    "c": 4.5
}
c = d["b"]

print(d["b"]["b2"][0], end=" ")

for x in d.keys():
    print(x, end=" ")

for x in c["b1"]:
    print(x, end=" ")
`,
          reponse: "u a b c 1 2",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"u\", \"v\")` ; l'indice 0 donne `u`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[1, 2]`.",
            "4. Affichage : `u a b c 1 2`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [10, 20, 30],
        "b2": ("a", "b")
    },
    "c": 4.5
}
c = d["b"]

print(d["b"]["b2"][0], end=" ")

for x in d.keys():
    print(x, end=" ")

for x in c["b1"]:
    print(x, end=" ")
`,
          reponse: "a a b c 10 20 30",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"a\", \"b\")` ; l'indice 0 donne `a`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[10, 20, 30]`.",
            "4. Affichage : `a a b c 10 20 30`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [5, 3, 1],
        "b2": ("oui", "non")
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
          reponse: "non a b c 5 3 1",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"oui\", \"non\")` ; l'indice 1 donne `non`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[5, 3, 1]`.",
            "4. Affichage : `non a b c 5 3 1`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [4, 4],
        "b2": ("g", "d")
    },
    "c": 4.5
}
c = d["b"]

print(d["b"]["b2"][0], end=" ")

for x in d.keys():
    print(x, end=" ")

for x in c["b1"]:
    print(x, end=" ")
`,
          reponse: "g a b c 4 4",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"g\", \"d\")` ; l'indice 0 donne `g`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[4, 4]`.",
            "4. Affichage : `g a b c 4 4`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [9, 6, 3],
        "b2": ("haut", "bas")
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
          reponse: "bas a b c 9 6 3",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"haut\", \"bas\")` ; l'indice 1 donne `bas`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[9, 6, 3]`.",
            "4. Affichage : `bas a b c 9 6 3`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [0, 1, 0],
        "b2": ("e", "f")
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
          reponse: "f a b c 0 1 0",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"e\", \"f\")` ; l'indice 1 donne `f`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[0, 1, 0]`.",
            "4. Affichage : `f a b c 0 1 0`.",
          ),
        },
        {
          code: `
d = {
    "a": 1,
    "b": {
        "b1": [3, 5, 7],
        "b2": ("r", "s")
    },
    "c": 4.5
}
c = d["b"]

print(d["b"]["b2"][0], end=" ")

for x in d.keys():
    print(x, end=" ")

for x in c["b1"]:
    print(x, end=" ")
`,
          reponse: "r a b c 3 5 7",
          explication: l(
            "1. `d[\"b\"][\"b2\"]` → le tuple `(\"r\", \"s\")` ; l'indice 0 donne `r`.",
            "2. Les clés de `d` : `a b c` (les clés du dictionnaire intérieur ne comptent pas).",
            "3. `c[\"b1\"]` → `[3, 5, 7]`.",
            "4. Affichage : `r a b c 3 5 7`.",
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
        {
          code: `
l = [{"a":2,"b":5},{"a":1},{"c":3},{"d":4}]
c = ['a', 'c']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "6",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `a et c`.",
            "2. Valeurs retenues : `2 + 1 + 3` = `6`.",
            "3. Affichage : `6`.",
          ),
        },
        {
          code: `
l = [{"a":4},{"b":3,"c":1},{"c":2},{"a":5}]
c = ['b', 'c']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "6",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `b et c`.",
            "2. Valeurs retenues : `3 + 1 + 2` = `6`.",
            "3. Affichage : `6`.",
          ),
        },
        {
          code: `
l = [{"x":1,"y":2},{"y":3},{"z":4}]
c = ['x', 'z']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "5",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `x et z`.",
            "2. Valeurs retenues : `1 + 4` = `5`.",
            "3. Affichage : `5`.",
          ),
        },
        {
          code: `
l = [{"a":10},{"b":20},{"a":5,"d":1}]
c = ['a', 'd']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "16",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `a et d`.",
            "2. Valeurs retenues : `10 + 5 + 1` = `16`.",
            "3. Affichage : `16`.",
          ),
        },
        {
          code: `
l = [{"m":3,"n":4},{"n":5},{"p":6}]
c = ['n']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "9",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `n`.",
            "2. Valeurs retenues : `4 + 5` = `9`.",
            "3. Affichage : `9`.",
          ),
        },
        {
          code: `
l = [{"a":1,"b":1},{"b":2,"c":2},{"d":3}]
c = ['b', 'd']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "6",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `b et d`.",
            "2. Valeurs retenues : `1 + 2 + 3` = `6`.",
            "3. Affichage : `6`.",
          ),
        },
        {
          code: `
l = [{"k":7},{"j":2,"k":1},{"j":8}]
c = ['k']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "8",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `k`.",
            "2. Valeurs retenues : `7 + 1` = `8`.",
            "3. Affichage : `8`.",
          ),
        },
        {
          code: `
l = [{"a":6,"c":4},{"d":9},{"c":1,"b":2}]
c = ['c', 'd']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "14",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `c et d`.",
            "2. Valeurs retenues : `4 + 9 + 1` = `14`.",
            "3. Affichage : `14`.",
          ),
        },
        {
          code: `
l = [{"u":5},{"v":5,"w":5},{"u":2}]
c = ['u', 'w']

s = 0
for item in l:
    for k in item.keys():
        if k in c :
            s += item[k]

print(s, end=" ")
`,
          reponse: "12",
          explication: l(
            "1. On additionne seulement les valeurs dont la clé est dans `c` : `u et w`.",
            "2. Valeurs retenues : `5 + 5 + 2` = `12`.",
            "3. Affichage : `12`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Défis (3 tirés parmi 15)
    {
      id: "defi-boucles-dictionnaires",
      defi: true,
      nombre: 3,
      notion: "Boucles + dictionnaires + zip + exceptions",
      justification: l(
        "Défi : il faut combiner plusieurs notions de la rencontre (boucles `for`, `range`, `zip`, dictionnaires",
        "et `try` / `except`). Suivez le code tour par tour en notant la valeur de chaque variable.",
      ),
      variantes: [
        {
          code: `
s = 0
p = 0
for i in range(1, 6):
    if i % 2 == 0:
        p += 1
    else:
        s += i
print(s, p)
`,
          reponse: "9 2",
          explication: l(
            "1. Les impairs sont additionnés : 1 + 3 + 5 = `9`.",
            "2. Les pairs (2 et 4) sont seulement comptés : `2`.",
            "3. Affichage : `9 2`.",
          ),
        },
        {
          code: `
noms = ["a", "b", "c"]
notes = [70, 55, 90]
for n, p in zip(noms, notes):
    if p >= 60:
        print(n, p, end=" ")
`,
          reponse: "a 70 c 90",
          explication: l(
            "1. `zip` associe les éléments de même position.",
            "2. Seuls `a` (70) et `c` (90) ont au moins 60.",
            "3. Affichage : `a 70 c 90`.",
          ),
        },
        {
          code: `
d = {}
for x in [3, 1, 3, 2, 3]:
    if x in d:
        d[x] += 1
    else:
        d[x] = 1
print(len(d), d[3])
`,
          reponse: "3 3",
          explication: l(
            "1. Le dictionnaire compte les apparitions de chaque nombre.",
            "2. Il y a `3` clés, et 3 apparaît `3` fois.",
            "3. Affichage : `3 3`.",
          ),
        },
        {
          code: `
stock = {"pommes": 4, "kiwis": 0, "poires": 2}
for fruit, q in stock.items():
    if q == 0:
        continue
    print(fruit, q * 2, end=" ")
`,
          reponse: "pommes 8 poires 4",
          explication: l(
            "1. `continue` passe au tour suivant quand la quantité est 0.",
            "2. On affiche les deux autres fruits avec leur quantité doublée.",
            "3. Affichage : `pommes 8 poires 4`.",
          ),
        },
        {
          code: `
def racine(n):
    if n < 0:
        raise ValueError("negatif")
    return n ** 0.5

for x in [4, -1, 9]:
    try:
        print(racine(x), end=" ")
    except ValueError as e:
        print(e, end=" ")
`,
          reponse: "2.0 negatif 3.0",
          explication: l(
            "1. Le `try` est **dans** la boucle : une erreur n'arrête pas les tours suivants.",
            "2. On obtient `2.0`, puis le message, puis `3.0`.",
            "3. Affichage : `2.0 negatif 3.0`.",
          ),
        },
        {
          code: `
total = 0
for a, b in zip([1, 2, 3], [4, 5, 6]):
    total += a * b
    print(total, end=" ")
`,
          reponse: "4 14 32",
          explication: l(
            "1. Produits successifs : 4, 10, 18.",
            "2. `total` vaut 4, puis 14, puis 32.",
            "3. Affichage : `4 14 32`.",
          ),
        },
        {
          code: `
c = 0
for i in range(3):
    for j in range(i):
        c += 1
    print(c, end=" ")
`,
          reponse: "0 1 3",
          explication: l(
            "1. La boucle intérieure fait `i` tours : 0, 1, puis 2.",
            "2. `c` vaut donc 0, 1, puis 3.",
            "3. Affichage : `0 1 3`.",
          ),
        },
        {
          code: `
ages = {"Ana": 17, "Bob": 20, "Cam": 18}
majeurs = []
for nom in ages:
    if ages[nom] >= 18:
        majeurs.append(nom)
print(len(majeurs), majeurs[0], majeurs[-1])
`,
          reponse: "2 Bob Cam",
          explication: l(
            "1. Parcourir un dictionnaire donne ses **clés**.",
            "2. `Bob` et `Cam` ont au moins 18 ans.",
            "3. Affichage : `2 Bob Cam`.",
          ),
        },
        {
          code: `
for i in range(1, 10):
    if i % 4 == 0:
        break
    if i % 2 == 0:
        continue
    print(i, end=" ")
print("fin", i)
`,
          reponse: "1 3 fin 4",
          explication: l(
            "1. Les pairs sont sautés par `continue` : on affiche 1 puis 3.",
            "2. Quand `i` vaut 4, `break` arrête la boucle ; `i` vaut toujours `4`.",
            "3. Affichage : `1 3 fin 4`.",
          ),
        },
        {
          code: `
notes = {"a": [8, 6], "b": [10, 4, 7]}
for k, v in notes.items():
    print(k, max(v), len(v), end=" ")
`,
          reponse: "a 8 2 b 10 3",
          explication: l(
            "1. Chaque valeur est une liste.",
            "2. Pour `a` : maximum 8, longueur 2. Pour `b` : maximum 10, longueur 3.",
            "3. Affichage : `a 8 2 b 10 3`.",
          ),
        },
        {
          code: `
mots = ["oui", "non", "peut"]
d = {}
for i in range(len(mots)):
    d[mots[i]] = len(mots[i]) + i
for v in d.values():
    print(v, end=" ")
`,
          reponse: "3 4 6",
          explication: l(
            "1. Chaque valeur est la longueur du mot plus son indice.",
            "2. 3 + 0, 3 + 1, puis 4 + 2.",
            "3. Affichage : `3 4 6`.",
          ),
        },
        {
          code: `
valeurs = ["5", "x", "7"]
s = 0
for v in valeurs:
    try:
        s += int(v)
    except ValueError:
        print("erreur", end=" ")
print(s)
`,
          reponse: "erreur 12",
          explication: l(
            "1. `int(\"x\")` lève une erreur : on affiche `erreur` et la boucle continue.",
            "2. La somme des deux nombres valides est `12`.",
            "3. Affichage : `erreur 12`.",
          ),
        },
        {
          code: `
prix = {"a": 10, "b": 20}
panier = ["a", "b", "a", "z"]
total = 0
for article in panier:
    if article in prix:
        total += prix[article]
    else:
        print(article, end=" ")
print(total)
`,
          reponse: "z 40",
          explication: l(
            "1. `z` n'est pas une clé : il est affiché.",
            "2. Total : 10 + 20 + 10 = `40`.",
            "3. Affichage : `z 40`.",
          ),
        },
        {
          code: `
paires = [(1, 5), (6, 2), (4, 4)]
for a, b in paires:
    if a > b:
        print("g", end=" ")
    elif a < b:
        print("d", end=" ")
    else:
        print(a + b, end=" ")
`,
          reponse: "d g 8",
          explication: l(
            "1. Chaque tuple est déballé dans `a` et `b`.",
            "2. 1 < 5 → `d` ; 6 > 2 → `g` ; égalité → 4 + 4 = `8`.",
            "3. Affichage : `d g 8`.",
          ),
        },
        {
          code: `
x = 0
for i in range(2, 9, 3):
    x += i
    print(i, end=" ")
print(x)
`,
          reponse: "2 5 8 15",
          explication: l(
            "1. `range(2, 9, 3)` produit 2, 5 et 8.",
            "2. La somme est `15`.",
            "3. Affichage : `2 5 8 15`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 10 (NumPy).
 *
 * Questions reprises du formulaire Google R10. Dix variantes par question, et une banque de 15 défis dont 3 sont tirés à chaque tentative.
 * Vérification (NumPy doit être installé) : node scripts/verifier-validations.js r10
 */
const questionnaire: Questionnaire = {
  id: "r10",
  titre: "Rencontre 10 · NumPy et simulation",
  seuilReussite: 90,
  consignes: CONSIGNES_SORTIE,
  questions: [
    // ─────────────────────────────────────────────────────────────── Tableaux
    {
      id: "np-array-size",
      notion: "Créer un tableau NumPy, size et parcours",
      lien: "?onglet=numpy-tableaux",
      justification: l(
        "Vérifie que vous savez créer un tableau avec `np.array(...)`, connaître son nombre d'éléments",
        "avec l'attribut `size` (sans parenthèses), et le parcourir avec `for` comme une liste.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([1, 2, 3])

print(t.size, end=" ")
for v in t:
    print(v, end=" ")
`,
          reponse: "3 1 2 3",
          explication: l(
            "1. `t.size` → le tableau contient `3` éléments.",
            "2. La boucle affiche chaque élément : `1 2 3`.",
            "3. Affichage : `3 1 2 3`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([4, 5, 6])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "3 4 5 6",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `3`.",
            "2. La boucle affiche ensuite chaque valeur : `4 5 6`.",
            "3. Affichage : `3 4 5 6`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([7, 2, 9, 1])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "4 7 2 9 1",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `4`.",
            "2. La boucle affiche ensuite chaque valeur : `7 2 9 1`.",
            "3. Affichage : `4 7 2 9 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([10, 20])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "2 10 20",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `2`.",
            "2. La boucle affiche ensuite chaque valeur : `10 20`.",
            "3. Affichage : `2 10 20`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([3, 3, 3])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "3 3 3 3",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `3`.",
            "2. La boucle affiche ensuite chaque valeur : `3 3 3`.",
            "3. Affichage : `3 3 3 3`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([8, 6, 4, 2])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "4 8 6 4 2",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `4`.",
            "2. La boucle affiche ensuite chaque valeur : `8 6 4 2`.",
            "3. Affichage : `4 8 6 4 2`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([5, 15, 25])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "3 5 15 25",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `3`.",
            "2. La boucle affiche ensuite chaque valeur : `5 15 25`.",
            "3. Affichage : `3 5 15 25`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1, 2, 3, 4, 5])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "5 1 2 3 4 5",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `5`.",
            "2. La boucle affiche ensuite chaque valeur : `1 2 3 4 5`.",
            "3. Affichage : `5 1 2 3 4 5`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([9, 0, 7])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "3 9 0 7",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `3`.",
            "2. La boucle affiche ensuite chaque valeur : `9 0 7`.",
            "3. Affichage : `3 9 0 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([100, 200, 300, 400])

print(t.size, end=" ")

for v in t:
    print(v, end=" ")
`,
          reponse: "4 100 200 300 400",
          explication: l(
            "1. `t.size` → le nombre d'éléments : `4`.",
            "2. La boucle affiche ensuite chaque valeur : `100 200 300 400`.",
            "3. Affichage : `4 100 200 300 400`.",
          ),
        },
      ],
    },
    {
      id: "np-arange",
      notion: "np.arange(debut, fin, pas)",
      lien: "?onglet=numpy-tableaux",
      justification: l(
        "Vérifie que vous savez que `np.arange(debut, fin, pas)` fonctionne comme `range` :",
        "la valeur `fin` est **exclue**.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.arange(0, 10, 2)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 2 4 6 8",
          explication: l(
            "1. De 0 à 10 (exclu), par bonds de 2 : 0, 2, 4, 6, 8.",
            "2. Affichage : `0 2 4 6 8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(0, 8, 2)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 2 4 6",
          explication: l(
            "1. `np.arange(0, 8, 2)` part de 0 et avance par bonds de 2.",
            "2. La fin 8 est **exclue** : on obtient `0 2 4 6`.",
            "3. Affichage : `0 2 4 6`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(1, 10, 3)

for v in t:
    print(v, end=" ")
`,
          reponse: "1 4 7",
          explication: l(
            "1. `np.arange(1, 10, 3)` part de 1 et avance par bonds de 3.",
            "2. La fin 10 est **exclue** : on obtient `1 4 7`.",
            "3. Affichage : `1 4 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(2, 12, 3)

for v in t:
    print(v, end=" ")
`,
          reponse: "2 5 8 11",
          explication: l(
            "1. `np.arange(2, 12, 3)` part de 2 et avance par bonds de 3.",
            "2. La fin 12 est **exclue** : on obtient `2 5 8 11`.",
            "3. Affichage : `2 5 8 11`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(0, 20, 5)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 5 10 15",
          explication: l(
            "1. `np.arange(0, 20, 5)` part de 0 et avance par bonds de 5.",
            "2. La fin 20 est **exclue** : on obtient `0 5 10 15`.",
            "3. Affichage : `0 5 10 15`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(5, 9, 1)

for v in t:
    print(v, end=" ")
`,
          reponse: "5 6 7 8",
          explication: l(
            "1. `np.arange(5, 9, 1)` part de 5 et avance par bonds de 1.",
            "2. La fin 9 est **exclue** : on obtient `5 6 7 8`.",
            "3. Affichage : `5 6 7 8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(10, 50, 10)

for v in t:
    print(v, end=" ")
`,
          reponse: "10 20 30 40",
          explication: l(
            "1. `np.arange(10, 50, 10)` part de 10 et avance par bonds de 10.",
            "2. La fin 50 est **exclue** : on obtient `10 20 30 40`.",
            "3. Affichage : `10 20 30 40`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(3, 15, 4)

for v in t:
    print(v, end=" ")
`,
          reponse: "3 7 11",
          explication: l(
            "1. `np.arange(3, 15, 4)` part de 3 et avance par bonds de 4.",
            "2. La fin 15 est **exclue** : on obtient `3 7 11`.",
            "3. Affichage : `3 7 11`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(1, 8, 2)

for v in t:
    print(v, end=" ")
`,
          reponse: "1 3 5 7",
          explication: l(
            "1. `np.arange(1, 8, 2)` part de 1 et avance par bonds de 2.",
            "2. La fin 8 est **exclue** : on obtient `1 3 5 7`.",
            "3. Affichage : `1 3 5 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(0, 15, 3)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 3 6 9 12",
          explication: l(
            "1. `np.arange(0, 15, 3)` part de 0 et avance par bonds de 3.",
            "2. La fin 15 est **exclue** : on obtient `0 3 6 9 12`.",
            "3. Affichage : `0 3 6 9 12`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Calcul vectorisé
    {
      id: "np-vectorise",
      notion: "Calcul vectorisé (élément par élément)",
      lien: "?onglet=numpy-vectorise",
      justification: l(
        "Vérifie que vous savez qu'une opération entre deux tableaux se fait **élément par élément**",
        "(le 1ᵉʳ avec le 1ᵉʳ, le 2ᵉ avec le 2ᵉ…), en respectant la priorité des opérateurs.",
      ),
      variantes: [
        {
          code: `
import numpy as np

a = np.array([1, 2, 3])
b = np.array([10, 20, 30])
c = a * b + a

for v in c:
    print(v, end=" ")
`,
          reponse: "11 42 93",
          explication: l(
            "1. `a * b` → `[1×10, 2×20, 3×30]` → `[10, 40, 90]`.",
            "2. `+ a` → `[10+1, 40+2, 90+3]` → `[11, 42, 93]`.",
            "3. Affichage : `11 42 93`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([2, 3, 4])
b = np.array([5, 5, 5])
c = a * b + a

for v in c:
    print(v, end=" ")
`,
          reponse: "12 18 24",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `10 15 20`.",
            "2. Puis `+ a`, élément par élément → `12 18 24`.",
            "3. Affichage : `12 18 24`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([1, 2, 3])
b = np.array([4, 4, 4])
c = a * b + a

for v in c:
    print(v, end=" ")
`,
          reponse: "5 10 15",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `4 8 12`.",
            "2. Puis `+ a`, élément par élément → `5 10 15`.",
            "3. Affichage : `5 10 15`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([3, 4, 5])
b = np.array([2, 2, 2])
c = a * b - a

for v in c:
    print(v, end=" ")
`,
          reponse: "3 4 5",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `6 8 10`.",
            "2. Puis `- a`, élément par élément → `3 4 5`.",
            "3. Affichage : `3 4 5`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([1, 2, 3])
b = np.array([10, 10, 10])
c = a * b - a

for v in c:
    print(v, end=" ")
`,
          reponse: "9 18 27",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `10 20 30`.",
            "2. Puis `- a`, élément par élément → `9 18 27`.",
            "3. Affichage : `9 18 27`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([5, 6, 7])
b = np.array([1, 1, 1])
c = a * b + a

for v in c:
    print(v, end=" ")
`,
          reponse: "10 12 14",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `5 6 7`.",
            "2. Puis `+ a`, élément par élément → `10 12 14`.",
            "3. Affichage : `10 12 14`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([2, 4, 6])
b = np.array([3, 3, 3])
c = a * b + a

for v in c:
    print(v, end=" ")
`,
          reponse: "8 16 24",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `6 12 18`.",
            "2. Puis `+ a`, élément par élément → `8 16 24`.",
            "3. Affichage : `8 16 24`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([1, 3, 5])
b = np.array([2, 3, 4])
c = a * b + a

for v in c:
    print(v, end=" ")
`,
          reponse: "3 12 25",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `2 9 20`.",
            "2. Puis `+ a`, élément par élément → `3 12 25`.",
            "3. Affichage : `3 12 25`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([4, 5, 6])
b = np.array([10, 10, 10])
c = a * b + a

for v in c:
    print(v, end=" ")
`,
          reponse: "44 55 66",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `40 50 60`.",
            "2. Puis `+ a`, élément par élément → `44 55 66`.",
            "3. Affichage : `44 55 66`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([2, 2, 2])
b = np.array([3, 4, 5])
c = a * b - a

for v in c:
    print(v, end=" ")
`,
          reponse: "4 6 8",
          explication: l(
            "1. Le calcul se fait **élément par élément** : d'abord `a * b`, soit `6 8 10`.",
            "2. Puis `- a`, élément par élément → `4 6 8`.",
            "3. Affichage : `4 6 8`.",
          ),
        },
      ],
    },
    {
      id: "np-statistiques",
      notion: "np.sum, np.max, np.mean et np.argmax",
      lien: "?onglet=numpy-vectorise",
      justification: l(
        "Vérifie que vous connaissez les fonctions statistiques de NumPy, et en particulier la différence",
        "entre `np.max` (la **valeur** maximale) et `np.argmax` (l'**indice** de la valeur maximale).",
      ),
      variantes: [
        {
          code: `
import numpy as np

scores = np.array([4, 8, 2, 6])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "20 8 5 1",
          explication: l(
            "1. `np.sum` → 4 + 8 + 2 + 6 = `20`.",
            "2. `np.max` → la plus grande valeur : `8`.",
            "3. `np.mean` → 20 / 4 = 5.0, et `int(...)` → `5`.",
            "4. `np.argmax` → l'**indice** du maximum : 8 est à l'indice `1`.",
            "5. Affichage : `20 8 5 1`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([1, 9, 3, 7])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "20 9 5 1",
          explication: l(
            "1. La somme est `20` et le maximum `9`.",
            "2. La moyenne : 20 / 4 = 5.0, et `int()` donne `5`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `1`.",
            "4. Affichage : `20 9 5 1`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([10, 4, 6, 8])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "28 10 7 0",
          explication: l(
            "1. La somme est `28` et le maximum `10`.",
            "2. La moyenne : 28 / 4 = 7.0, et `int()` donne `7`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `0`.",
            "4. Affichage : `28 10 7 0`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([2, 4, 12, 2])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "20 12 5 2",
          explication: l(
            "1. La somme est `20` et le maximum `12`.",
            "2. La moyenne : 20 / 4 = 5.0, et `int()` donne `5`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `2`.",
            "4. Affichage : `20 12 5 2`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([5, 7, 9, 3])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "24 9 6 2",
          explication: l(
            "1. La somme est `24` et le maximum `9`.",
            "2. La moyenne : 24 / 4 = 6.0, et `int()` donne `6`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `2`.",
            "4. Affichage : `24 9 6 2`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([3, 3, 11, 3])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "20 11 5 2",
          explication: l(
            "1. La somme est `20` et le maximum `11`.",
            "2. La moyenne : 20 / 4 = 5.0, et `int()` donne `5`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `2`.",
            "4. Affichage : `20 11 5 2`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([20, 10, 30, 40])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "100 40 25 3",
          explication: l(
            "1. La somme est `100` et le maximum `40`.",
            "2. La moyenne : 100 / 4 = 25.0, et `int()` donne `25`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `3`.",
            "4. Affichage : `100 40 25 3`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([6, 14, 2, 2])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "24 14 6 1",
          explication: l(
            "1. La somme est `24` et le maximum `14`.",
            "2. La moyenne : 24 / 4 = 6.0, et `int()` donne `6`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `1`.",
            "4. Affichage : `24 14 6 1`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([9, 1, 5, 13])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "28 13 7 3",
          explication: l(
            "1. La somme est `28` et le maximum `13`.",
            "2. La moyenne : 28 / 4 = 7.0, et `int()` donne `7`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `3`.",
            "4. Affichage : `28 13 7 3`.",
          ),
        },
        {
          code: `
import numpy as np

scores = np.array([8, 8, 16, 0])

print(np.sum(scores), end=" ")
print(np.max(scores), end=" ")
print(int(np.mean(scores)), end=" ")
print(np.argmax(scores), end=" ")
`,
          reponse: "32 16 8 2",
          explication: l(
            "1. La somme est `32` et le maximum `16`.",
            "2. La moyenne : 32 / 4 = 8.0, et `int()` donne `8`.",
            "3. `np.argmax` donne l'**indice** du maximum (pas sa valeur) : `2`.",
            "4. Affichage : `32 16 8 2`.",
          ),
        },
      ],
    },
    {
      id: "np-abs-floor-ceil",
      notion: "np.abs, np.floor et np.ceil",
      lien: "?onglet=numpy-vectorise",
      justification: l(
        "Vérifie que vous savez arrondir correctement, y compris avec des nombres **négatifs** :",
        "",
        "- `np.floor` arrondit vers le bas (vers −∞) : `floor(-3.7)` → `-4.0` ;",
        "- `np.ceil` arrondit vers le haut (vers +∞) : `ceil(-0.5)` → `-0.0` ;",
        "- les deux retournent des `float`.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([-3.7, 1.2, -1.5])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "3.7 -4.0 -1.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de −3.7 → `3.7`.",
            "2. `np.floor(t)[0]` → vers le bas : −3.7 devient `-4.0` (et non −3).",
            "3. `np.ceil(t)[2]` → vers le haut : −1.5 devient `-1.0` (et non −2).",
            "4. Affichage : `3.7 -4.0 -1.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-2.5, 4.1, -1.5])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "2.5 -3.0 -1.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-2.5` → `2.5`.",
            "2. `np.floor(t)[0]` arrondit -2.5 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit -1.5 **vers le haut**.",
            "4. Affichage : `2.5 -3.0 -1.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-4.2, 0.5, 2.3])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "4.2 -5.0 3.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-4.2` → `4.2`.",
            "2. `np.floor(t)[0]` arrondit -4.2 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit 2.3 **vers le haut**.",
            "4. Affichage : `4.2 -5.0 3.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-1.1, 3.3, -2.6])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "1.1 -2.0 -2.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-1.1` → `1.1`.",
            "2. `np.floor(t)[0]` arrondit -1.1 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit -2.6 **vers le haut**.",
            "4. Affichage : `1.1 -2.0 -2.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-5.9, 2.2, 6.4])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "5.9 -6.0 7.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-5.9` → `5.9`.",
            "2. `np.floor(t)[0]` arrondit -5.9 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit 6.4 **vers le haut**.",
            "4. Affichage : `5.9 -6.0 7.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-6.5, 1.0, -3.2])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "6.5 -7.0 -3.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-6.5` → `6.5`.",
            "2. `np.floor(t)[0]` arrondit -6.5 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit -3.2 **vers le haut**.",
            "4. Affichage : `6.5 -7.0 -3.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-8.3, 7.7, 1.8])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "8.3 -9.0 2.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-8.3` → `8.3`.",
            "2. `np.floor(t)[0]` arrondit -8.3 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit 1.8 **vers le haut**.",
            "4. Affichage : `8.3 -9.0 2.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-2.9, 5.5, -4.4])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "2.9 -3.0 -4.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-2.9` → `2.9`.",
            "2. `np.floor(t)[0]` arrondit -2.9 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit -4.4 **vers le haut**.",
            "4. Affichage : `2.9 -3.0 -4.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-7.4, 0.2, 3.6])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "7.4 -8.0 4.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-7.4` → `7.4`.",
            "2. `np.floor(t)[0]` arrondit -7.4 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit 3.6 **vers le haut**.",
            "4. Affichage : `7.4 -8.0 4.0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-9.1, 8.8, -6.7])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "9.1 -10.0 -6.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de `-9.1` → `9.1`.",
            "2. `np.floor(t)[0]` arrondit -9.1 **vers le bas**.",
            "3. `np.ceil(t)[2]` arrondit -6.7 **vers le haut**.",
            "4. Affichage : `9.1 -10.0 -6.0`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Bornes et correction
    {
      id: "np-clip",
      notion: "Borner les valeurs avec np.clip",
      lien: "?onglet=numpy-bornes",
      justification: l(
        "Vérifie que vous savez que `np.clip(t, min, max)` ramène chaque valeur dans l'intervalle :",
        "ce qui est sous le minimum devient le minimum, ce qui dépasse le maximum devient le maximum.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([-2, 5, 12, 7])
t = np.clip(t, 0, 10)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 5 10 7",
          explication: l(
            "1. −2 est sous 0 → `0`.",
            "2. 5 et 7 sont dans l'intervalle → inchangés.",
            "3. 12 dépasse 10 → `10`.",
            "4. Affichage : `0 5 10 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-5, 3, 15, 8])
t = np.clip(t, 0, 10)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 3 10 8",
          explication: l(
            "1. `np.clip(t, 0, 10)` remplace les valeurs sous 0 par 0 et au-dessus de 10 par 10.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `0 3 10 8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1, 7, 20, 4])
t = np.clip(t, 5, 15)

for v in t:
    print(v, end=" ")
`,
          reponse: "5 7 15 5",
          explication: l(
            "1. `np.clip(t, 5, 15)` remplace les valeurs sous 5 par 5 et au-dessus de 15 par 15.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `5 7 15 5`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([30, -1, 12, 50])
t = np.clip(t, 0, 25)

for v in t:
    print(v, end=" ")
`,
          reponse: "25 0 12 25",
          explication: l(
            "1. `np.clip(t, 0, 25)` remplace les valeurs sous 0 par 0 et au-dessus de 25 par 25.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `25 0 12 25`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, 9, 6, 11])
t = np.clip(t, 3, 9)

for v in t:
    print(v, end=" ")
`,
          reponse: "3 9 6 9",
          explication: l(
            "1. `np.clip(t, 3, 9)` remplace les valeurs sous 3 par 3 et au-dessus de 9 par 9.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `3 9 6 9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-8, -2, 4, 9])
t = np.clip(t, -5, 5)

for v in t:
    print(v, end=" ")
`,
          reponse: "-5 -2 4 5",
          explication: l(
            "1. `np.clip(t, -5, 5)` remplace les valeurs sous -5 par -5 et au-dessus de 5 par 5.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `-5 -2 4 5`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([60, 110, 85, 40])
t = np.clip(t, 50, 100)

for v in t:
    print(v, end=" ")
`,
          reponse: "60 100 85 50",
          explication: l(
            "1. `np.clip(t, 50, 100)` remplace les valeurs sous 50 par 50 et au-dessus de 100 par 100.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `60 100 85 50`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([0, 4, 8, 12])
t = np.clip(t, 2, 8)

for v in t:
    print(v, end=" ")
`,
          reponse: "2 4 8 8",
          explication: l(
            "1. `np.clip(t, 2, 8)` remplace les valeurs sous 2 par 2 et au-dessus de 8 par 8.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `2 4 8 8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([25, 5, 15, 35])
t = np.clip(t, 10, 30)

for v in t:
    print(v, end=" ")
`,
          reponse: "25 10 15 30",
          explication: l(
            "1. `np.clip(t, 10, 30)` remplace les valeurs sous 10 par 10 et au-dessus de 30 par 30.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `25 10 15 30`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([7, -3, 13, 1])
t = np.clip(t, 1, 7)

for v in t:
    print(v, end=" ")
`,
          reponse: "7 1 7 1",
          explication: l(
            "1. `np.clip(t, 1, 7)` remplace les valeurs sous 1 par 1 et au-dessus de 7 par 7.",
            "2. Les valeurs déjà dans l'intervalle ne changent pas.",
            "3. Affichage : `7 1 7 1`.",
          ),
        },
      ],
    },
    {
      id: "np-maximum-deux-tableaux",
      notion: "np.maximum entre deux tableaux",
      lien: "?onglet=numpy-bornes",
      justification: l(
        "Vérifie que vous distinguez `np.maximum(a, b)`, qui compare **élément par élément** et retourne",
        "un tableau, de `np.max(a)`, qui retourne une seule valeur.",
      ),
      variantes: [
        {
          code: `
import numpy as np

a = np.array([3, 8, 1, 6])
b = np.array([5, 2, 4, 6])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "5 8 4 6",
          explication: l(
            "1. On garde le plus grand de chaque paire : max(3, 5) = 5, max(8, 2) = 8, max(1, 4) = 4, max(6, 6) = 6.",
            "2. Affichage : `5 8 4 6`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([1, 9, 3, 7])
b = np.array([4, 2, 8, 7])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "4 9 8 7",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `4 9 8 7`.",
            "3. Affichage : `4 9 8 7`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([10, 2, 6, 5])
b = np.array([3, 4, 6, 9])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "10 4 6 9",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `10 4 6 9`.",
            "3. Affichage : `10 4 6 9`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([5, 5, 1, 0])
b = np.array([2, 8, 0, 3])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "5 8 1 3",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `5 8 1 3`.",
            "3. Affichage : `5 8 1 3`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([7, 1, 9, 2])
b = np.array([6, 3, 4, 8])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "7 3 9 8",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `7 3 9 8`.",
            "3. Affichage : `7 3 9 8`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([12, 8, 4, 6])
b = np.array([11, 9, 5, 2])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "12 9 5 6",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `12 9 5 6`.",
            "3. Affichage : `12 9 5 6`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([0, 6, 2, 8])
b = np.array([1, 5, 7, 3])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "1 6 7 8",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `1 6 7 8`.",
            "3. Affichage : `1 6 7 8`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([20, 35, 10, 5])
b = np.array([25, 30, 10, 15])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "25 35 10 15",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `25 35 10 15`.",
            "3. Affichage : `25 35 10 15`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([4, 4, 4, 4])
b = np.array([1, 6, 3, 9])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "4 6 4 9",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `4 6 4 9`.",
            "3. Affichage : `4 6 4 9`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([9, 7, 5, 3])
b = np.array([2, 4, 6, 8])
m = np.maximum(a, b)

for v in m:
    print(v, end=" ")
`,
          reponse: "9 7 6 8",
          explication: l(
            "1. `np.maximum` compare les deux tableaux **position par position**.",
            "2. Il garde le plus grand de chaque paire → `9 7 6 8`.",
            "3. Affichage : `9 7 6 8`.",
          ),
        },
      ],
    },
    {
      id: "np-maximum-minimum-bornes",
      notion: "Borner avec np.maximum puis np.minimum",
      lien: "?onglet=numpy-bornes",
      justification: l(
        "Vérifie que vous savez borner un tableau en deux étapes : `np.maximum(t, 0)` remplace les valeurs",
        "sous 0 par 0 (borne **inférieure**), puis `np.minimum(t, 5)` remplace celles au-dessus de 5 par 5 (borne **supérieure**).",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([-1, 2, 9, 4])
t = np.maximum(t, 0)
t = np.minimum(t, 5)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 2 5 4",
          explication: l(
            "1. `np.maximum(t, 0)` → `[0, 2, 9, 4]` (−1 devient 0).",
            "2. `np.minimum(t, 5)` → `[0, 2, 5, 4]` (9 devient 5).",
            "3. Affichage : `0 2 5 4`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-4, 1, 8, 3])
t = np.maximum(t, 0)
t = np.minimum(t, 6)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 1 6 3",
          explication: l(
            "1. `np.maximum(t, 0)` remonte à 0 les valeurs trop petites.",
            "2. `np.minimum(t, 6)` ramène à 6 les valeurs trop grandes.",
            "3. Affichage : `0 1 6 3`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, -7, 12, 5])
t = np.maximum(t, 0)
t = np.minimum(t, 10)

for v in t:
    print(v, end=" ")
`,
          reponse: "2 0 10 5",
          explication: l(
            "1. `np.maximum(t, 0)` remonte à 0 les valeurs trop petites.",
            "2. `np.minimum(t, 10)` ramène à 10 les valeurs trop grandes.",
            "3. Affichage : `2 0 10 5`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([15, 4, -1, 7])
t = np.maximum(t, 1)
t = np.minimum(t, 9)

for v in t:
    print(v, end=" ")
`,
          reponse: "9 4 1 7",
          explication: l(
            "1. `np.maximum(t, 1)` remonte à 1 les valeurs trop petites.",
            "2. `np.minimum(t, 9)` ramène à 9 les valeurs trop grandes.",
            "3. Affichage : `9 4 1 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-2, -9, 3, 20])
t = np.maximum(t, 0)
t = np.minimum(t, 3)

for v in t:
    print(v, end=" ")
`,
          reponse: "0 0 3 3",
          explication: l(
            "1. `np.maximum(t, 0)` remonte à 0 les valeurs trop petites.",
            "2. `np.minimum(t, 3)` ramène à 3 les valeurs trop grandes.",
            "3. Affichage : `0 0 3 3`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([6, 11, 1, 8])
t = np.maximum(t, 3)
t = np.minimum(t, 8)

for v in t:
    print(v, end=" ")
`,
          reponse: "6 8 3 8",
          explication: l(
            "1. `np.maximum(t, 3)` remonte à 3 les valeurs trop petites.",
            "2. `np.minimum(t, 8)` ramène à 8 les valeurs trop grandes.",
            "3. Affichage : `6 8 3 8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([30, -5, 10, 45])
t = np.maximum(t, 0)
t = np.minimum(t, 40)

for v in t:
    print(v, end=" ")
`,
          reponse: "30 0 10 40",
          explication: l(
            "1. `np.maximum(t, 0)` remonte à 0 les valeurs trop petites.",
            "2. `np.minimum(t, 40)` ramène à 40 les valeurs trop grandes.",
            "3. Affichage : `30 0 10 40`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-1, 0, 5, 9])
t = np.maximum(t, 2)
t = np.minimum(t, 5)

for v in t:
    print(v, end=" ")
`,
          reponse: "2 2 5 5",
          explication: l(
            "1. `np.maximum(t, 2)` remonte à 2 les valeurs trop petites.",
            "2. `np.minimum(t, 5)` ramène à 5 les valeurs trop grandes.",
            "3. Affichage : `2 2 5 5`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([100, 40, 75, 10])
t = np.maximum(t, 50)
t = np.minimum(t, 90)

for v in t:
    print(v, end=" ")
`,
          reponse: "90 50 75 50",
          explication: l(
            "1. `np.maximum(t, 50)` remonte à 50 les valeurs trop petites.",
            "2. `np.minimum(t, 90)` ramène à 90 les valeurs trop grandes.",
            "3. Affichage : `90 50 75 50`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([7, -6, 2, 13])
t = np.maximum(t, -3)
t = np.minimum(t, 7)

for v in t:
    print(v, end=" ")
`,
          reponse: "7 -3 2 7",
          explication: l(
            "1. `np.maximum(t, -3)` remonte à -3 les valeurs trop petites.",
            "2. `np.minimum(t, 7)` ramène à 7 les valeurs trop grandes.",
            "3. Affichage : `7 -3 2 7`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Filtres et masques
    {
      id: "np-any-all",
      notion: "np.any et np.all",
      lien: "?onglet=numpy-conditions",
      justification: l(
        "Vérifie que vous savez que `np.any` est vrai si **au moins un** élément respecte la condition,",
        "et `np.all` seulement si **tous** la respectent.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([3, -1, 5, 8])

print(np.any(t < 0), end=" ")
print(np.all(t < 10), end=" ")
`,
          reponse: "True True",
          explication: l(
            "1. `t < 0` → `[False, True, False, False]` : au moins un `True` → `np.any` donne `True`.",
            "2. `t < 10` → tous `True` → `np.all` donne `True`.",
            "3. Affichage : `True True`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([4, 7, 2, 9])

print(np.any(t < 0), end=" ")
print(np.all(t < 10), end=" ")
`,
          reponse: "False True",
          explication: l(
            "1. `np.any(t < 0)` : au moins une valeur est-elle sous 0? → `False`.",
            "2. `np.all(t < 10)` : **toutes** les valeurs sont-elles sous 10? → `True`.",
            "3. Affichage : `False True`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-3, 5, 6, 1])

print(np.any(t < 0), end=" ")
print(np.all(t < 5), end=" ")
`,
          reponse: "True False",
          explication: l(
            "1. `np.any(t < 0)` : au moins une valeur est-elle sous 0? → `True`.",
            "2. `np.all(t < 5)` : **toutes** les valeurs sont-elles sous 5? → `False`.",
            "3. Affichage : `True False`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([8, 9, 12, 15])

print(np.any(t < 5), end=" ")
print(np.all(t < 20), end=" ")
`,
          reponse: "False True",
          explication: l(
            "1. `np.any(t < 5)` : au moins une valeur est-elle sous 5? → `False`.",
            "2. `np.all(t < 20)` : **toutes** les valeurs sont-elles sous 20? → `True`.",
            "3. Affichage : `False True`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1, -2, -6, 4])

print(np.any(t < 0), end=" ")
print(np.all(t < 4), end=" ")
`,
          reponse: "True False",
          explication: l(
            "1. `np.any(t < 0)` : au moins une valeur est-elle sous 0? → `True`.",
            "2. `np.all(t < 4)` : **toutes** les valeurs sont-elles sous 4? → `False`.",
            "3. Affichage : `True False`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([10, 20, 30])

print(np.any(t < 15), end=" ")
print(np.all(t < 25), end=" ")
`,
          reponse: "True False",
          explication: l(
            "1. `np.any(t < 15)` : au moins une valeur est-elle sous 15? → `True`.",
            "2. `np.all(t < 25)` : **toutes** les valeurs sont-elles sous 25? → `False`.",
            "3. Affichage : `True False`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, 4, 6, 8])

print(np.any(t < 2), end=" ")
print(np.all(t < 9), end=" ")
`,
          reponse: "False True",
          explication: l(
            "1. `np.any(t < 2)` : au moins une valeur est-elle sous 2? → `False`.",
            "2. `np.all(t < 9)` : **toutes** les valeurs sont-elles sous 9? → `True`.",
            "3. Affichage : `False True`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([0, 3, 7, 11])

print(np.any(t < 1), end=" ")
print(np.all(t < 11), end=" ")
`,
          reponse: "True False",
          explication: l(
            "1. `np.any(t < 1)` : au moins une valeur est-elle sous 1? → `True`.",
            "2. `np.all(t < 11)` : **toutes** les valeurs sont-elles sous 11? → `False`.",
            "3. Affichage : `True False`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([5, 5, 5])

print(np.any(t < 5), end=" ")
print(np.all(t < 6), end=" ")
`,
          reponse: "False True",
          explication: l(
            "1. `np.any(t < 5)` : au moins une valeur est-elle sous 5? → `False`.",
            "2. `np.all(t < 6)` : **toutes** les valeurs sont-elles sous 6? → `True`.",
            "3. Affichage : `False True`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-1, 13, 6, 2])

print(np.any(t < 0), end=" ")
print(np.all(t < 12), end=" ")
`,
          reponse: "True False",
          explication: l(
            "1. `np.any(t < 0)` : au moins une valeur est-elle sous 0? → `True`.",
            "2. `np.all(t < 12)` : **toutes** les valeurs sont-elles sous 12? → `False`.",
            "3. Affichage : `True False`.",
          ),
        },
      ],
    },
    {
      id: "np-masque-et",
      notion: "Masque avec & (et)",
      lien: "?onglet=numpy-conditions",
      justification: l(
        "Vérifie que vous savez filtrer un tableau avec un masque qui combine deux conditions avec `&` (et).",
        "Chaque condition doit être entre **parenthèses**. Le résultat garde l'ordre d'origine.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([5, 12, 18, 25, 3])
r = t[(t >= 10) & (t <= 20)]

print(len(r), end=" ")
for v in r:
    print(v, end=" ")
`,
          reponse: "2 12 18",
          explication: l(
            "1. On garde les valeurs entre 10 et 20 inclusivement : 12 et 18.",
            "2. `len(r)` → `2`, puis la boucle affiche `12 18`.",
            "3. Affichage : `2 12 18`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([4, 11, 15, 30, 8])
r = t[(t >= 10) & (t <= 20)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "2 11 15",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 10 **et** ≤ 20 (bornes incluses).",
            "2. Valeurs gardées : `11 15`, donc `len(r)` → `2`.",
            "3. Affichage : `2 11 15`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1, 6, 9, 12, 3])
r = t[(t >= 5) & (t <= 10)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "2 6 9",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 5 **et** ≤ 10 (bornes incluses).",
            "2. Valeurs gardées : `6 9`, donc `len(r)` → `2`.",
            "3. Affichage : `2 6 9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([22, 35, 18, 27, 40])
r = t[(t >= 20) & (t <= 30)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "2 22 27",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 20 **et** ≤ 30 (bornes incluses).",
            "2. Valeurs gardées : `22 27`, donc `len(r)` → `2`.",
            "3. Affichage : `2 22 27`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, 4, 6, 8, 10])
r = t[(t >= 4) & (t <= 8)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "3 4 6 8",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 4 **et** ≤ 8 (bornes incluses).",
            "2. Valeurs gardées : `4 6 8`, donc `len(r)` → `3`.",
            "3. Affichage : `3 4 6 8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([50, 75, 90, 20, 60])
r = t[(t >= 50) & (t <= 75)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "3 50 75 60",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 50 **et** ≤ 75 (bornes incluses).",
            "2. Valeurs gardées : `50 75 60`, donc `len(r)` → `3`.",
            "3. Affichage : `3 50 75 60`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([7, 13, 2, 19, 11])
r = t[(t >= 10) & (t <= 15)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "2 13 11",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 10 **et** ≤ 15 (bornes incluses).",
            "2. Valeurs gardées : `13 11`, donc `len(r)` → `2`.",
            "3. Affichage : `2 13 11`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([0, 5, 10, 15, 20])
r = t[(t >= 5) & (t <= 15)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "3 5 10 15",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 5 **et** ≤ 15 (bornes incluses).",
            "2. Valeurs gardées : `5 10 15`, donc `len(r)` → `3`.",
            "3. Affichage : `3 5 10 15`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([33, 12, 45, 28, 9])
r = t[(t >= 25) & (t <= 35)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "2 33 28",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 25 **et** ≤ 35 (bornes incluses).",
            "2. Valeurs gardées : `33 28`, donc `len(r)` → `2`.",
            "3. Affichage : `2 33 28`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([3, 1, 4, 8, 5])
r = t[(t >= 3) & (t <= 5)]

print(len(r), end=" ")

for v in r:
    print(v, end=" ")
`,
          reponse: "3 3 4 5",
          explication: l(
            "1. `&` exige les **deux** conditions : être ≥ 3 **et** ≤ 5 (bornes incluses).",
            "2. Valeurs gardées : `3 4 5`, donc `len(r)` → `3`.",
            "3. Affichage : `3 3 4 5`.",
          ),
        },
      ],
    },
    {
      id: "np-masque-ou",
      notion: "Masque avec | (ou)",
      lien: "?onglet=numpy-conditions",
      justification: l(
        "Vérifie que vous savez combiner deux conditions avec `|` (ou) : on garde une valeur si **au moins**",
        "une des conditions est vraie, dans l'ordre d'origine du tableau.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([2, 7, 1, 9, 4])
r = t[(t < 3) | (t > 8)]

for v in r:
    print(v, end=" ")
`,
          reponse: "2 1 9",
          explication: l(
            "1. 2 < 3 → gardé ; 7 → non ; 1 < 3 → gardé ; 9 > 8 → gardé ; 4 → non.",
            "2. L'ordre d'origine est conservé (pas de tri).",
            "3. Affichage : `2 1 9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1, 6, 3, 10, 5])
r = t[(t < 4) | (t > 7)]

for v in r:
    print(v, end=" ")
`,
          reponse: "1 3 10",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 4 ou > 7.",
            "2. Valeurs gardées, dans leur ordre : `1 3 10`.",
            "3. Affichage : `1 3 10`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([12, 3, 8, 15, 9])
r = t[(t < 5) | (t > 10)]

for v in r:
    print(v, end=" ")
`,
          reponse: "12 3 15",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 5 ou > 10.",
            "2. Valeurs gardées, dans leur ordre : `12 3 15`.",
            "3. Affichage : `12 3 15`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([20, 45, 30, 10, 50])
r = t[(t < 25) | (t > 40)]

for v in r:
    print(v, end=" ")
`,
          reponse: "20 45 10 50",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 25 ou > 40.",
            "2. Valeurs gardées, dans leur ordre : `20 45 10 50`.",
            "3. Affichage : `20 45 10 50`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([0, 7, 2, 9, 4])
r = t[(t < 2) | (t > 6)]

for v in r:
    print(v, end=" ")
`,
          reponse: "0 7 9",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 2 ou > 6.",
            "2. Valeurs gardées, dans leur ordre : `0 7 9`.",
            "3. Affichage : `0 7 9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([8, 1, 6, 3, 11])
r = t[(t < 3) | (t > 8)]

for v in r:
    print(v, end=" ")
`,
          reponse: "1 11",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 3 ou > 8.",
            "2. Valeurs gardées, dans leur ordre : `1 11`.",
            "3. Affichage : `1 11`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([100, 55, 20, 80, 95])
r = t[(t < 50) | (t > 90)]

for v in r:
    print(v, end=" ")
`,
          reponse: "100 20 95",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 50 ou > 90.",
            "2. Valeurs gardées, dans leur ordre : `100 20 95`.",
            "3. Affichage : `100 20 95`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([4, 14, 9, 2, 18])
r = t[(t < 5) | (t > 15)]

for v in r:
    print(v, end=" ")
`,
          reponse: "4 2 18",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 5 ou > 15.",
            "2. Valeurs gardées, dans leur ordre : `4 2 18`.",
            "3. Affichage : `4 2 18`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([6, 5, 13, 1, 10])
r = t[(t < 6) | (t > 10)]

for v in r:
    print(v, end=" ")
`,
          reponse: "5 13 1",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 6 ou > 10.",
            "2. Valeurs gardées, dans leur ordre : `5 13 1`.",
            "3. Affichage : `5 13 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([30, 11, 42, 17, 25])
r = t[(t < 20) | (t > 35)]

for v in r:
    print(v, end=" ")
`,
          reponse: "11 42 17",
          explication: l(
            "1. `|` garde une valeur si **au moins une** condition est vraie : < 20 ou > 35.",
            "2. Valeurs gardées, dans leur ordre : `11 42 17`.",
            "3. Affichage : `11 42 17`.",
          ),
        },
      ],
    },
    {
      id: "np-where",
      notion: "Remplacer avec np.where",
      lien: "?onglet=numpy-conditions",
      justification: l(
        "Vérifie que vous savez lire `np.where(condition, si_vrai, si_faux)` : contrairement à un masque,",
        "le résultat garde **tous** les éléments, en remplaçant ceux pour lesquels la condition est fausse.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([4, -2, 6, -1, 0])
r = np.where(t > 0, t, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "4 0 6 0 0",
          explication: l(
            "1. Si l'élément est > 0, on le garde ; sinon, on met 0.",
            "2. 4 → 4 ; −2 → 0 ; 6 → 6 ; −1 → 0 ; 0 → 0 (0 n'est pas > 0).",
            "3. Affichage : `4 0 6 0 0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([3, -5, 8, -2, 1])
r = np.where(t > 0, t, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "3 0 8 0 1",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t > 0` est vrai.",
            "2. Sinon, on met `0`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `3 0 8 0 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([10, 4, 15, 7, 2])
r = np.where(t > 5, t, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "10 0 15 7 0",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t > 5` est vrai.",
            "2. Sinon, on met `0`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `10 0 15 7 0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-1, 6, -4, 0, 9])
r = np.where(t < 0, t, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "-1 0 -4 0 0",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t < 0` est vrai.",
            "2. Sinon, on met `0`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `-1 0 -4 0 0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([12, 3, 18, 6, 9])
r = np.where(t >= 9, t, 1)

for v in r:
    print(v, end=" ")
`,
          reponse: "12 1 18 1 9",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t >= 9` est vrai.",
            "2. Sinon, on met `1`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `12 1 18 1 9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([5, 11, 2, 14, 8])
r = np.where(t < 10, t, 10)

for v in r:
    print(v, end=" ")
`,
          reponse: "5 10 2 10 8",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t < 10` est vrai.",
            "2. Sinon, on met `10`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `5 10 2 10 8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([7, -8, 0, -3, 4])
r = np.where(t >= 0, t, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "7 0 0 0 4",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t >= 0` est vrai.",
            "2. Sinon, on met `0`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `7 0 0 0 4`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([20, 35, 15, 40, 25])
r = np.where(t > 20, t, 20)

for v in r:
    print(v, end=" ")
`,
          reponse: "20 35 20 40 25",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t > 20` est vrai.",
            "2. Sinon, on met `20`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `20 35 20 40 25`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1, 9, 3, 7, 5])
r = np.where(t <= 5, t, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "1 0 3 0 5",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t <= 5` est vrai.",
            "2. Sinon, on met `0`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `1 0 3 0 5`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-6, 2, -1, 5, 3])
r = np.where(t > 0, t, 1)

for v in r:
    print(v, end=" ")
`,
          reponse: "1 2 1 5 3",
          explication: l(
            "1. `np.where(condition, si_vrai, si_faux)` : on garde la valeur quand `t > 0` est vrai.",
            "2. Sinon, on met `1`. Le tableau garde le **même nombre** d'éléments.",
            "3. Affichage : `1 2 1 5 3`.",
          ),
        },
      ],
    },
    {
      id: "np-bornes-masque",
      notion: "Borner, puis filtrer avec un masque",
      lien: "?onglet=numpy-conditions",
      justification: l(
        "Vérifie que vous savez enchaîner deux transformations : chaque ligne utilise le tableau **modifié**",
        "par la ligne précédente.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([10, -5, 3, -8, 7])
t = np.maximum(t, 0)
r = t[t > 5]

for v in r:
    print(v, end=" ")
`,
          reponse: "10 7",
          explication: l(
            "1. `np.maximum(t, 0)` → `[10, 0, 3, 0, 7]`.",
            "2. `t[t > 5]` → on garde 10 et 7.",
            "3. Affichage : `10 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([8, -2, 4, -6, 9])
t = np.maximum(t, 0)
r = t[t > 4]

for v in r:
    print(v, end=" ")
`,
          reponse: "8 9",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 4` garde ensuite seulement les valeurs plus grandes que 4.",
            "3. Affichage : `8 9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-1, 12, 6, -3, 2])
t = np.maximum(t, 0)
r = t[t > 5]

for v in r:
    print(v, end=" ")
`,
          reponse: "12 6",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 5` garde ensuite seulement les valeurs plus grandes que 5.",
            "3. Affichage : `12 6`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([15, -10, 5, 20, -5])
t = np.maximum(t, 0)
r = t[t > 5]

for v in r:
    print(v, end=" ")
`,
          reponse: "15 20",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 5` garde ensuite seulement les valeurs plus grandes que 5.",
            "3. Affichage : `15 20`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([3, -4, 7, -9, 1])
t = np.maximum(t, 0)
r = t[t > 2]

for v in r:
    print(v, end=" ")
`,
          reponse: "3 7",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 2` garde ensuite seulement les valeurs plus grandes que 2.",
            "3. Affichage : `3 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-7, 11, -8, 13, 10])
t = np.maximum(t, 0)
r = t[t > 10]

for v in r:
    print(v, end=" ")
`,
          reponse: "11 13",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 10` garde ensuite seulement les valeurs plus grandes que 10.",
            "3. Affichage : `11 13`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([6, 9, -2, 4, -1])
t = np.maximum(t, 0)
r = t[t > 3]

for v in r:
    print(v, end=" ")
`,
          reponse: "6 9 4",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 3` garde ensuite seulement les valeurs plus grandes que 3.",
            "3. Affichage : `6 9 4`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([25, -15, 35, 5, -5])
t = np.maximum(t, 0)
r = t[t > 20]

for v in r:
    print(v, end=" ")
`,
          reponse: "25 35",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 20` garde ensuite seulement les valeurs plus grandes que 20.",
            "3. Affichage : `25 35`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, -3, 8, -5, 6])
t = np.maximum(t, 0)
r = t[t > 6]

for v in r:
    print(v, end=" ")
`,
          reponse: "8",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 6` garde ensuite seulement les valeurs plus grandes que 6.",
            "3. Affichage : `8`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-4, 14, 9, -6, 18])
t = np.maximum(t, 0)
r = t[t > 9]

for v in r:
    print(v, end=" ")
`,
          reponse: "14 18",
          explication: l(
            "1. `np.maximum(t, 0)` remplace les valeurs négatives par 0.",
            "2. Le masque `t > 9` garde ensuite seulement les valeurs plus grandes que 9.",
            "3. Affichage : `14 18`.",
          ),
        },
      ],
    },
    {
      id: "np-somme-masque",
      notion: "Additionner les valeurs filtrées",
      lien: "?onglet=numpy-conditions",
      justification: l(
        "Vérifie que vous savez appliquer une fonction (`np.sum`) **au résultat d'un masque** :",
        "on additionne seulement les valeurs qui respectent la condition.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([1, -2, 3, -4, 5, -6])

print(np.sum(t[t < 0]), end=" ")
`,
          reponse: "-12",
          explication: l(
            "1. `t[t < 0]` → les valeurs négatives : `[-2, -4, -6]`.",
            "2. `np.sum` → −2 + (−4) + (−6) = `-12`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, -3, 4, -5, 6, -1])

print(np.sum(t[t < 0]), end=" ")
`,
          reponse: "-9",
          explication: l(
            "1. Le masque `t < 0` garde : `-3 -5 -1`.",
            "2. `np.sum` additionne ces valeurs → `-9`.",
            "3. Affichage : `-9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, -3, 4, -5, 6, -1])

print(np.sum(t[t > 0]), end=" ")
`,
          reponse: "12",
          explication: l(
            "1. Le masque `t > 0` garde : `2 4 6`.",
            "2. `np.sum` additionne ces valeurs → `12`.",
            "3. Affichage : `12`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([5, -10, 15, -20, 25])

print(np.sum(t[t < 0]), end=" ")
`,
          reponse: "-30",
          explication: l(
            "1. Le masque `t < 0` garde : `-10 -20`.",
            "2. `np.sum` additionne ces valeurs → `-30`.",
            "3. Affichage : `-30`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([7, -1, 3, -2, 9])

print(np.sum(t[t > 0]), end=" ")
`,
          reponse: "19",
          explication: l(
            "1. Le masque `t > 0` garde : `7 3 9`.",
            "2. `np.sum` additionne ces valeurs → `19`.",
            "3. Affichage : `19`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-4, 8, -6, 2, -10])

print(np.sum(t[t < 0]), end=" ")
`,
          reponse: "-20",
          explication: l(
            "1. Le masque `t < 0` garde : `-4 -6 -10`.",
            "2. `np.sum` additionne ces valeurs → `-20`.",
            "3. Affichage : `-20`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([10, -5, 20, -15, 30])

print(np.sum(t[t > 0]), end=" ")
`,
          reponse: "60",
          explication: l(
            "1. Le masque `t > 0` garde : `10 20 30`.",
            "2. `np.sum` additionne ces valeurs → `60`.",
            "3. Affichage : `60`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-1, -1, 4, -3, 5])

print(np.sum(t[t < 0]), end=" ")
`,
          reponse: "-5",
          explication: l(
            "1. Le masque `t < 0` garde : `-1 -1 -3`.",
            "2. `np.sum` additionne ces valeurs → `-5`.",
            "3. Affichage : `-5`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([6, -6, 1, -9, 2])

print(np.sum(t[t > 0]), end=" ")
`,
          reponse: "9",
          explication: l(
            "1. Le masque `t > 0` garde : `6 1 2`.",
            "2. `np.sum` additionne ces valeurs → `9`.",
            "3. Affichage : `9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-8, 3, -2, 7, -5])

print(np.sum(t[t < 0]), end=" ")
`,
          reponse: "-15",
          explication: l(
            "1. Le masque `t < 0` garde : `-8 -2 -5`.",
            "2. `np.sum` additionne ces valeurs → `-15`.",
            "3. Affichage : `-15`.",
          ),
        },
      ],
    },
    {
      id: "np-where-moyenne",
      notion: "Comparer à la moyenne avec np.where",
      lien: "?onglet=numpy-conditions",
      justification: l(
        "Vérifie que vous savez utiliser une valeur calculée (la moyenne) dans une condition, et produire",
        "un tableau d'indicateurs (1 ou 0) avec `np.where`.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([2, 4, 6, 8, 10])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "0 0 0 1 1",
          explication: l(
            "1. `moyenne` → 30 / 5 = 6.0.",
            "2. Seuls 8 et 10 sont strictement plus grands que 6.0 (6 ne l'est pas).",
            "3. Affichage : `0 0 0 1 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1, 3, 5, 7, 9])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "0 0 0 1 1",
          explication: l(
            "1. La moyenne est 25 / 5 = `5`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `0 0 0 1 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([10, 20, 30, 40])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "0 0 1 1",
          explication: l(
            "1. La moyenne est 100 / 4 = `25`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `0 0 1 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([8, 2, 6, 4])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "1 0 1 0",
          explication: l(
            "1. La moyenne est 20 / 4 = `5`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `1 0 1 0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([5, 15, 10, 20, 0])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "0 1 0 1 0",
          explication: l(
            "1. La moyenne est 50 / 5 = `10`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `0 1 0 1 0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([9, 1, 1, 9])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "1 0 0 1",
          explication: l(
            "1. La moyenne est 20 / 4 = `5`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `1 0 0 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([3, 3, 12, 3, 4])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "0 0 1 0 0",
          explication: l(
            "1. La moyenne est 25 / 5 = `5`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `0 0 1 0 0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([50, 10, 20, 40])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "1 0 0 1",
          explication: l(
            "1. La moyenne est 120 / 4 = `30`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `1 0 0 1`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([7, 6, 5, 4, 3])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "1 1 0 0 0",
          explication: l(
            "1. La moyenne est 25 / 5 = `5`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `1 1 0 0 0`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, 8, 14])
moyenne = np.mean(t)
r = np.where(t > moyenne, 1, 0)

for v in r:
    print(v, end=" ")
`,
          reponse: "0 0 1",
          explication: l(
            "1. La moyenne est 24 / 3 = `8`.",
            "2. On met `1` pour les valeurs **strictement** plus grandes que la moyenne, sinon `0`.",
            "3. Affichage : `0 0 1`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Défis (3 tirés parmi 15)
    {
      id: "defi-numpy",
      defi: true,
      nombre: 3,
      notion: "Tableaux NumPy, masques, bornes et statistiques",
      justification: l(
        "Défi : il faut combiner plusieurs notions de la rencontre (calcul vectorisé, bornes, masques et",
        "fonctions NumPy). Notez le contenu du tableau après chaque ligne.",
      ),
      variantes: [
        {
          code: `
import numpy as np

t = np.array([4, -2, 9, -7])
p = t[t > 0]
print(p.size, np.sum(p))
`,
          reponse: "2 13",
          explication: l(
            "1. Le masque garde 4 et 9.",
            "2. Il y en a `2`, et leur somme est `13`.",
            "3. Affichage : `2 13`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(1, 10, 2)
r = t[t > 4]
print(t.size, r.size)
`,
          reponse: "5 3",
          explication: l(
            "1. `t` contient 1, 3, 5, 7, 9 : `5` éléments.",
            "2. Seuls 5, 7 et 9 dépassent 4 : `3`.",
            "3. Affichage : `5 3`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([1, 2, 3, 4])
b = a * 10
c = b[b > 15]
for v in c:
    print(v, end=" ")
`,
          reponse: "20 30 40",
          explication: l(
            "1. `b` vaut 10, 20, 30, 40.",
            "2. Le masque garde les valeurs au-dessus de 15.",
            "3. Affichage : `20 30 40`.",
          ),
        },
        {
          code: `
import numpy as np

notes = np.array([50, 70, 90])
bonus = np.clip(notes + 15, 0, 100)
for v in bonus:
    print(v, end=" ")
`,
          reponse: "65 85 100",
          explication: l(
            "1. On ajoute 15 à chaque note : 65, 85, 105.",
            "2. `np.clip` ramène 105 à `100`.",
            "3. Affichage : `65 85 100`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([2, 8, 5, 11])
m = np.max(t)
i = np.argmax(t)
r = np.where(t == m, 0, t)
print(m, i, np.sum(r))
`,
          reponse: "11 3 15",
          explication: l(
            "1. Le maximum est `11`, à l'indice `3`.",
            "2. `np.where` remplace 11 par 0 : la somme devient `15`.",
            "3. Affichage : `11 3 15`.",
          ),
        },
        {
          code: `
import numpy as np

a = np.array([3, 7, 1])
b = np.array([5, 2, 4])
m = np.maximum(a, b)
print(np.sum(m), np.max(m))
`,
          reponse: "16 7",
          explication: l(
            "1. `np.maximum` donne 5, 7, 4.",
            "2. Somme `16`, maximum `7`.",
            "3. Affichage : `16 7`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([-6, 4, -1, 3])
u = np.abs(t)
print(np.sum(u), np.any(u < 0))
`,
          reponse: "14 False",
          explication: l(
            "1. Les valeurs absolues sont 6, 4, 1, 3 : somme `14`.",
            "2. Aucune n'est négative : `False`.",
            "3. Affichage : `14 False`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([12, 18, 7, 25])
masque = (t > 10) & (t < 20)
print(np.sum(masque), np.sum(t[masque]))
`,
          reponse: "2 30",
          explication: l(
            "1. Le masque est vrai pour 12 et 18.",
            "2. Additionner un masque compte les `True` (`2`) ; les valeurs gardées totalisent `30`.",
            "3. Affichage : `2 30`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([4, 6, 8, 10])
moy = np.mean(t)
r = t[t > moy]
print(int(moy), r.size, np.sum(r))
`,
          reponse: "7 2 18",
          explication: l(
            "1. La moyenne est 28 / 4 = 7.",
            "2. 8 et 10 la dépassent : `2` valeurs, somme `18`.",
            "3. Affichage : `7 2 18`.",
          ),
        },
        {
          code: `
import numpy as np

x = np.arange(0, 5)
y = x * x
for v in y[y % 2 == 0]:
    print(v, end=" ")
`,
          reponse: "0 4 16",
          explication: l(
            "1. `y` vaut 0, 1, 4, 9, 16.",
            "2. Le masque garde les carrés pairs : `0 4 16`.",
            "3. Affichage : `0 4 16`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([9, -3, 5, -8])
r = np.where(t < 0, -t, t)
print(np.sum(r), np.all(r > 2))
`,
          reponse: "25 True",
          explication: l(
            "1. Les négatifs changent de signe : 9, 3, 5, 8.",
            "2. La somme est `25` et toutes les valeurs dépassent 2 : `True`.",
            "3. Affichage : `25 True`.",
          ),
        },
        {
          code: `
import numpy as np

prix = np.array([10, 40, 20, 30])
solde = np.where(prix >= 30, prix - 5, prix)
for v in solde:
    print(v, end=" ")
`,
          reponse: "10 35 20 25",
          explication: l(
            "1. Seuls les prix d'au moins 30 sont réduits de 5.",
            "2. 40 devient `35` et 30 devient `25`.",
            "3. Affichage : `10 35 20 25`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([1.5, 2.5, 3.5])
bas = np.floor(t)
haut = np.ceil(t)
print(int(np.sum(bas)), int(np.sum(haut)))
`,
          reponse: "6 9",
          explication: l(
            "1. Vers le bas : 1, 2, 3 → somme `6`.",
            "2. Vers le haut : 2, 3, 4 → somme `9`.",
            "3. Affichage : `6 9`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.array([5, 0, -4, 7, 2])
t = np.minimum(np.maximum(t, 1), 5)
print(np.sum(t), t[t == 5].size)
`,
          reponse: "14 2",
          explication: l(
            "1. Les valeurs sont bornées entre 1 et 5 : 5, 1, 1, 5, 2.",
            "2. La somme est `14` et la valeur 5 apparaît `2` fois.",
            "3. Affichage : `14 2`.",
          ),
        },
        {
          code: `
import numpy as np

t = np.arange(10, 40, 10)
u = t + np.array([1, 2, 3])
for v in u:
    print(v, end=" ")
print(np.argmax(u))
`,
          reponse: "11 22 33 2",
          explication: l(
            "1. `t` vaut 10, 20, 30 ; on additionne élément par élément.",
            "2. Le plus grand, 33, est à l'indice `2`.",
            "3. Affichage : `11 22 33 2`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

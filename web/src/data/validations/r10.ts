import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 10 (NumPy).
 *
 * Questions reprises du formulaire Google R10. Une seule variante par question pour l'instant.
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

t = np.array([-3.7, 1.2, -0.5])

print(np.abs(t)[0], end=" ")
print(np.floor(t)[0], end=" ")
print(np.ceil(t)[2], end=" ")
`,
          reponse: "3.7 -4.0 -0.0",
          explication: l(
            "1. `np.abs(t)[0]` → la valeur absolue de −3.7 → `3.7`.",
            "2. `np.floor(t)[0]` → vers le bas : −3.7 devient `-4.0` (et non −3).",
            "3. `np.ceil(t)[2]` → vers le haut : −0.5 devient `-0.0` (NumPy conserve le signe du zéro).",
            "4. Affichage : `3.7 -4.0 -0.0`.",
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
      ],
    },
  ],
};

export default questionnaire;

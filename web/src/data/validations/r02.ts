import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";

/**
 * Auto-validation des connaissances — Rencontre 2.
 *
 * Chaque question évalue une seule notion et possède plusieurs variantes.
 * Toutes les réponses attendues sont vérifiées en exécutant le code avec Python :
 *     node scripts/verifier-validations.js
 *
 * Conventions :
 * - `code` : écrit collé à la marge (le premier et le dernier saut de ligne sont ignorés).
 * - `reponse` : exactement ce qu'affiche la console, sur une ligne (espaces de fin ignorés).
 * - `explication` / `justification` : markdown (une ligne par élément de `l(...)`).
 */

/** Joint des lignes de markdown. */
const l = (...lignes: string[]) => lignes.join("\n");

const questionnaire: Questionnaire = {
  id: "r02",
  titre: "Rencontre 2 · Scripts, listes et f-strings",
  seuilReussite: 90,
  consignes: l(
    "- Répondez **sans** PyCharm ni le site du cours : c'est ainsi que se déroulera le questionnaire en classe.",
    "- Pour chaque numéro, écrivez **exactement** ce que le code affiche dans la console.",
    "- Toutes les réponses tiennent sur **une seule ligne**.",
    '- Les espaces comptent : `print(x, end=" ")` remplace le saut de ligne par **une espace**.',
    "- Les espaces à la toute fin de votre réponse sont ignorées.",
  ),
  questions: [
    // ─────────────────────────────────────────────────────────────── 1
    {
      id: "concatenation-len",
      notion: "Concaténation de chaînes et len()",
      lien: "?onglet=fonctions",
      justification: l(
        "Vérifie que vous distinguez une **chaîne** qui contient des chiffres (`\"5\"`) d'un **nombre** (`5`).",
        "",
        "- Avec des chaînes, `+` **colle** les textes (concaténation) : il ne fait pas d'addition.",
        "- `len()` compte le nombre de **caractères** d'une chaîne, pas sa valeur numérique.",
        "",
        "Piège classique : répondre par la somme des nombres.",
      ),
      variantes: [
        {
          code: `
a = "5"
b = "10"
print(a + b, end=" ")
print(len(a + b), end=" ")
`,
          reponse: "510 3",
          explication: l(
            '1. `a` et `b` sont des **chaînes** (entre guillemets) : `a + b` colle `"5"` et `"10"` → `"510"`.',
            '2. `"510"` contient 3 caractères (`5`, `1`, `0`) : `len(a + b)` vaut `3`.',
            "3. Les deux `print` sont séparés par une espace grâce à `end=\" \"` → `510 3`.",
          ),
        },
        {
          code: `
a = "20"
b = "25"
print(a + b, end=" ")
print(len(a + b), end=" ")
`,
          reponse: "2025 4",
          explication: l(
            '1. `a + b` concatène `"20"` et `"25"` → `"2025"` (et non `45`).',
            '2. `"2025"` contient 4 caractères : `len(a + b)` vaut `4`.',
            "3. Affichage : `2025 4`.",
          ),
        },
        {
          code: `
x = "3"
y = "3"
print(x + y, end=" ")
print(len(x + y), end=" ")
`,
          reponse: "33 2",
          explication: l(
            '1. `x + y` concatène `"3"` et `"3"` → `"33"` (et non `6`).',
            '2. `"33"` contient 2 caractères : `len(x + y)` vaut `2`.',
            "3. Affichage : `33 2`.",
          ),
        },
        {
          code: `
code = "9"
suite = "100"
print(code + suite, end=" ")
print(len(code + suite), end=" ")
`,
          reponse: "9100 4",
          explication: l(
            '1. `code + suite` concatène `"9"` et `"100"` → `"9100"` (et non `109`).',
            '2. `"9100"` contient 4 caractères : `len(...)` vaut `4`.',
            "3. Affichage : `9100 4`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 2
    {
      id: "conversion-int",
      notion: "Conversion avec int()",
      lien: "?onglet=fonctions",
      justification: l(
        "Vérifie que vous savez **convertir** une chaîne en entier avec `int()` avant de faire un calcul.",
        "",
        "Une fois convertis, les opérateurs (`+`, `-`, `*`) font de vrais calculs mathématiques : `int(\"5\") + int(\"10\")` vaut `15`, alors que `\"5\" + \"10\"` vaut `\"510\"`.",
      ),
      variantes: [
        {
          code: `
a = "5"
b = "10"
c = int(a) + int(b)
print(c, end=" ")
`,
          reponse: "15",
          explication: l(
            "1. `int(a)` convertit `\"5\"` en l'entier `5` ; `int(b)` convertit `\"10\"` en `10`.",
            "2. `c = 5 + 10` → `15` : c'est une vraie addition, car les deux valeurs sont des `int`.",
          ),
        },
        {
          code: `
a = "8"
b = "12"
c = int(b) + int(a)
print(c, end=" ")
`,
          reponse: "20",
          explication: l(
            "1. `int(b)` → `12` et `int(a)` → `8`.",
            "2. `c = 12 + 8` → `20` (et non `\"128\"`, puisque les chaînes ont été converties).",
          ),
        },
        {
          code: `
a = "6"
b = "7"
c = int(a) * int(b)
print(c, end=" ")
`,
          reponse: "42",
          explication: l(
            "1. `int(a)` → `6` et `int(b)` → `7`.",
            "2. `c = 6 * 7` → `42`.",
          ),
        },
        {
          code: `
a = "40"
b = "2"
c = int(a) - int(b)
print(c, end=" ")
`,
          reponse: "38",
          explication: l(
            "1. `int(a)` → `40` et `int(b)` → `2`.",
            "2. `c = 40 - 2` → `38`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 3
    {
      id: "pow-round",
      notion: "Fonctions pow() et round()",
      lien: "?onglet=fonctions",
      justification: l(
        "Vérifie que vous savez lire les **paramètres** d'une fonction et utiliser sa **valeur de retour**.",
        "",
        "- `pow(base, exposant)` calcule une puissance : l'ordre des paramètres est important.",
        "- `round(nombre, decimales)` arrondit au nombre de décimales demandé.",
      ),
      variantes: [
        {
          code: `
a = pow(2, 3)
b = round(3.14159, 2)
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "8 3.14",
          explication: l(
            "1. `pow(2, 3)` calcule 2³ = 2 × 2 × 2 → `8`.",
            "2. `round(3.14159, 2)` arrondit à 2 décimales → `3.14`.",
            "3. Affichage : `8 3.14`.",
          ),
        },
        {
          code: `
a = pow(3, 2)
b = round(2.71828, 3)
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "9 2.718",
          explication: l(
            "1. `pow(3, 2)` calcule 3² = 3 × 3 → `9` (attention à l'ordre : ce n'est pas 2³).",
            "2. `round(2.71828, 3)` arrondit à 3 décimales → `2.718` (le chiffre suivant, `2`, est plus petit que 5).",
            "3. Affichage : `9 2.718`.",
          ),
        },
        {
          code: `
a = pow(5, 2)
b = round(1.41421, 1)
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "25 1.4",
          explication: l(
            "1. `pow(5, 2)` calcule 5² → `25`.",
            "2. `round(1.41421, 1)` arrondit à 1 décimale → `1.4`.",
            "3. Affichage : `25 1.4`.",
          ),
        },
        {
          code: `
a = pow(2, 5)
b = round(9.87654, 2)
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "32 9.88",
          explication: l(
            "1. `pow(2, 5)` calcule 2⁵ = 2 × 2 × 2 × 2 × 2 → `32`.",
            "2. `round(9.87654, 2)` arrondit à 2 décimales : le 3ᵉ chiffre (`6`) est ≥ 5, on arrondit vers le haut → `9.88`.",
            "3. Affichage : `32 9.88`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 4
    {
      id: "fstring-expression",
      notion: "f-string avec une expression",
      lien: "?onglet=fstring",
      justification: l(
        "Vérifie que vous savez qu'une f-string **évalue** ce qui est entre accolades `{ }` (variable ou calcul) et le remplace par sa valeur.",
        "",
        "Tout ce qui est **hors** des accolades (texte, espaces, ponctuation) est affiché tel quel, au caractère près.",
      ),
      variantes: [
        {
          code: `
a = 21
b = 10
c = "Clair Obscur :"
print(f"{c} Expedition {a + b + 2}")
`,
          reponse: "Clair Obscur : Expedition 33",
          explication: l(
            "1. `{c}` est remplacé par la valeur de `c` : `Clair Obscur :`.",
            "2. ` Expedition ` (avec les espaces autour) est affiché tel quel.",
            "3. `{a + b + 2}` est **calculé** : 21 + 10 + 2 → `33`.",
            "4. Affichage : `Clair Obscur : Expedition 33`.",
          ),
        },
        {
          code: `
a = 4
b = 3
c = "Niveau"
print(f"{c} {a * b} atteint")
`,
          reponse: "Niveau 12 atteint",
          explication: l(
            "1. `{c}` → `Niveau`.",
            "2. `{a * b}` est calculé : 4 × 3 → `12`.",
            "3. Les espaces et le mot `atteint` sont affichés tels quels → `Niveau 12 atteint`.",
          ),
        },
        {
          code: `
a = 50
b = 1
c = "Zone"
print(f"{c}{a + b}!")
`,
          reponse: "Zone51!",
          explication: l(
            "1. `{c}` → `Zone`.",
            "2. `{a + b}` est calculé : 50 + 1 → `51`.",
            "3. Il n'y a **aucune espace** entre les accolades dans la f-string : tout est collé → `Zone51!`.",
          ),
        },
        {
          code: `
a = 2026
b = 2008
c = "Alex"
print(f"{c} a {a - b} ans")
`,
          reponse: "Alex a 18 ans",
          explication: l(
            "1. `{c}` → `Alex`.",
            "2. `{a - b}` est calculé : 2026 − 2008 → `18`.",
            "3. Affichage : `Alex a 18 ans`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 5
    {
      id: "trace-script",
      notion: "Trace d'un script (commentaires, expressions, réaffectation)",
      lien: "?onglet=trace",
      justification: l(
        "Vérifie trois réflexes essentiels pour faire une trace d'exécution :",
        "",
        "- un **commentaire** (`# ...`) n'est jamais exécuté ;",
        "- dans un script, une expression seule (ex. `6 / 2 * (1 + 2)`) est calculée mais **n'affiche rien** : seul `print()` affiche ;",
        "- modifier une variable **après** l'avoir utilisée ne change pas les valeurs déjà calculées (`resultat` garde sa valeur même si `x` change).",
      ),
      variantes: [
        {
          code: `
# a
print("b", end=" ")
6 / 2 * (1 + 2)
print("c", end=" ")
print( 2 * (4 + 1), end=" ")
x = 5
y = 4
resultat = x * y
print(resultat, end=" ")
x = 0
y = resultat
print(resultat, end=" ")
`,
          reponse: "b c 10 20 20",
          explication: l(
            "1. Ligne 1 : commentaire, ignoré.",
            "2. Ligne 2 : affiche `b`.",
            "3. Ligne 3 : le calcul est fait, mais rien n'est affiché (pas de `print`).",
            "4. Ligne 4 : affiche `c`. Ligne 5 : 2 × (4 + 1) → `10`.",
            "5. Ligne 8 : `resultat = 5 * 4` → `20`, affiché à la ligne 9.",
            "6. Lignes 10-11 : `x` et `y` changent, mais `resultat` n'est **pas recalculé** : il vaut toujours `20`.",
            "7. Affichage : `b c 10 20 20`.",
          ),
        },
        {
          code: `
# x
print("y", end=" ")
8 - 2 * 3
print("z", end=" ")
print(3 * (2 + 2), end=" ")
a = 3
b = 6
total = a + b
print(total, end=" ")
a = 10
b = total
print(total, end=" ")
`,
          reponse: "y z 12 9 9",
          explication: l(
            "1. Ligne 1 : commentaire, ignoré (le `x` n'est pas affiché).",
            "2. Ligne 2 : affiche `y`.",
            "3. Ligne 3 : calcul sans `print` → rien n'est affiché.",
            "4. Ligne 4 : affiche `z`. Ligne 5 : 3 × (2 + 2) → `12`.",
            "5. Ligne 8 : `total = 3 + 6` → `9`, affiché à la ligne 9.",
            "6. Lignes 10-11 : `a` et `b` changent, mais `total` n'est **pas recalculé** : il vaut toujours `9`.",
            "7. Affichage : `y z 12 9 9`.",
          ),
        },
        {
          code: `
print("debut", end=" ")
# print("cache", end=" ")
10 - 3 + 1
n = 7
m = 2
produit = n * m
n = 1
print(produit, end=" ")
m = produit
print(m, end=" ")
print("fin", end=" ")
`,
          reponse: "debut 14 14 fin",
          explication: l(
            "1. Ligne 1 : affiche `debut`.",
            "2. Ligne 2 : c'est un commentaire (il commence par `#`), donc `cache` n'est **pas** affiché.",
            "3. Ligne 3 : calcul sans `print` → rien n'est affiché.",
            "4. Ligne 6 : `produit = 7 * 2` → `14`.",
            "5. Ligne 7 : `n` devient `1`, mais `produit` n'est **pas recalculé** : il vaut toujours `14` (ligne 8).",
            "6. Ligne 9 : `m` reçoit la valeur de `produit` → `14` (ligne 10).",
            "7. Ligne 11 : affiche `fin`. Affichage : `debut 14 14 fin`.",
          ),
        },
        {
          code: `
# print("a", end=" ")
print("a", end=" ")
(4 + 6) / 2
print(4 + 6 / 2, end=" ")
p = 2
q = 9
diff = q - p
print(diff, end=" ")
p = diff
q = 0
print(diff, end=" ")
`,
          reponse: "a 7.0 7 7",
          explication: l(
            "1. Ligne 1 : commentaire, ignoré. Ligne 2 : affiche `a` (une seule fois).",
            "2. Ligne 3 : calcul sans `print` → rien n'est affiché.",
            "3. Ligne 4 : la division est faite **avant** l'addition : 4 + (6 / 2) = 4 + 3.0 → `7.0` (la division `/` donne toujours un `float`).",
            "4. Ligne 7 : `diff = 9 - 2` → `7`, affiché à la ligne 8.",
            "5. Lignes 9-10 : `p` et `q` changent, mais `diff` n'est **pas recalculé** : il vaut toujours `7`.",
            "6. Affichage : `a 7.0 7 7`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 6
    {
      id: "module-math",
      notion: "Importer et utiliser le module math",
      lien: "?onglet=modules",
      justification: l(
        "Vérifie que vous savez utiliser une fonction d'un **module** après l'avoir importé (`import math`, puis `math.sqrt(...)`).",
        "",
        "Piège classique : `math.sqrt()` retourne **toujours un `float`**, même quand la racine est un nombre entier. On obtient donc `3.0` et non `3`.",
      ),
      variantes: [
        {
          code: `
import math

print(math.sqrt(9))
`,
          reponse: "3.0",
          explication: l(
            "1. `import math` donne accès aux fonctions du module `math`.",
            "2. `math.sqrt(9)` calcule la racine carrée de 9.",
            "3. `sqrt` retourne un `float` → `3.0` (et non `3`).",
          ),
        },
        {
          code: `
import math

print(math.sqrt(16))
`,
          reponse: "4.0",
          explication: l(
            "1. `math.sqrt(16)` calcule la racine carrée de 16.",
            "2. `sqrt` retourne un `float` → `4.0` (et non `4`).",
          ),
        },
        {
          code: `
import math

print(math.sqrt(25) + 1)
`,
          reponse: "6.0",
          explication: l(
            "1. `math.sqrt(25)` → `5.0` (un `float`).",
            "2. `5.0 + 1` → `6.0` : un calcul entre un `float` et un `int` donne un `float`.",
          ),
        },
        {
          code: `
import math

print(math.sqrt(4) * 3)
`,
          reponse: "6.0",
          explication: l(
            "1. `math.sqrt(4)` → `2.0` (un `float`).",
            "2. `2.0 * 3` → `6.0` : le résultat reste un `float`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 7
    {
      id: "operateurs-arithmetiques",
      notion: "Opérateurs /, % et **",
      lien: "/aidememoire/operateurs",
      justification: l(
        "Vérifie que vous connaissez trois opérateurs souvent confondus :",
        "",
        "- `/` : division réelle, donne **toujours** un `float` (`8 / 2` → `4.0`) ;",
        "- `%` : **reste** de la division entière (modulo) ;",
        "- `**` : puissance.",
      ),
      variantes: [
        {
          code: `
print(10 / 4, end=" ")
print(10 % 4, end=" ")
print(10 ** 2, end=" ")
`,
          reponse: "2.5 2 100",
          explication: l(
            "1. `10 / 4` → `2.5`.",
            "2. `10 % 4` : 10 = 2 × 4 + **2** → le reste est `2`.",
            "3. `10 ** 2` : 10² → `100`.",
          ),
        },
        {
          code: `
print(7 / 2, end=" ")
print(7 % 2, end=" ")
print(7 ** 2, end=" ")
`,
          reponse: "3.5 1 49",
          explication: l(
            "1. `7 / 2` → `3.5`.",
            "2. `7 % 2` : 7 = 3 × 2 + **1** → le reste est `1`.",
            "3. `7 ** 2` : 7² → `49`.",
          ),
        },
        {
          code: `
print(9 / 4, end=" ")
print(9 % 4, end=" ")
print(9 ** 2, end=" ")
`,
          reponse: "2.25 1 81",
          explication: l(
            "1. `9 / 4` → `2.25`.",
            "2. `9 % 4` : 9 = 2 × 4 + **1** → le reste est `1`.",
            "3. `9 ** 2` : 9² → `81`.",
          ),
        },
        {
          code: `
print(8 / 2, end=" ")
print(8 % 3, end=" ")
print(8 ** 2, end=" ")
`,
          reponse: "4.0 2 64",
          explication: l(
            "1. `8 / 2` → `4.0` : même si la division « tombe juste », `/` donne un `float`.",
            "2. `8 % 3` : 8 = 2 × 3 + **2** → le reste est `2`.",
            "3. `8 ** 2` : 8² → `64`.",
          ),
        },
        {
          code: `
print(12 / 5, end=" ")
print(12 % 5, end=" ")
print(2 ** 4, end=" ")
`,
          reponse: "2.4 2 16",
          explication: l(
            "1. `12 / 5` → `2.4`.",
            "2. `12 % 5` : 12 = 2 × 5 + **2** → le reste est `2`.",
            "3. `2 ** 4` : 2⁴ → `16`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 8
    {
      id: "reaffectation-fstring",
      notion: "Réaffectation d'une variable et type du résultat",
      lien: "?onglet=trace",
      justification: l(
        "Vérifie que vous suivez correctement une variable **réaffectée plusieurs fois** (`r = r + c` utilise l'ancienne valeur de `r`).",
        "",
        "Vérifie aussi que vous savez qu'après une division `/`, la valeur est un `float` : la f-string affiche donc `2.0` et non `2`.",
      ),
      variantes: [
        {
          code: `
a = 1
b = 2
c = 3
r = a + b
r = r + c
r = r / 3
print(f"resultat : {r}")
`,
          reponse: "resultat : 2.0",
          explication: l(
            "1. `r = 1 + 2` → `3`.",
            "2. `r = r + c` utilise l'ancienne valeur de `r` : 3 + 3 → `6`.",
            "3. `r = r / 3` : 6 / 3 → `2.0` (la division `/` donne un `float`).",
            "4. Affichage : `resultat : 2.0`.",
          ),
        },
        {
          code: `
a = 4
b = 6
c = 2
r = a + b
r = r - c
r = r / 2
print(f"resultat : {r}")
`,
          reponse: "resultat : 4.0",
          explication: l(
            "1. `r = 4 + 6` → `10`.",
            "2. `r = r - c` : 10 − 2 → `8`.",
            "3. `r = r / 2` : 8 / 2 → `4.0` (`float`).",
            "4. Affichage : `resultat : 4.0`.",
          ),
        },
        {
          code: `
x = 5
y = 3
r = x * y
r = r + 1
r = r / 4
print(f"total : {r}")
`,
          reponse: "total : 4.0",
          explication: l(
            "1. `r = 5 * 3` → `15`.",
            "2. `r = r + 1` : 15 + 1 → `16`.",
            "3. `r = r / 4` : 16 / 4 → `4.0` (`float`).",
            "4. Affichage : `total : 4.0`.",
          ),
        },
        {
          code: `
a = 10
b = 5
c = 1
r = a - b
r = r * c
r = r / 2
print(f"resultat : {r}")
`,
          reponse: "resultat : 2.5",
          explication: l(
            "1. `r = 10 - 5` → `5`.",
            "2. `r = r * c` : 5 × 1 → `5`.",
            "3. `r = r / 2` : 5 / 2 → `2.5`.",
            "4. Affichage : `resultat : 2.5`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 9
    {
      id: "indices-liste",
      notion: "Indices positifs et négatifs d'une liste",
      lien: "?onglet=liste",
      // Notion centrale : posée 3 fois par tentative (variantes différentes, réparties).
      nombre: 3,
      justification: l(
        "Vérifie que vous savez accéder à un élément d'une liste par son **indice** :",
        "",
        "- le premier élément est à l'indice `0` (et non `1`) ;",
        "- les indices négatifs partent de la fin : `[-1]` est le dernier élément, `[-2]` l'avant-dernier, etc.",
      ),
      variantes: [
        {
          code: `
ma_liste = ["a", "b", "c", "d", "e"]

print(ma_liste[1], end=" ")
print(ma_liste[4], end=" ")
print(ma_liste[-1], end=" ")
`,
          reponse: "b e e",
          explication: l(
            "Indices : `a`→0, `b`→1, `c`→2, `d`→3, `e`→4.",
            "",
            "1. `ma_liste[1]` → `b` (le **deuxième** élément).",
            "2. `ma_liste[4]` → `e`.",
            "3. `ma_liste[-1]` → le dernier élément, `e`.",
            "4. `print` n'affiche pas les guillemets d'une chaîne → `b e e`.",
          ),
        },
        {
          code: `
ma_liste = ["x", "y", "z", "w"]

print(ma_liste[0], end=" ")
print(ma_liste[2], end=" ")
print(ma_liste[-2], end=" ")
`,
          reponse: "x z z",
          explication: l(
            "Indices : `x`→0, `y`→1, `z`→2, `w`→3 (ou `w`→−1, `z`→−2, `y`→−3, `x`→−4).",
            "",
            "1. `ma_liste[0]` → `x`.",
            "2. `ma_liste[2]` → `z`.",
            "3. `ma_liste[-2]` → l'avant-dernier élément, `z`.",
          ),
        },
        {
          code: `
jours = ["lun", "mar", "mer", "jeu", "ven"]

print(jours[3], end=" ")
print(jours[-1], end=" ")
print(jours[-5], end=" ")
`,
          reponse: "jeu ven lun",
          explication: l(
            "Indices : `lun`→0, `mar`→1, `mer`→2, `jeu`→3, `ven`→4.",
            "",
            "1. `jours[3]` → `jeu`.",
            "2. `jours[-1]` → le dernier, `ven`.",
            "3. `jours[-5]` : la liste a 5 éléments, donc `-5` désigne le premier → `lun`.",
          ),
        },
        {
          code: `
nombres = [10, 20, 30, 40, 50, 60]

print(nombres[2], end=" ")
print(nombres[5], end=" ")
print(nombres[-3], end=" ")
`,
          reponse: "30 60 40",
          explication: l(
            "Indices : `10`→0, `20`→1, `30`→2, `40`→3, `50`→4, `60`→5.",
            "",
            "1. `nombres[2]` → `30` (le **troisième** élément).",
            "2. `nombres[5]` → `60`.",
            "3. `nombres[-3]` : en comptant depuis la fin (60→−1, 50→−2, 40→−3) → `40`.",
          ),
        },
        {
          code: `
temperatures = [12.5, -3.0, 8.1, 20.4]
lundi = temperatures[0]
dernier = temperatures[-1]
print(lundi, end=" ")
print(dernier, end=" ")
print(temperatures[2], end=" ")
`,
          reponse: "12.5 20.4 8.1",
          explication: l(
            "Indices : `12.5`→0, `-3.0`→1, `8.1`→2, `20.4`→3.",
            "",
            "1. `temperatures[0]` → le premier élément, `12.5` (gardé dans `lundi`).",
            "2. `temperatures[-1]` → le dernier élément, `20.4` (gardé dans `dernier`).",
            "3. `temperatures[2]` → le **troisième** élément, `8.1`.",
            "4. Affichage : `12.5 20.4 8.1`.",
          ),
        },
        {
          code: `
planetes = ["Mercure", "Vénus", "Terre", "Mars"]

print(planetes[-4], end=" ")
print(planetes[1], end=" ")
print(planetes[-2], end=" ")
`,
          reponse: "Mercure Vénus Terre",
          explication: l(
            "Indices positifs : `Mercure`→0, `Vénus`→1, `Terre`→2, `Mars`→3.",
            "Indices négatifs : `Mars`→−1, `Terre`→−2, `Vénus`→−3, `Mercure`→−4.",
            "",
            "1. `planetes[-4]` : la liste a 4 éléments, donc `-4` désigne le premier → `Mercure`.",
            "2. `planetes[1]` → `Vénus` (le **deuxième** élément).",
            "3. `planetes[-2]` → l'avant-dernier, `Terre`.",
          ),
        },
        {
          code: `
codes = [404, 200, 301, 500, 302, 418, 201]

print(codes[6], end=" ")
print(codes[3], end=" ")
print(codes[-7], end=" ")
`,
          reponse: "201 500 404",
          explication: l(
            "La liste contient 7 éléments : indices de `0` à `6` (ou de `-7` à `-1`).",
            "",
            "1. `codes[6]` → le dernier élément (indice 6 = 7 − 1), `201`.",
            "2. `codes[3]` → le **quatrième** élément, `500`.",
            "3. `codes[-7]` → le premier élément, `404`.",
          ),
        },
        {
          code: `
lettres = ["p", "y", "t", "h", "o", "n"]
a = lettres[-6]
b = lettres[5]
c = lettres[-3]
print(a, end=" ")
print(b, end=" ")
print(c, end=" ")
`,
          reponse: "p n h",
          explication: l(
            "Indices positifs : `p`→0, `y`→1, `t`→2, `h`→3, `o`→4, `n`→5.",
            "Indices négatifs : `n`→−1, `o`→−2, `h`→−3, `t`→−4, `y`→−5, `p`→−6.",
            "",
            "1. `a = lettres[-6]` → `p`.",
            "2. `b = lettres[5]` → `n` (le dernier, car la liste a 6 éléments).",
            "3. `c = lettres[-3]` → `h`.",
            "4. Affichage : `p n h`.",
          ),
        },
        {
          code: `
valeurs = [7, 14, 21]

print(valeurs[2], end=" ")
print(valeurs[-3], end=" ")
print(valeurs[-1], end=" ")
`,
          reponse: "21 7 21",
          explication: l(
            "Indices : `7`→0 (ou −3), `14`→1 (ou −2), `21`→2 (ou −1).",
            "",
            "1. `valeurs[2]` → `21` : c'est le **dernier** élément d'une liste de 3.",
            "2. `valeurs[-3]` → le premier, `7`.",
            "3. `valeurs[-1]` → encore le dernier, `21` : `[2]` et `[-1]` désignent ici le même élément.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 10
    {
      id: "indice-variable",
      notion: "Utiliser une variable comme indice",
      lien: "?onglet=liste",
      justification: l(
        "Vérifie que vous savez utiliser une **variable** comme indice (`liste[i]`) et que l'élément obtenu change quand la valeur de `i` change.",
        "",
        "C'est exactement ce qui se passera dans les boucles, aux prochaines rencontres.",
      ),
      variantes: [
        {
          code: `
liste_1 = [1, 2, 3]
liste_2 = [4, 5, 6]

i = 1
a = liste_1[i]
b = liste_2[i]
print(a + b, end=" ")

i = i + 1
print(liste_1[i] + liste_2[i], end=" ")
`,
          reponse: "7 9",
          explication: l(
            "1. `i = 1` : `liste_1[1]` → `2` et `liste_2[1]` → `5`. On affiche 2 + 5 → `7`.",
            "2. `i = i + 1` → `i` vaut `2`.",
            "3. `liste_1[2]` → `3` et `liste_2[2]` → `6`. On affiche 3 + 6 → `9`.",
            "4. Affichage : `7 9`.",
          ),
        },
        {
          code: `
liste_1 = [10, 20, 30]
liste_2 = [1, 2, 3]

i = 0
a = liste_1[i]
b = liste_2[i]
print(a + b, end=" ")

i = i + 2
print(liste_1[i] + liste_2[i], end=" ")
`,
          reponse: "11 33",
          explication: l(
            "1. `i = 0` : `liste_1[0]` → `10` et `liste_2[0]` → `1`. On affiche `11`.",
            "2. `i = i + 2` → `i` vaut `2`.",
            "3. `liste_1[2]` → `30` et `liste_2[2]` → `3`. On affiche `33`.",
          ),
        },
        {
          code: `
liste_1 = [5, 6, 7]
liste_2 = [1, 1, 2]

i = 2
a = liste_1[i]
b = liste_2[i]
print(a + b, end=" ")

i = i - 2
print(liste_1[i] + liste_2[i], end=" ")
`,
          reponse: "9 6",
          explication: l(
            "1. `i = 2` : `liste_1[2]` → `7` et `liste_2[2]` → `2`. On affiche `9`.",
            "2. `i = i - 2` → `i` vaut `0`.",
            "3. `liste_1[0]` → `5` et `liste_2[0]` → `1`. On affiche `6`.",
          ),
        },
        {
          code: `
liste_1 = [2, 4, 6, 8]
liste_2 = [1, 3, 5, 7]

i = 3
a = liste_1[i]
b = liste_2[i]
print(a + b, end=" ")

i = i - 1
print(liste_1[i] + liste_2[i], end=" ")
`,
          reponse: "15 11",
          explication: l(
            "1. `i = 3` : `liste_1[3]` → `8` et `liste_2[3]` → `7`. On affiche `15`.",
            "2. `i = i - 1` → `i` vaut `2`.",
            "3. `liste_1[2]` → `6` et `liste_2[2]` → `5`. On affiche `11`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 11
    {
      id: "append-remove-len",
      notion: "append(), remove() et len()",
      lien: "?onglet=liste",
      justification: l(
        "Vérifie que vous savez comment une liste **évolue** :",
        "",
        "- `append(x)` ajoute `x` à la fin (la liste grandit de 1) ;",
        "- `remove(x)` retire la **première** occurrence de la valeur `x` (la liste rapetisse de 1) ;",
        "- `len()` donne le nombre d'éléments.",
      ),
      variantes: [
        {
          code: `
personnage = "Renoir"
ma_liste = []
ma_liste.append("Gustave")
ma_liste.append(personnage)
ma_liste.append(33)
ma_liste.remove(personnage)

n = len(ma_liste)
print(n, end=" ")
`,
          reponse: "2",
          explication: l(
            "1. `ma_liste` commence vide : `[]`.",
            "2. Après les trois `append` : `[\"Gustave\", \"Renoir\", 33]`.",
            "3. `remove(personnage)` retire `\"Renoir\"` : `[\"Gustave\", 33]`.",
            "4. `len(ma_liste)` → `2`.",
          ),
        },
        {
          code: `
element = "Verso"
ma_liste = []
ma_liste.append("Sciel")
ma_liste.append(12)
ma_liste.append(element)
ma_liste.append("Lune")
ma_liste.remove("Sciel")

n = len(ma_liste)
print(n, end=" ")
`,
          reponse: "3",
          explication: l(
            "1. Après les quatre `append` : `[\"Sciel\", 12, \"Verso\", \"Lune\"]`.",
            "2. `remove(\"Sciel\")` le retire : `[12, \"Verso\", \"Lune\"]`.",
            "3. `len(ma_liste)` → `3`.",
          ),
        },
        {
          code: `
ma_liste = ["a"]
ma_liste.append("b")
ma_liste.remove("a")
ma_liste.append("c")
ma_liste.append("d")

n = len(ma_liste)
print(n, end=" ")
`,
          reponse: "3",
          explication: l(
            "1. Départ : `[\"a\"]` (la liste n'est **pas** vide).",
            "2. `append(\"b\")` → `[\"a\", \"b\"]`.",
            "3. `remove(\"a\")` → `[\"b\"]`.",
            "4. Deux `append` → `[\"b\", \"c\", \"d\"]`.",
            "5. `len(ma_liste)` → `3`.",
          ),
        },
        {
          code: `
nombres = []
nombres.append(5)
nombres.append(5)
nombres.append(7)
nombres.remove(5)

n = len(nombres)
print(n, end=" ")
`,
          reponse: "2",
          explication: l(
            "1. Après les trois `append` : `[5, 5, 7]`.",
            "2. `remove(5)` retire seulement la **première** occurrence de `5` : `[5, 7]`.",
            "3. `len(nombres)` → `2`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 12
    {
      id: "concatenation-sorted",
      notion: "Concaténer des listes et sorted()",
      lien: "?onglet=liste",
      justification: l(
        "Vérifie deux opérations sur les listes :",
        "",
        "- `liste_1 + liste_2` crée une **nouvelle** liste avec les éléments de `liste_1` suivis de ceux de `liste_2`, **dans cet ordre** (aucun tri, aucune addition) ;",
        "- `sorted(liste)` retourne une nouvelle liste **triée** en ordre croissant (ou alphabétique pour du texte).",
      ),
      variantes: [
        {
          code: `
liste_1 = [5, 4]
liste_2 = [1, 2]

liste_3 = liste_1 + liste_2
print(liste_3[0], end=" ")

liste_3 = sorted(liste_3)
print(liste_3[0], end=" ")
`,
          reponse: "5 1",
          explication: l(
            "1. `liste_1 + liste_2` → `[5, 4, 1, 2]` : les éléments sont mis bout à bout. `liste_3[0]` → `5`.",
            "2. `sorted(liste_3)` → `[1, 2, 4, 5]`. `liste_3[0]` → `1`.",
            "3. Affichage : `5 1`.",
          ),
        },
        {
          code: `
liste_1 = [8, 3]
liste_2 = [9, 0]

liste_3 = liste_1 + liste_2
print(liste_3[0], end=" ")

liste_3 = sorted(liste_3)
print(liste_3[0], end=" ")
`,
          reponse: "8 0",
          explication: l(
            "1. `liste_1 + liste_2` → `[8, 3, 9, 0]`. `liste_3[0]` → `8`.",
            "2. `sorted(liste_3)` → `[0, 3, 8, 9]`. `liste_3[0]` → `0`.",
            "3. Affichage : `8 0`.",
          ),
        },
        {
          code: `
liste_1 = [7, 2]
liste_2 = [3, 6]

liste_3 = liste_2 + liste_1
print(liste_3[0], end=" ")

liste_3 = sorted(liste_3)
print(liste_3[-1], end=" ")
`,
          reponse: "3 7",
          explication: l(
            "1. Attention à l'ordre : `liste_2 + liste_1` → `[3, 6, 7, 2]`. `liste_3[0]` → `3`.",
            "2. `sorted(liste_3)` → `[2, 3, 6, 7]`. `liste_3[-1]` (le dernier) → `7`.",
            "3. Affichage : `3 7`.",
          ),
        },
        {
          code: `
liste_1 = ["kiwi", "poire"]
liste_2 = ["ananas"]

liste_3 = liste_1 + liste_2
print(liste_3[0], end=" ")

liste_3 = sorted(liste_3)
print(liste_3[0], end=" ")
`,
          reponse: "kiwi ananas",
          explication: l(
            "1. `liste_1 + liste_2` → `[\"kiwi\", \"poire\", \"ananas\"]`. `liste_3[0]` → `kiwi`.",
            "2. `sorted` trie le texte en ordre alphabétique → `[\"ananas\", \"kiwi\", \"poire\"]`. `liste_3[0]` → `ananas`.",
            "3. Affichage (sans guillemets) : `kiwi ananas`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 13
    {
      id: "moyenne-sum-len",
      notion: "Moyenne avec sum() et len()",
      lien: "?onglet=liste",
      justification: l(
        "Vérifie que vous savez calculer une **moyenne** : `sum(liste)` additionne tous les éléments et `len(liste)` donne leur nombre.",
        "",
        "Comme on divise avec `/`, le résultat est toujours un `float` (ex. `4.0`).",
      ),
      variantes: [
        {
          code: `
liste_1 = [1, 3, 2, 4]

s = sum(liste_1)
n = len(liste_1)

print(s / n, end=" ")
`,
          reponse: "2.5",
          explication: l(
            "1. `sum(liste_1)` : 1 + 3 + 2 + 4 → `10`.",
            "2. `len(liste_1)` → `4` éléments.",
            "3. `10 / 4` → `2.5`.",
          ),
        },
        {
          code: `
liste_1 = [2, 4, 6]

s = sum(liste_1)
n = len(liste_1)

print(s / n, end=" ")
`,
          reponse: "4.0",
          explication: l(
            "1. `sum(liste_1)` : 2 + 4 + 6 → `12`.",
            "2. `len(liste_1)` → `3`.",
            "3. `12 / 3` → `4.0` (la division `/` donne un `float`).",
          ),
        },
        {
          code: `
liste_1 = [10, 20, 30, 40, 50]

s = sum(liste_1)
n = len(liste_1)

print(s / n, end=" ")
`,
          reponse: "30.0",
          explication: l(
            "1. `sum(liste_1)` : 10 + 20 + 30 + 40 + 50 → `150`.",
            "2. `len(liste_1)` → `5`.",
            "3. `150 / 5` → `30.0` (`float`).",
          ),
        },
        {
          code: `
liste_1 = [7, 8]

s = sum(liste_1)
n = len(liste_1)

print(s / n, end=" ")
`,
          reponse: "7.5",
          explication: l(
            "1. `sum(liste_1)` : 7 + 8 → `15`.",
            "2. `len(liste_1)` → `2`.",
            "3. `15 / 2` → `7.5`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 14
    {
      id: "listes-imbriquees",
      notion: "Listes imbriquées (liste de listes)",
      lien: "?onglet=liste",
      justification: l(
        "Vérifie que vous savez naviguer dans une **liste de listes** :",
        "",
        "- `len(grande_liste)` compte les **sous-listes** (les lignes) ;",
        "- `len(grande_liste[0])` compte les éléments d'**une** sous-liste ;",
        "- `grande_liste[i][j]` : le premier indice choisit la sous-liste, le deuxième choisit l'élément dans celle-ci.",
      ),
      variantes: [
        {
          code: `
personnages_kh = [
    ["Sora", 2002, "PS2"],
    ["Roxas", 2005, "PS2"],
    ["Aqua", 2010, "PSP"],
    ["Xion", 2009, "Nintendo DS"],
]

print(len(personnages_kh), end=" ")
print(len(personnages_kh[0]), end=" ")
print(personnages_kh[2][1], end=" ")
print(personnages_kh[0][2], end=" ")
`,
          reponse: "4 3 2010 PS2",
          explication: l(
            "1. `len(personnages_kh)` : 4 sous-listes → `4`.",
            "2. `len(personnages_kh[0])` : `[\"Sora\", 2002, \"PS2\"]` contient 3 éléments → `3`.",
            "3. `personnages_kh[2]` → `[\"Aqua\", 2010, \"PSP\"]`, puis `[1]` → `2010`.",
            "4. `personnages_kh[0]` → `[\"Sora\", 2002, \"PS2\"]`, puis `[2]` → `PS2`.",
            "5. Affichage : `4 3 2010 PS2`.",
          ),
        },
        {
          code: `
planetes = [
    ["Mercure", 0, "rocheuse"],
    ["Terre", 1, "rocheuse"],
    ["Jupiter", 95, "gazeuse"],
]

print(len(planetes), end=" ")
print(len(planetes[1]), end=" ")
print(planetes[2][1], end=" ")
print(planetes[0][0], end=" ")
`,
          reponse: "3 3 95 Mercure",
          explication: l(
            "1. `len(planetes)` : 3 sous-listes → `3`.",
            "2. `len(planetes[1])` : `[\"Terre\", 1, \"rocheuse\"]` contient 3 éléments → `3`.",
            "3. `planetes[2]` → `[\"Jupiter\", 95, \"gazeuse\"]`, puis `[1]` → `95`.",
            "4. `planetes[0]` → `[\"Mercure\", 0, \"rocheuse\"]`, puis `[0]` → `Mercure`.",
            "5. Affichage : `3 3 95 Mercure`.",
          ),
        },
        {
          code: `
eleves = [
    ["Ana", 85],
    ["Bo", 72],
    ["Cy", 90],
    ["Dee", 64],
    ["Eli", 77],
]

print(len(eleves), end=" ")
print(len(eleves[3]), end=" ")
print(eleves[1][1], end=" ")
print(eleves[-1][0], end=" ")
`,
          reponse: "5 2 72 Eli",
          explication: l(
            "1. `len(eleves)` : 5 sous-listes → `5`.",
            "2. `len(eleves[3])` : `[\"Dee\", 64]` contient 2 éléments → `2`.",
            "3. `eleves[1]` → `[\"Bo\", 72]`, puis `[1]` → `72`.",
            "4. `eleves[-1]` (la dernière sous-liste) → `[\"Eli\", 77]`, puis `[0]` → `Eli`.",
            "5. Affichage : `5 2 72 Eli`.",
          ),
        },
        {
          code: `
elements = [
    ["H", 1, 1.008, "gaz"],
    ["C", 6, 12.011, "solide"],
]

print(len(elements), end=" ")
print(len(elements[0]), end=" ")
print(elements[1][2], end=" ")
print(elements[0][3], end=" ")
`,
          reponse: "2 4 12.011 gaz",
          explication: l(
            "1. `len(elements)` : 2 sous-listes → `2`.",
            "2. `len(elements[0])` : `[\"H\", 1, 1.008, \"gaz\"]` contient 4 éléments → `4`.",
            "3. `elements[1]` → `[\"C\", 6, 12.011, \"solide\"]`, puis `[2]` → `12.011`.",
            "4. `elements[0]` → la sous-liste de `H`, puis `[3]` → `gaz`.",
            "5. Affichage : `2 4 12.011 gaz`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── 15
    {
      id: "methodes-chaine",
      notion: "Méthodes de chaîne enchaînées (strip, upper, lower)",
      lien: "?onglet=liste",
      justification: l(
        "Vérifie que vous savez enchaîner des **méthodes de chaîne** :",
        "",
        "- `strip()` retire les espaces **au début et à la fin** seulement (pas celles du milieu) ;",
        "- `upper()` met en MAJUSCULES, `lower()` en minuscules ;",
        "- dans `texte.strip().upper()`, les méthodes s'appliquent de gauche à droite et la variable doit être **réaffectée** pour conserver le résultat.",
      ),
      variantes: [
        {
          code: `
texte = "   Python AMI! "
texte = texte.strip().upper()
print(texte, end=" ")
`,
          reponse: "PYTHON AMI!",
          explication: l(
            '1. `strip()` retire les espaces du début et de la fin → `"Python AMI!"` (l\'espace du milieu reste).',
            '2. `upper()` met tout en majuscules → `"PYTHON AMI!"`.',
            "3. Affichage : `PYTHON AMI!`.",
          ),
        },
        {
          code: `
texte = "  bonjour monde  "
texte = texte.strip().upper()
print(texte, end=" ")
`,
          reponse: "BONJOUR MONDE",
          explication: l(
            '1. `strip()` → `"bonjour monde"` (l\'espace entre les deux mots reste).',
            '2. `upper()` → `"BONJOUR MONDE"`.',
            "3. Affichage : `BONJOUR MONDE`.",
          ),
        },
        {
          code: `
texte = "  ALLO Toi "
texte = texte.strip().lower()
print(texte, end=" ")
`,
          reponse: "allo toi",
          explication: l(
            '1. `strip()` → `"ALLO Toi"`.',
            '2. `lower()` met tout en minuscules → `"allo toi"`.',
            "3. Affichage : `allo toi`.",
          ),
        },
        {
          code: `
texte = "    Sciences Nat   "
texte = texte.upper().strip()
print(texte, end=" ")
`,
          reponse: "SCIENCES NAT",
          explication: l(
            '1. `upper()` → `"    SCIENCES NAT   "` (les espaces ne sont pas touchées).',
            '2. `strip()` retire les espaces du début et de la fin → `"SCIENCES NAT"`.',
            "3. Affichage : `SCIENCES NAT`.",
          ),
        },
      ],
    },

    // ═══════════════════════════════════════════════════════ Défis (plusieurs notions)
    // ─────────────────────────────────────────────────────────────── Défi 1
    {
      id: "defi-liste-int-fstring",
      defi: true,
      notion: "Liste + int() + f-string",
      justification: l(
        "Vérifie que vous savez **enchaîner** plusieurs notions dans un même petit programme :",
        "",
        "- accéder aux éléments d'une liste avec des indices positifs et négatifs ;",
        "- convertir des chaînes en entiers avec `int()` avant de calculer ;",
        "- modifier la liste (`append`, `remove`, `sorted`) et suivre son nouvel état ;",
        "- construire l'affichage avec une f-string, au caractère près.",
        "",
        "Une erreur ici vient souvent d'une étape oubliée : suivez le code **ligne par ligne**, comme dans une trace.",
      ),
      variantes: [
        {
          code: `
notes = ["78", "92", "85"]
total = int(notes[0]) + int(notes[-1])
notes.append(total)
print(f"{len(notes)} notes, derniere : {notes[-1]}")
`,
          reponse: "4 notes, derniere : 163",
          explication: l(
            "1. **Indices** : `notes[0]` → `\"78\"` et `notes[-1]` → `\"85\"` (le dernier).",
            "2. **Conversion** : `int(\"78\") + int(\"85\")` → `163` (une vraie addition, pas `\"7885\"`).",
            "3. **append** : `notes` devient `[\"78\", \"92\", \"85\", 163]`, donc `len(notes)` → `4`.",
            "4. **Indice négatif** : `notes[-1]` est maintenant le nouvel élément, `163`.",
            "5. **f-string** : `4 notes, derniere : 163`.",
          ),
        },
        {
          code: `
mesures = ["12", "30", "8", "5"]
somme = int(mesures[1]) + int(mesures[-2])
mesures.remove("12")
print(f"{len(mesures)} mesures, somme : {somme}")
`,
          reponse: "3 mesures, somme : 38",
          explication: l(
            "1. **Indices** : `mesures[1]` → `\"30\"` et `mesures[-2]` → `\"8\"` (l'avant-dernier).",
            "2. **Conversion** : `int(\"30\") + int(\"8\")` → `38`.",
            "3. **remove** : on retire `\"12\"`, il reste `[\"30\", \"8\", \"5\"]`, donc `len(mesures)` → `3`.",
            "4. `somme` a été calculée **avant** le `remove` : elle vaut toujours `38`.",
            "5. **f-string** : `3 mesures, somme : 38`.",
          ),
        },
        {
          code: `
codes = ["7", "3", "10"]
produit = int(codes[-1]) * int(codes[0])
codes.append(produit)
print(f"{codes[1]}-{len(codes)}-{codes[3]}")
`,
          reponse: "3-4-70",
          explication: l(
            "1. **Indices** : `codes[-1]` → `\"10\"` et `codes[0]` → `\"7\"`.",
            "2. **Conversion** : `int(\"10\") * int(\"7\")` → `70`.",
            "3. **append** : `codes` devient `[\"7\", \"3\", \"10\", 70]` : 4 éléments.",
            "4. `codes[1]` → `3` et `codes[3]` → `70` (le nouvel élément).",
            "5. **f-string** : les tirets sont du texte affiché tel quel → `3-4-70`.",
          ),
        },
        {
          code: `
ages = ["17", "19", "18"]
ages = sorted(ages)
ecart = int(ages[-1]) - int(ages[0])
print(f"Ecart de {ecart} entre {ages[0]} et {ages[2]}")
`,
          reponse: "Ecart de 2 entre 17 et 19",
          explication: l(
            "1. **sorted** : `ages` devient `[\"17\", \"18\", \"19\"]` (la variable est réaffectée avec la liste triée).",
            "2. **Indices** : `ages[-1]` → `\"19\"` et `ages[0]` → `\"17\"`.",
            "3. **Conversion** : `int(\"19\") - int(\"17\")` → `2`.",
            "4. `ages[2]` → `19` (le dernier de la liste triée).",
            "5. **f-string** : `Ecart de 2 entre 17 et 19`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Défi 2
    {
      id: "defi-chaines-liste",
      defi: true,
      notion: "Méthodes de chaîne + liste + concaténation",
      justification: l(
        "Vérifie que vous savez combiner les **méthodes de chaîne** avec les **listes** :",
        "",
        "- prendre un élément d'une liste avec son indice ;",
        "- lui appliquer `strip()`, `upper()` ou `lower()` (de gauche à droite) ;",
        "- coller des chaînes avec `+` (aucune espace n'est ajoutée automatiquement) ;",
        "- compter des caractères ou des éléments avec `len()`.",
      ),
      variantes: [
        {
          code: `
mots = ["  python ", "EST", " Cool"]
premier = mots[0].strip().upper()
dernier = mots[-1].strip().lower()
phrase = premier + " " + mots[1].lower() + " " + dernier
print(phrase, end=" ")
print(len(phrase), end=" ")
`,
          reponse: "PYTHON est cool 15",
          explication: l(
            "1. `mots[0].strip().upper()` : `\"  python \"` → `\"python\"` → `\"PYTHON\"`.",
            "2. `mots[-1].strip().lower()` : `\" Cool\"` → `\"Cool\"` → `\"cool\"`.",
            "3. `mots[1].lower()` → `\"est\"`.",
            "4. **Concaténation** avec les `\" \"` ajoutées explicitement → `\"PYTHON est cool\"`.",
            "5. `len(phrase)` : 6 + 1 + 3 + 1 + 4 → `15` caractères (les espaces comptent).",
            "6. Affichage : `PYTHON est cool 15`.",
          ),
        },
        {
          code: `
noms = [" ana", "BEA ", " Cleo "]
a = noms[0].strip().upper()
b = noms[-1].strip()
duo = a + "&" + b
print(duo, end=" ")
print(len(duo), end=" ")
`,
          reponse: "ANA&Cleo 8",
          explication: l(
            "1. `noms[0].strip().upper()` : `\" ana\"` → `\"ana\"` → `\"ANA\"`.",
            "2. `noms[-1].strip()` : `\" Cleo \"` → `\"Cleo\"` (la casse ne change pas).",
            "3. **Concaténation** : `\"ANA\" + \"&\" + \"Cleo\"` → `\"ANA&Cleo\"` (aucune espace).",
            "4. `len(duo)` : 3 + 1 + 4 → `8`.",
            "5. Affichage : `ANA&Cleo 8`.",
          ),
        },
        {
          code: `
etapes = ["  lire ", " Coder", "TESTER  "]
debut = etapes[1].strip().lower()
fin = etapes[-1].strip().lower()
texte = debut + ", " + fin
print(texte, end=" ")
print(len(etapes), end=" ")
`,
          reponse: "coder, tester 3",
          explication: l(
            "1. `etapes[1]` → `\" Coder\"`, puis `strip().lower()` → `\"coder\"`.",
            "2. `etapes[-1]` → `\"TESTER  \"`, puis `strip().lower()` → `\"tester\"`.",
            "3. **Concaténation** : `\"coder\" + \", \" + \"tester\"` → `\"coder, tester\"`.",
            "4. Attention : `len(etapes)` compte les **éléments de la liste** (3), pas des caractères.",
            "5. Affichage : `coder, tester 3`.",
          ),
        },
        {
          code: `
mots = ["  bonjour", "LE ", " monde  "]
a = mots[0].strip().upper()
b = mots[-1].strip()
print(a + b, end=" ")
print(len(a + b), end=" ")
`,
          reponse: "BONJOURmonde 12",
          explication: l(
            "1. `mots[0].strip().upper()` : `\"  bonjour\"` → `\"bonjour\"` → `\"BONJOUR\"`.",
            "2. `mots[-1].strip()` : `\" monde  \"` → `\"monde\"`.",
            "3. **Concaténation** : `a + b` → `\"BONJOURmonde\"` : `+` n'ajoute **pas** d'espace.",
            "4. `len(a + b)` : 7 + 5 → `12`.",
            "5. Affichage : `BONJOURmonde 12`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Défi 3
    {
      id: "defi-math-operateurs-trace",
      defi: true,
      notion: "Module math + opérateurs + réaffectation + round()",
      justification: l(
        "Vérifie que vous savez faire une **trace** où plusieurs notions s'enchaînent :",
        "",
        "- `math.sqrt()` retourne un `float` ;",
        "- la priorité des opérateurs (`**` avant `*`, `/` et `%`, qui sont évalués de gauche à droite) ;",
        "- une variable réaffectée prend sa nouvelle valeur **seulement à partir de cette ligne** ;",
        "- `round(x, n)` arrondit à `n` décimales.",
      ),
      variantes: [
        {
          code: `
import math

x = 16
r = math.sqrt(x)
x = x % 5
resultat = round(r / 3, 2)
print(x, end=" ")
print(resultat, end=" ")
print(r + x, end=" ")
`,
          reponse: "1 1.33 5.0",
          explication: l(
            "1. `r = math.sqrt(16)` → `4.0` (un `float`), calculé **avant** que `x` change.",
            "2. `x = 16 % 5` → `1` (16 = 3 × 5 + 1).",
            "3. `round(4.0 / 3, 2)` : 4.0 / 3 = 1.333… → `1.33`.",
            "4. `r + x` : 4.0 + 1 → `5.0` (`float` + `int` donne un `float`).",
            "5. Affichage : `1 1.33 5.0`.",
          ),
        },
        {
          code: `
import math

a = 25
b = math.sqrt(a)
a = a % 7
c = round(a / 3, 1)
print(a, end=" ")
print(c, end=" ")
print(b * a, end=" ")
`,
          reponse: "4 1.3 20.0",
          explication: l(
            "1. `b = math.sqrt(25)` → `5.0`, calculé avec l'**ancienne** valeur de `a`.",
            "2. `a = 25 % 7` → `4` (25 = 3 × 7 + 4).",
            "3. `round(4 / 3, 1)` : 1.333… → `1.3`.",
            "4. `b * a` : 5.0 × 4 → `20.0`.",
            "5. Affichage : `4 1.3 20.0`.",
          ),
        },
        {
          code: `
import math

n = 9
racine = math.sqrt(n)
n = n ** 2 % 10
moyenne = round((racine + n) / 2, 2)
print(n, end=" ")
print(racine, end=" ")
print(moyenne, end=" ")
`,
          reponse: "1 3.0 2.0",
          explication: l(
            "1. `racine = math.sqrt(9)` → `3.0`.",
            "2. `n ** 2 % 10` : `**` est évalué en premier → 81, puis `81 % 10` → `1`.",
            "3. `(3.0 + 1) / 2` → `2.0`, et `round(2.0, 2)` → `2.0`.",
            "4. Affichage : `1 3.0 2.0`.",
          ),
        },
        {
          code: `
import math

v = 49
w = math.sqrt(v) + 1
v = v % 10 * 2
print(v, end=" ")
print(w, end=" ")
print(round(v / w, 3), end=" ")
`,
          reponse: "18 8.0 2.25",
          explication: l(
            "1. `w = math.sqrt(49) + 1` → 7.0 + 1 → `8.0`.",
            "2. `v % 10 * 2` : `%` et `*` ont la même priorité, on va de gauche à droite → `49 % 10` = 9, puis `9 * 2` → `18`.",
            "3. `round(18 / 8.0, 3)` : 18 / 8.0 = 2.25 → `2.25` (pas de zéros ajoutés).",
            "4. Affichage : `18 8.0 2.25`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

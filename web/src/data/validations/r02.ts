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
  duree: "20 minutes +",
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
        {
          code: `
print(len("12" + "345"), end=" ")
print("12" + "345")
`,
          reponse: "5 12345",
          explication: l(
            '1. `"12" + "345"` colle les deux chaînes → `"12345"`.',
            "2. `len(...)` compte 5 caractères → `5`.",
            "3. Le deuxième `print` affiche la chaîne collée → `12345`.",
          ),
        },
        {
          code: `
n = 7
texte = "Agent 00" + str(n)
print(texte, end=" ")
print(len(texte))
`,
          reponse: "Agent 007 9",
          explication: l(
            "1. `str(n)` transforme l'entier `7` en chaîne `\"7\"` : on peut alors le coller avec `+`.",
            '2. `"Agent 00" + "7"` → `"Agent 007"`.',
            "3. `len(texte)` compte **tous** les caractères, y compris l'espace : 5 + 1 + 3 → `9`.",
          ),
        },
        {
          code: `
a = "2"
b = a + a + a
print(b, end=" ")
print(len(b) + 1)
`,
          reponse: "222 4",
          explication: l(
            '1. `a + a + a` colle trois fois `"2"` → `"222"` (et non `6`).',
            "2. `len(b)` → `3`, puis `3 + 1` → `4` (ici, ce sont deux **entiers** : vraie addition).",
            "3. Affichage : `222 4`.",
          ),
        },
        {
          code: `
mot = "  ok  "
print(len(mot), end=" ")
print(len(mot + "!"))
`,
          reponse: "6 7",
          explication: l(
            "1. Les espaces sont des caractères comme les autres : `\"  ok  \"` contient 2 + 2 + 2 → `6` caractères.",
            '2. `mot + "!"` ajoute un caractère → `7`.',
          ),
        },
        {
          enonce: 'Après l\'instruction `x = "4" + "2"`, que contient la variable `x` ?',
          choix: ["`6`", '`"42"`', "`42` (un entier)", "Une erreur se produit"],
          reponse: '`"42"`',
          explication: l(
            '`"4"` et `"2"` sont des **chaînes** : `+` les colle → la chaîne `"42"`.',
            "",
            "Ce n'est ni une addition (`6`), ni un entier (`42` sans guillemets) : pour additionner, il faudrait `int(\"4\") + int(\"2\")`.",
          ),
        },
        {
          code: `
annee = "20" + "26"
print(annee, end=" ")
print(int(annee) + 1)
`,
          reponse: "2026 2027",
          explication: l(
            '1. `"20" + "26"` colle les chaînes → `"2026"`.',
            '2. `int(annee)` convertit `"2026"` en entier, puis `+ 1` fait une vraie addition → `2027`.',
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
        {
          code: `
prix = "15"
quantite = 3
total = int(prix) * quantite
print(total, end=" ")
print(prix + str(quantite))
`,
          reponse: "45 153",
          explication: l(
            "1. `int(prix)` → `15`, puis `15 * 3` → `45` (vrai calcul).",
            '2. `prix` est resté une **chaîne** : `prix + str(quantite)` colle `"15"` et `"3"` → `153`.',
            "3. Affichage : `45 153`.",
          ),
        },
        {
          code: `
a = "100"
b = int(a) // 3
print(b)
`,
          reponse: "33",
          explication: l(
            "1. `int(a)` → `100`.",
            "2. `//` est la division **entière** : 100 // 3 → `33` (on garde seulement la partie entière, sans décimales).",
          ),
        },
        {
          code: `
x = int("7") + int("3") * 2
print(x)
`,
          reponse: "13",
          explication: l(
            "1. Les conversions donnent `7 + 3 * 2`.",
            "2. La multiplication passe **avant** l'addition : 3 × 2 = 6, puis 7 + 6 → `13`.",
          ),
        },
        {
          code: `
age = "17"
age = int(age) + 1
print(f"Dans un an : {age} ans")
`,
          reponse: "Dans un an : 18 ans",
          explication: l(
            "1. `int(age)` → `17`, puis `+ 1` → `18`. La variable `age` contient maintenant l'**entier** `18`.",
            "2. La f-string affiche `Dans un an : 18 ans`.",
          ),
        },
        {
          code: `
note = 87.9
print(int(note), end=" ")
print(round(note))
`,
          reponse: "87 88",
          explication: l(
            "1. `int(87.9)` **coupe** la partie décimale (sans arrondir) → `87`.",
            "2. `round(87.9)` **arrondit** à l'entier le plus proche → `88`.",
            "3. Piège : `int()` et `round()` ne donnent pas toujours le même résultat!",
          ),
        },
        {
          code: `
a = "5"
b = "5"
print(int(a + b) // 2)
`,
          reponse: "27",
          explication: l(
            '1. Les parenthèses d\'abord : `a + b` colle les chaînes → `"55"`.',
            '2. `int("55")` → `55` (et non 10 : la conversion se fait **après** la concaténation).',
            "3. `55 // 2` → `27` (division entière).",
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
        {
          code: `
print(round(7.5), end=" ")
print(round(2.567, 1))
`,
          reponse: "8 2.6",
          explication: l(
            "1. Sans 2ᵉ paramètre, `round()` arrondit à l'**entier** : `round(7.5)` → `8` (un `int`, sans `.0`).",
            "2. `round(2.567, 1)` : 1 décimale, le chiffre suivant (`6`) est ≥ 5 → `2.6`.",
          ),
        },
        {
          code: `
print(round(4.4), end=" ")
print(round(4.4, 0))
`,
          reponse: "4 4.0",
          explication: l(
            "1. `round(4.4)` (sans 2ᵉ paramètre) retourne un **entier** → `4`.",
            "2. `round(4.4, 0)` (avec le 2ᵉ paramètre) retourne un **float** → `4.0`.",
            "3. Piège : le résultat est le même nombre, mais pas le même type!",
          ),
        },
        {
          code: `
print(pow(10, 3), end=" ")
print(pow(2, -1))
`,
          reponse: "1000 0.5",
          explication: l(
            "1. `pow(10, 3)` → 10³ → `1000`.",
            "2. `pow(2, -1)` : un exposant négatif donne l'inverse, 1 / 2 → `0.5`.",
          ),
        },
        {
          code: `
x = pow(4, 0.5)
print(x, end=" ")
print(pow(3, 3) - 7)
`,
          reponse: "2.0 20",
          explication: l(
            "1. Un exposant de `0.5` calcule une **racine carrée** : `pow(4, 0.5)` → `2.0` (un `float`).",
            "2. `pow(3, 3)` → 27, puis 27 − 7 → `20`.",
          ),
        },
        {
          code: `
print(round(1234.5678, 2), end=" ")
print(round(0.666, 1))
`,
          reponse: "1234.57 0.7",
          explication: l(
            "1. `round(1234.5678, 2)` : 2 décimales, le 3ᵉ chiffre (`7`) est ≥ 5 → `1234.57`.",
            "2. `round(0.666, 1)` : 1 décimale, le chiffre suivant (`6`) est ≥ 5 → `0.7`.",
          ),
        },
        {
          code: `
a = pow(2, 3) + pow(3, 2)
print(round(a / 3, 2))
`,
          reponse: "5.67",
          explication: l(
            "1. `pow(2, 3)` → 8 et `pow(3, 2)` → 9 : attention à l'ordre des paramètres! `a` vaut `17`.",
            "2. `17 / 3` = 5.666…, arrondi à 2 décimales → `5.67`.",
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
        {
          code: `
prenom = "Lou"
age = 19
print(f"{prenom.upper()} aura {age + 1} ans")
`,
          reponse: "LOU aura 20 ans",
          explication: l(
            "1. Entre accolades, on peut appeler une méthode : `{prenom.upper()}` → `LOU`.",
            "2. `{age + 1}` est calculé → `20`.",
            "3. Affichage : `LOU aura 20 ans`.",
          ),
        },
        {
          code: `
x = 7
print(f"{x} * 3 = {x * 3}")
`,
          reponse: "7 * 3 = 21",
          explication: l(
            "1. `{x}` → `7`.",
            "2. ` * 3 = ` est **hors** des accolades : c'est du texte, affiché tel quel.",
            "3. `{x * 3}` est calculé → `21`.",
          ),
        },
        {
          code: `
largeur = 4
hauteur = 2.5
print(f"Aire : {largeur * hauteur} m2")
`,
          reponse: "Aire : 10.0 m2",
          explication: l(
            "1. `4 * 2.5` → `10.0` : un calcul avec un `float` donne un `float`.",
            "2. Affichage : `Aire : 10.0 m2`.",
          ),
        },
        {
          code: `
liste = [3, 8, 1]
print(f"max={max(liste)}, nb={len(liste)}")
`,
          reponse: "max=8, nb=3",
          explication: l(
            "1. `{max(liste)}` → le plus grand élément, `8`.",
            "2. `{len(liste)}` → le nombre d'éléments, `3`.",
            "3. Les `=` et la virgule sont du texte : `max=8, nb=3`.",
          ),
        },
        {
          code: `
n = 5
print("{n} pommes")
`,
          reponse: "{n} pommes",
          explication: l(
            "1. Il manque le **`f`** devant la chaîne : ce n'est donc **pas** une f-string.",
            "2. Les accolades sont affichées telles quelles → `{n} pommes`.",
          ),
        },
        {
          code: `
a = 10
b = 4
print(f"{a / b}{a // b}")
`,
          reponse: "2.52",
          explication: l(
            "1. `{a / b}` → `2.5`.",
            "2. `{a // b}` (division entière) → `2`.",
            "3. Aucune espace entre les deux accolades : tout est collé → `2.52`.",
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
        {
          code: `
x = 3
y = x * 2
x = 10
print(y, end=" ")
y = y + x
print(y, end=" ")
# y = 0
print(x, end=" ")
`,
          reponse: "6 16 10",
          explication: l(
            "1. `y = 3 * 2` → `6`. Changer `x` ensuite ne change **pas** `y` : on affiche `6`.",
            "2. `y = y + x` utilise les valeurs **actuelles** : 6 + 10 → `16`.",
            "3. La ligne `# y = 0` est un commentaire : ignorée.",
            "4. Affichage : `6 16 10`.",
          ),
        },
        {
          code: `
total = 0
total = total + 5
total + 100
total = total * 2
print(total)
`,
          reponse: "10",
          explication: l(
            "1. `total = 0 + 5` → `5`.",
            "2. `total + 100` est calculé, mais le résultat n'est **rangé nulle part** : `total` vaut toujours `5`.",
            "3. `total = 5 * 2` → `10`.",
          ),
        },
        {
          code: `
a = 1
b = a
a = a + 1
b = b + a
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "2 3",
          explication: l(
            "1. `b = a` copie la **valeur** actuelle de `a` : `b` vaut `1`.",
            "2. `a = 1 + 1` → `2` (`b` ne change pas).",
            "3. `b = 1 + 2` → `3`.",
            "4. Affichage : `2 3`.",
          ),
        },
        {
          code: `
gauche = "G"
droite = "D"
gauche = droite
droite = gauche
print(gauche + droite)
`,
          reponse: "DD",
          explication: l(
            "1. `gauche = droite` : `gauche` vaut maintenant `\"D\"`, l'ancien `\"G\"` est **perdu**.",
            "2. `droite = gauche` copie ce nouveau `\"D\"`.",
            "3. Affichage : `DD`. Pour échanger deux valeurs, il faut une variable temporaire!",
          ),
        },
        {
          code: `
print("A", end=" ")  # print("B", end=" ")
print("C", end=" ")
"D"
print(len("E"), end=" ")
`,
          reponse: "A C 1",
          explication: l(
            "1. Ligne 1 : affiche `A` ; tout ce qui suit `#` est un commentaire (le `B` n'est pas affiché).",
            "2. Ligne 2 : affiche `C`.",
            "3. Ligne 3 : une chaîne seule n'est **pas** affichée (pas de `print`).",
            "4. Ligne 4 : `len(\"E\")` → `1`.",
          ),
        },
        {
          code: `
n = 4
carre = n ** 2
n = n + 1
cube = n ** 3
print(carre, end=" ")
print(cube, end=" ")
`,
          reponse: "16 125",
          explication: l(
            "1. `carre = 4 ** 2` → `16`.",
            "2. `n` devient `5` ; `carre` n'est pas recalculé.",
            "3. `cube = 5 ** 3` → `125`.",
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
        {
          code: `
import math

print(round(math.pi, 2))
`,
          reponse: "3.14",
          explication: l(
            "1. `math.pi` est une **constante** du module (3.14159…), pas une fonction : pas de parenthèses.",
            "2. `round(math.pi, 2)` → `3.14`.",
          ),
        },
        {
          code: `
import math

aire = math.pi * 2 ** 2
print(round(aire, 1))
`,
          reponse: "12.6",
          explication: l(
            "1. `**` passe en premier : 2 ** 2 → 4, puis π × 4 = 12.566…",
            "2. `round(..., 1)` → `12.6`.",
          ),
        },
        {
          code: `
from math import sqrt

print(sqrt(81) // 2)
`,
          reponse: "4.0",
          explication: l(
            "1. Avec `from math import sqrt`, on écrit `sqrt(...)` **sans** le préfixe `math.`.",
            "2. `sqrt(81)` → `9.0` (un `float`).",
            "3. `9.0 // 2` → `4.0` : la division entière d'un `float` donne un `float`.",
          ),
        },
        {
          code: `
import math

c = math.sqrt(3 ** 2 + 4 ** 2)
print(c)
`,
          reponse: "5.0",
          explication: l(
            "1. Sous la racine : 9 + 16 → 25 (Pythagore!).",
            "2. `math.sqrt(25)` → `5.0` (un `float`).",
          ),
        },
        {
          code: `
import math

print(int(math.sqrt(50)))
`,
          reponse: "7",
          explication: l(
            "1. `math.sqrt(50)` → 7.0710…",
            "2. `int(...)` coupe la partie décimale → `7`.",
          ),
        },
        {
          enonce: "Que retourne `math.sqrt(36)` ?",
          choix: ["`6`", "`6.0`", "`36`", "`18.0`"],
          reponse: "`6.0`",
          explication: l(
            "`math.sqrt` calcule la racine carrée et retourne **toujours un `float`** : `6.0`, même si la racine tombe juste.",
            "",
            "`18.0` serait la moitié de 36, pas sa racine.",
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
        {
          code: `
print(17 // 5, end=" ")
print(17 % 5, end=" ")
print(17 / 5)
`,
          reponse: "3 2 3.4",
          explication: l(
            "1. `17 // 5` : combien de fois 5 entre dans 17 → `3`.",
            "2. `17 % 5` : ce qui reste, 17 − 15 → `2`.",
            "3. `17 / 5` : la division réelle → `3.4`.",
          ),
        },
        {
          code: `
print(2 + 3 * 4 ** 2)
`,
          reponse: "50",
          explication: l(
            "1. `**` passe en premier : 4 ** 2 → 16.",
            "2. Puis `*` : 3 × 16 → 48.",
            "3. Puis `+` : 2 + 48 → `50`.",
          ),
        },
        {
          code: `
print(20 % 7 + 20 // 7)
`,
          reponse: "8",
          explication: l(
            "1. `20 % 7` → `6` (20 = 2 × 7 + **6**).",
            "2. `20 // 7` → `2`.",
            "3. 6 + 2 → `8`.",
          ),
        },
        {
          code: `
x = 15
print(x % 2, end=" ")
print(x % 10, end=" ")
print(x // 10)
`,
          reponse: "1 5 1",
          explication: l(
            "1. `x % 2` → `1` : le reste de la division par 2 (un nombre impair donne 1).",
            "2. `x % 10` → `5` : le chiffre des **unités**.",
            "3. `x // 10` → `1` : le chiffre des **dizaines**.",
          ),
        },
        {
          code: `
print(9 / 3 * 2, end=" ")
print(9 / (3 * 2))
`,
          reponse: "6.0 1.5",
          explication: l(
            "1. `/` et `*` ont la même priorité : on va de gauche à droite, 9 / 3 → 3.0, puis × 2 → `6.0`.",
            "2. Avec les parenthèses : 9 / 6 → `1.5`.",
          ),
        },
        {
          enonce: "Laquelle de ces expressions vaut `2` ?",
          choix: ["`11 % 3`", "`11 / 3`", "`11 // 3`", "`3 ** 2`"],
          reponse: "`11 % 3`",
          explication: l(
            "- `11 % 3` → **2** : le reste (11 = 3 × 3 + 2).",
            "- `11 / 3` → 3.666…",
            "- `11 // 3` → 3",
            "- `3 ** 2` → 9",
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
        {
          code: `
compteur = 10
compteur = compteur - 3
compteur = compteur * compteur
print(f"compteur = {compteur}")
`,
          reponse: "compteur = 49",
          explication: l(
            "1. `compteur = 10 - 3` → `7`.",
            "2. `compteur = 7 * 7` → `49` (les deux `compteur` de droite valent 7).",
          ),
        },
        {
          code: `
v = 9
v = v / 3
v = v + 1
print(f"v vaut {v}")
`,
          reponse: "v vaut 4.0",
          explication: l(
            "1. `v = 9 / 3` → `3.0` : à partir d'ici, `v` est un `float`.",
            "2. `v = 3.0 + 1` → `4.0` : il **reste** un `float`.",
          ),
        },
        {
          code: `
x = 8
x = x // 3
x = x * 1.5
print(f"x = {x}")
`,
          reponse: "x = 3.0",
          explication: l(
            "1. `x = 8 // 3` → `2` (division entière : un `int`).",
            "2. `x = 2 * 1.5` → `3.0` (multiplier par un `float` donne un `float`).",
          ),
        },
        {
          code: `
mot = "la"
mot = mot + mot
mot = mot.upper()
print(f"{mot} {len(mot)}")
`,
          reponse: "LALA 4",
          explication: l(
            "1. `mot = \"la\" + \"la\"` → `\"lala\"`.",
            "2. `mot = mot.upper()` → `\"LALA\"` (la réaffectation conserve le résultat).",
            "3. `len(mot)` → `4`.",
          ),
        },
        {
          code: `
a = 2
b = a ** 3
a = b - a
b = a / b
print(f"{a} {b}")
`,
          reponse: "6 0.75",
          explication: l(
            "1. `b = 2 ** 3` → `8`.",
            "2. `a = 8 - 2` → `6`.",
            "3. `b = 6 / 8` → `0.75` (avec la **nouvelle** valeur de `a`).",
          ),
        },
        {
          code: `
solde = 100
solde = solde - 25.4
solde = round(solde)
print(f"Solde : {solde} $")
`,
          reponse: "Solde : 75 $",
          explication: l(
            "1. `solde = 100 - 25.4` → `74.6` (un `float`).",
            "2. `round(74.6)` (sans 2ᵉ paramètre) → `75`, un **entier** : pas de `.0`.",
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
        {
          code: `
saisons = ["hiver", "printemps", "ete", "automne"]
i = len(saisons) - 1
print(saisons[i], end=" ")
print(saisons[i - 3])
`,
          reponse: "automne hiver",
          explication: l(
            "1. `len(saisons)` → 4, donc `i = 3` : le **dernier** indice d'une liste est toujours `len - 1`.",
            "2. `saisons[3]` → `automne`.",
            "3. `saisons[0]` → `hiver`.",
          ),
        },
        {
          code: `
notes = [55, 72, 90]
notes[0] = 60
print(notes[0] + notes[-1])
`,
          reponse: "150",
          explication: l(
            "1. `notes[0] = 60` **remplace** le premier élément : `[60, 72, 90]`.",
            "2. `notes[0] + notes[-1]` → 60 + 90 → `150`.",
          ),
        },
        {
          code: `
couleurs = ["rouge", "vert", "bleu"]
couleurs.append("noir")
print(couleurs[-1], end=" ")
print(couleurs[2])
`,
          reponse: "noir bleu",
          explication: l(
            "1. Après `append` : `[\"rouge\", \"vert\", \"bleu\", \"noir\"]`.",
            "2. `couleurs[-1]` désigne maintenant le **nouvel** élément → `noir`.",
            "3. `couleurs[2]` → `bleu` (ne change pas).",
          ),
        },
        {
          code: `
x = [4, 8, 15, 16, 23, 42]
print(x[1] + x[-2])
`,
          reponse: "31",
          explication: l(
            "1. `x[1]` → `8` (le **deuxième** élément).",
            "2. `x[-2]` → `23` (l'avant-dernier).",
            "3. 8 + 23 → `31`.",
          ),
        },
        {
          code: `
mois = ["jan", "fev", "mar"]
mois[-1] = "avr"
print(mois[2], end=" ")
print(len(mois))
`,
          reponse: "avr 3",
          explication: l(
            "1. `mois[-1] = \"avr\"` remplace le dernier élément (`\"mar\"`) : `[\"jan\", \"fev\", \"avr\"]`.",
            "2. `mois[2]` et `mois[-1]` désignent le même élément → `avr`.",
            "3. Remplacer ne change pas la longueur → `3`.",
          ),
        },
        {
          enonce: "Avec `liste = [10, 20, 30]`, quelle instruction affiche `30` ?",
          choix: ["`print(liste[3])`", "`print(liste[-1])`", "`print(liste[-3])`", "`print(liste[30])`"],
          reponse: "`print(liste[-1])`",
          explication: l(
            "- `liste[-1]` → le dernier élément, **30**.",
            "- `liste[3]` : les indices vont de 0 à 2, c'est une **erreur** (`IndexError`).",
            "- `liste[-3]` → le premier élément, 10.",
            "- `liste[30]` : un indice n'est pas une valeur, c'est une erreur.",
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
        {
          code: `
noms = ["Ana", "Ben", "Cam", "Dom"]
i = 3
print(noms[i], end=" ")
i = i // 2
print(noms[i])
`,
          reponse: "Dom Ben",
          explication: l(
            "1. `noms[3]` → `Dom`.",
            "2. `i = 3 // 2` → `1`.",
            "3. `noms[1]` → `Ben`.",
          ),
        },
        {
          code: `
valeurs = [5, 10, 15, 20]
i = len(valeurs) - 1
print(valeurs[i] - valeurs[0])
`,
          reponse: "15",
          explication: l(
            "1. `i = 4 - 1` → `3` : le dernier indice.",
            "2. `valeurs[3] - valeurs[0]` → 20 − 5 → `15`.",
          ),
        },
        {
          code: `
lettres = ["a", "b", "c", "d", "e"]
i = -1
j = i - 2
print(lettres[i] + lettres[j])
`,
          reponse: "ec",
          explication: l(
            "1. `lettres[-1]` → `e`.",
            "2. `j = -1 - 2` → `-3`, donc `lettres[-3]` → `c`.",
            "3. `+` colle les deux chaînes → `ec`.",
          ),
        },
        {
          code: `
prix = [2.5, 4.0, 1.5]
i = 0
total = prix[i]
i = i + 1
total = total + prix[i]
print(total)
`,
          reponse: "6.5",
          explication: l(
            "1. `total = prix[0]` → `2.5`.",
            "2. `i` devient `1`.",
            "3. `total = 2.5 + prix[1]` → 2.5 + 4.0 → `6.5`.",
          ),
        },
        {
          code: `
x = [3, 0, 1]
i = x[2]
print(x[i], end=" ")
print(x[x[1]])
`,
          reponse: "0 3",
          explication: l(
            "1. `i = x[2]` → `1` : une **valeur** de la liste sert ensuite d'indice.",
            "2. `x[1]` → `0`.",
            "3. `x[x[1]]` : d'abord `x[1]` → 0, puis `x[0]` → `3`.",
          ),
        },
        {
          code: `
temps = [12, 15, 9, 20]
i = 1
temps[i] = temps[i] + 5
print(temps[i], end=" ")
print(temps[i + 1])
`,
          reponse: "20 9",
          explication: l(
            "1. `temps[1] = 15 + 5` → la liste devient `[12, 20, 9, 20]`.",
            "2. `temps[1]` → `20`.",
            "3. `temps[i + 1]` = `temps[2]` → `9`.",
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
        {
          code: `
file = ["A", "B"]
file.insert(0, "Z")
print(file[0], end=" ")
print(len(file))
`,
          reponse: "Z 3",
          explication: l(
            "1. `insert(0, \"Z\")` ajoute `\"Z\"` à l'indice 0 (au **début**) : `[\"Z\", \"A\", \"B\"]`.",
            "2. `file[0]` → `Z`, `len(file)` → `3`.",
          ),
        },
        {
          code: `
pile = [1, 2, 3]
dernier = pile.pop()
print(dernier, end=" ")
print(len(pile))
`,
          reponse: "3 2",
          explication: l(
            "1. `pop()` retire le **dernier** élément et le **retourne** : `dernier` vaut `3`.",
            "2. Il reste `[1, 2]` → `len(pile)` vaut `2`.",
          ),
        },
        {
          code: `
liste = [4, 7, 4, 9]
liste.remove(4)
liste.append(4)
print(liste[0], end=" ")
print(liste[-1])
`,
          reponse: "7 4",
          explication: l(
            "1. `remove(4)` retire seulement le **premier** `4` : `[7, 4, 9]`.",
            "2. `append(4)` l'ajoute à la fin : `[7, 4, 9, 4]`.",
            "3. Affichage : `7 4`.",
          ),
        },
        {
          code: `
courses = []
courses.append("lait")
courses.append("pain")
courses.insert(1, "oeufs")
print(courses[1], end=" ")
print(courses[2])
`,
          reponse: "oeufs pain",
          explication: l(
            "1. Après les deux `append` : `[\"lait\", \"pain\"]`.",
            "2. `insert(1, \"oeufs\")` glisse `\"oeufs\"` à l'indice 1 et **décale** la suite : `[\"lait\", \"oeufs\", \"pain\"]`.",
            "3. Affichage : `oeufs pain`.",
          ),
        },
        {
          code: `
x = [10, 20, 30]
x.append(len(x))
print(x[-1], end=" ")
print(len(x))
`,
          reponse: "3 4",
          explication: l(
            "1. `len(x)` est calculé **avant** l'ajout → `3`, et c'est ce `3` qui est ajouté : `[10, 20, 30, 3]`.",
            "2. `x[-1]` → `3`, `len(x)` → `4`.",
          ),
        },
        {
          code: `
a = [5, 6, 7]
a.pop(0)
a.remove(7)
print(a, end=" ")
print(len(a))
`,
          reponse: "[6] 1",
          explication: l(
            "1. `pop(0)` retire l'élément à l'**indice** 0 (le `5`) : `[6, 7]`.",
            "2. `remove(7)` retire la **valeur** 7 : `[6]`.",
            "3. `print` d'une liste affiche les crochets → `[6] 1`.",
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
        {
          code: `
a = [3, 1]
b = [2]
c = sorted(a + b)
print(c, end=" ")
print(a)
`,
          reponse: "[1, 2, 3] [3, 1]",
          explication: l(
            "1. `a + b` → `[3, 1, 2]`, puis `sorted(...)` → `[1, 2, 3]`.",
            "2. `sorted` crée une **nouvelle** liste : `a` n'est pas modifiée, elle vaut toujours `[3, 1]`.",
          ),
        },
        {
          code: `
x = [9, 4, 7]
x.sort()
print(x[0], end=" ")
print(x[-1])
`,
          reponse: "4 9",
          explication: l(
            "1. `x.sort()` trie la liste **elle-même** (pas besoin de réaffecter) : `[4, 7, 9]`.",
            "2. `x[0]` → `4`, `x[-1]` → `9`.",
          ),
        },
        {
          code: `
print(sorted(["b", "c", "a"]) + ["z"])
`,
          reponse: "['a', 'b', 'c', 'z']",
          explication: l(
            "1. `sorted([\"b\", \"c\", \"a\"])` → `['a', 'b', 'c']` (ordre alphabétique).",
            "2. `+ [\"z\"]` ajoute `'z'` à la fin → `['a', 'b', 'c', 'z']`.",
            "3. Quand on affiche une **liste**, Python montre les chaînes avec des apostrophes.",
          ),
        },
        {
          code: `
l1 = [1, 2]
l2 = l1 + l1
print(len(l2), end=" ")
print(l2[2])
`,
          reponse: "4 1",
          explication: l(
            "1. `l1 + l1` → `[1, 2, 1, 2]` : 4 éléments.",
            "2. `l2[2]` → le **troisième** élément, `1`.",
          ),
        },
        {
          code: `
notes = [70, 85, 60]
notes = sorted(notes)
notes.reverse()
print(notes[0], end=" ")
print(max(notes) - min(notes))
`,
          reponse: "85 25",
          explication: l(
            "1. `sorted` → `[60, 70, 85]`, puis `reverse()` inverse l'ordre → `[85, 70, 60]`.",
            "2. `notes[0]` → `85`.",
            "3. `max - min` → 85 − 60 → `25`.",
          ),
        },
        {
          code: `
a = [5]
b = [10, 1]
print(a + b, end=" ")
print(sorted(b + a))
`,
          reponse: "[5, 10, 1] [1, 5, 10]",
          explication: l(
            "1. `a + b` → `[5, 10, 1]` : bout à bout, sans tri.",
            "2. `b + a` → `[10, 1, 5]`, puis `sorted` → `[1, 5, 10]`.",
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
        {
          code: `
temps = [21.5, 18.5]
print(sum(temps) / len(temps))
`,
          reponse: "20.0",
          explication: l(
            "1. `sum(temps)` → 21.5 + 18.5 → `40.0`.",
            "2. `40.0 / 2` → `20.0`.",
          ),
        },
        {
          code: `
notes = [80, 90, 100]
moyenne = sum(notes) / len(notes)
print(round(moyenne), end=" ")
print(moyenne)
`,
          reponse: "90 90.0",
          explication: l(
            "1. `270 / 3` → `90.0` (un `float`).",
            "2. `round(90.0)` → `90` (un `int`).",
            "3. Affichage : `90 90.0`.",
          ),
        },
        {
          code: `
x = [1, 2, 3, 4, 5, 6]
print(sum(x) // len(x), end=" ")
print(sum(x) / len(x))
`,
          reponse: "3 3.5",
          explication: l(
            "1. `sum(x)` → 21 et `len(x)` → 6.",
            "2. `21 // 6` → `3` (division entière : on perd la partie décimale).",
            "3. `21 / 6` → `3.5` (la vraie moyenne).",
          ),
        },
        {
          code: `
mesures = [12, 15, 18]
mesures.append(15)
print(sum(mesures) / len(mesures))
`,
          reponse: "15.0",
          explication: l(
            "1. Après `append` : `[12, 15, 18, 15]` → 4 éléments.",
            "2. `sum` → 60, puis `60 / 4` → `15.0`.",
          ),
        },
        {
          code: `
v = [3, 4]
moy = sum(v) / len(v)
print(f"Moyenne : {moy}")
`,
          reponse: "Moyenne : 3.5",
          explication: l(
            "1. `7 / 2` → `3.5`.",
            "2. La f-string affiche `Moyenne : 3.5`.",
          ),
        },
        {
          code: `
notes = [60, 75, 90]
notes.remove(60)
print(round(sum(notes) / len(notes), 1))
`,
          reponse: "82.5",
          explication: l(
            "1. Après `remove(60)` : `[75, 90]`.",
            "2. `165 / 2` → `82.5`, et `round(82.5, 1)` → `82.5`.",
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
        {
          code: `
grille = [[1, 2, 3], [4, 5, 6]]
print(grille[1][0] + grille[0][2])
`,
          reponse: "7",
          explication: l(
            "1. `grille[1][0]` : 2ᵉ sous-liste `[4, 5, 6]`, 1ᵉʳ élément → `4`.",
            "2. `grille[0][2]` : 1ʳᵉ sous-liste `[1, 2, 3]`, 3ᵉ élément → `3`.",
            "3. 4 + 3 → `7`.",
          ),
        },
        {
          code: `
m = [["a", "b"], ["c", "d"], ["e", "f"]]
print(m[-1][-1], end=" ")
print(len(m))
`,
          reponse: "f 3",
          explication: l(
            "1. `m[-1]` → la dernière sous-liste `[\"e\", \"f\"]`, puis `[-1]` → `f`.",
            "2. `len(m)` → `3` sous-listes.",
          ),
        },
        {
          code: `
donnees = [[10, 20], [30]]
donnees[1].append(40)
print(len(donnees[1]), end=" ")
print(donnees[1][1])
`,
          reponse: "2 40",
          explication: l(
            "1. `donnees[1]` est la sous-liste `[30]` : `append(40)` la modifie → `[30, 40]`.",
            "2. `len(donnees[1])` → `2`, `donnees[1][1]` → `40`.",
          ),
        },
        {
          code: `
t = [[5, 6], [7, 8]]
ligne = t[0]
print(ligne, end=" ")
print(ligne[1] * 2)
`,
          reponse: "[5, 6] 12",
          explication: l(
            "1. `t[0]` est une **liste** : `ligne` vaut `[5, 6]`, affichée avec ses crochets.",
            "2. `ligne[1]` → `6`, × 2 → `12`.",
          ),
        },
        {
          code: `
equipes = [["Ana", "Bo"], ["Cy"], ["Di", "Ed", "Flo"]]
print(len(equipes[2]) - len(equipes[1]))
`,
          reponse: "2",
          explication: l(
            "1. Les sous-listes n'ont pas toutes la même longueur!",
            "2. `len(equipes[2])` → `3`, `len(equipes[1])` → `1`.",
            "3. 3 − 1 → `2`.",
          ),
        },
        {
          code: `
tab = [[1, 2], [3, 4]]
tab[0][1] = 9
print(tab[0], end=" ")
print(sum(tab[1]))
`,
          reponse: "[1, 9] 7",
          explication: l(
            "1. `tab[0][1] = 9` remplace le `2` : `tab[0]` devient `[1, 9]`.",
            "2. `sum(tab[1])` → 3 + 4 → `7`.",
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
        {
          code: `
s = "bonjour"
print(s.capitalize(), end=" ")
print(s)
`,
          reponse: "Bonjour bonjour",
          explication: l(
            "1. `capitalize()` met la **première** lettre en majuscule → `Bonjour`.",
            "2. Une méthode de chaîne ne modifie **pas** la variable : `s` vaut toujours `bonjour`.",
          ),
        },
        {
          code: `
t = "  a b  "
print(len(t.strip()))
`,
          reponse: "3",
          explication: l(
            "1. `strip()` retire les espaces du début et de la fin → `\"a b\"` (l'espace du milieu reste).",
            "2. `len(\"a b\")` → `3`.",
          ),
        },
        {
          code: `
phrase = "le chat dort"
phrase = phrase.replace("chat", "chien")
print(phrase.capitalize())
`,
          reponse: "Le chien dort",
          explication: l(
            "1. `replace(\"chat\", \"chien\")` remplace le mot → `\"le chien dort\"`.",
            "2. `capitalize()` → `Le chien dort`.",
          ),
        },
        {
          code: `
code = "  ab12  "
code.upper()
print(code.strip())
`,
          reponse: "ab12",
          explication: l(
            "1. `code.upper()` calcule `\"  AB12  \"`, mais le résultat n'est **pas rangé** dans `code` (aucune réaffectation)!",
            "2. `code.strip()` part donc de la chaîne d'origine → `ab12`, en minuscules.",
          ),
        },
        {
          code: `
nom = " ALEX "
print(nom.lower().strip() + "!")
`,
          reponse: "alex!",
          explication: l(
            "1. `lower()` → `\" alex \"`, puis `strip()` → `\"alex\"`.",
            "2. `+ \"!\"` colle le point d'exclamation → `alex!`.",
          ),
        },
        {
          code: `
s = "Python"
print(s.lower(), end=" ")
print(s.upper().lower().capitalize())
`,
          reponse: "python Python",
          explication: l(
            "1. `s.lower()` → `python`.",
            "2. De gauche à droite : `PYTHON` → `python` → `Python`.",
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
        {
          code: `
heures = ["8", "12", "17"]
duree = int(heures[-1]) - int(heures[0])
heures.insert(1, "10")
print(f"{duree} h, {len(heures)} pointages, 2e : {heures[1]}")
`,
          reponse: "9 h, 4 pointages, 2e : 10",
          explication: l(
            "1. **Conversion** : `int(\"17\") - int(\"8\")` → `9`.",
            "2. **insert** : `\"10\"` est glissé à l'indice 1 → `[\"8\", \"10\", \"12\", \"17\"]` : 4 éléments.",
            "3. `heures[1]` → `10`.",
            "4. **f-string** : `9 h, 4 pointages, 2e : 10`.",
          ),
        },
        {
          code: `
scores = ["40", "35"]
scores.append(str(int(scores[0]) + int(scores[1])))
print(f"Total {scores[-1]} sur {len(scores)} cases")
`,
          reponse: "Total 75 sur 3 cases",
          explication: l(
            "1. `int(\"40\") + int(\"35\")` → `75`, puis `str(75)` → `\"75\"`.",
            "2. **append** : `[\"40\", \"35\", \"75\"]` → 3 éléments.",
            "3. **f-string** : `Total 75 sur 3 cases`.",
          ),
        },
        {
          code: `
valeurs = ["3", "9", "6"]
valeurs = sorted(valeurs)
m = int(valeurs[1]) * 2
print(f"{valeurs[0]}{valeurs[-1]} -> {m}")
`,
          reponse: "39 -> 12",
          explication: l(
            "1. **sorted** → `[\"3\", \"6\", \"9\"]`.",
            "2. `int(valeurs[1]) * 2` → 6 × 2 → `12`.",
            "3. **f-string** : `{valeurs[0]}{valeurs[-1]}` sont collés → `39`, puis le texte ` -> ` → `39 -> 12`.",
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
        {
          code: `
villes = ["  montreal", "QUEBEC ", " Laval "]
v = villes[1].strip().capitalize()
villes.append(v)
print(v + "/" + villes[0].strip().upper(), end=" ")
print(len(villes))
`,
          reponse: "Quebec/MONTREAL 4",
          explication: l(
            "1. `villes[1].strip().capitalize()` : `\"QUEBEC \"` → `\"QUEBEC\"` → `\"Quebec\"` (capitalize met aussi le reste en minuscules).",
            "2. **append** : la liste a maintenant 4 éléments.",
            "3. `villes[0].strip().upper()` → `\"MONTREAL\"`.",
            "4. Affichage : `Quebec/MONTREAL 4`.",
          ),
        },
        {
          code: `
mots = ["un", "DEUX", "trois"]
mots.reverse()
texte = mots[0].upper() + "-" + mots[-1]
print(texte, end=" ")
print(len(texte))
`,
          reponse: "TROIS-un 8",
          explication: l(
            "1. **reverse** : `[\"trois\", \"DEUX\", \"un\"]`.",
            "2. `mots[0].upper()` → `TROIS` ; `mots[-1]` → `un`.",
            "3. **Concaténation** → `TROIS-un`, soit 5 + 1 + 2 → `8` caractères.",
          ),
        },
        {
          code: `
codes = [" a1 ", "B2", " c3"]
codes.remove("B2")
print(codes[0].strip() + codes[-1].strip().upper(), end=" ")
print(len(codes))
`,
          reponse: "a1C3 2",
          explication: l(
            "1. **remove** : `[\" a1 \", \" c3\"]`.",
            "2. `codes[0].strip()` → `a1` ; `codes[-1].strip().upper()` → `C3`.",
            "3. **Concaténation** → `a1C3`, et la liste a `2` éléments.",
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
        {
          code: `
import math

r = 3
aire = round(math.pi * r ** 2, 1)
r = r // 2
print(aire, end=" ")
print(r, end=" ")
print(aire // 10)
`,
          reponse: "28.3 1 2.0",
          explication: l(
            "1. `math.pi * 3 ** 2` → π × 9 = 28.27…, arrondi → `28.3`.",
            "2. `r = 3 // 2` → `1` (l'aire, déjà calculée, ne change pas).",
            "3. `28.3 // 10` → `2.0` (division entière d'un `float`).",
          ),
        },
        {
          code: `
import math

a = 2
b = math.sqrt(a ** 4)
a = a ** 2 % 3
print(b, end=" ")
print(a, end=" ")
print(round(b / 3, 2))
`,
          reponse: "4.0 1 1.33",
          explication: l(
            "1. `math.sqrt(2 ** 4)` → `math.sqrt(16)` → `4.0`.",
            "2. `a ** 2 % 3` : `**` d'abord → 4, puis `4 % 3` → `1`.",
            "3. `round(4.0 / 3, 2)` → `1.33`.",
          ),
        },
        {
          code: `
import math

x = 10
y = math.sqrt(x * 10) - x // 3
x = x % 4 + y
print(y, end=" ")
print(x)
`,
          reponse: "7.0 9.0",
          explication: l(
            "1. `math.sqrt(100)` → `10.0`, et `10 // 3` → `3` : `y = 10.0 - 3` → `7.0`.",
            "2. `x = 10 % 4 + 7.0` → 2 + 7.0 → `9.0`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

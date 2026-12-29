import type { Questionnaire } from "@site/src/components/ValidationConnaissances/types";
import { CONSIGNES_SORTIE, l } from "./commun";

/**
 * Auto-validation des connaissances — Rencontre 3 (fonctions, portée, tuples et ensembles).
 * Les questions sur les ensembles viennent de R09, adaptées sans boucle (`for` n'est vu qu'en R05).
 *
 * Questions reprises du formulaire Google R03, plus les questions sur les tuples
 * (auparavant dans le formulaire R09), adaptées sans boucle puisque `for` n'est vu qu'en R05.
 * Dix variantes par question, et une banque de 15 défis dont 3 sont tirés à chaque tentative.
 * Vérification : node scripts/verifier-validations.js r03
 */
const questionnaire: Questionnaire = {
  id: "r03",
  titre: "Rencontre 3 · Fonctions, portée, tuples et set",
  seuilReussite: 90,
  consignes: CONSIGNES_SORTIE,
  questions: [
    // ─────────────────────────────────────────────────────────────── Fonctions
    {
      id: "ordre-appels",
      notion: "Définir et appeler une fonction",
      lien: "?onglet=intro",
      justification: l(
        "Vérifie que vous savez qu'une fonction définie avec `def` ne s'exécute **pas** au moment de sa définition :",
        "son code ne s'exécute qu'au moment où elle est **appelée**, et chaque appel l'exécute au complet.",
        "",
        "Une fonction peut aussi en appeler une autre (`z()` appelle `m()`).",
      ),
      variantes: [
        {
          code: `
print("a", end=" ")

def m():
    print("b", end=" ")

def z():
    print("c", end=" ")
    m()

print("d", end=" ")
m()
z()
print("e", end=" ")
`,
          reponse: "a d b c b e",
          explication: l(
            "1. Ligne 1 : affiche `a`.",
            "2. Lignes 3 à 8 : les fonctions sont **définies**, mais rien n'est exécuté.",
            "3. Ligne 10 : affiche `d`.",
            "4. Ligne 11 : `m()` affiche `b`.",
            "5. Ligne 12 : `z()` affiche `c`, puis appelle `m()` qui affiche `b`.",
            "6. Ligne 13 : affiche `e`. Affichage : `a d b c b e`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m():
    print("b", end=" ")

def z():
    print("c", end=" ")
    m()

print("d", end=" ")
z()
m()
print("e", end=" ")
`,
          reponse: "a d c b b e",
          explication: l(
            "1. Ligne 1 : affiche `a`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `d`.",
            "4. `m()` affiche `b` ; `z()` affiche `c`, puis appelle `m()` qui affiche `b`.",
            "5. Ordre des appels ici : `z()` puis `m()`. Après eux, affiche `e`.",
            "6. Affichage : `a d c b b e`.",
          ),
        },
        {
          code: `
print("x", end=" ")

def m():
    print("y", end=" ")

def z():
    print("z", end=" ")
    m()

print("w", end=" ")
m()
z()
print("v", end=" ")
`,
          reponse: "x w y z y v",
          explication: l(
            "1. Ligne 1 : affiche `x`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `w`.",
            "4. `m()` affiche `y` ; `z()` affiche `z`, puis appelle `m()` qui affiche `y`.",
            "5. Ordre des appels ici : `m()` puis `z()`. Après eux, affiche `v`.",
            "6. Affichage : `x w y z y v`.",
          ),
        },
        {
          code: `
print("1", end=" ")

def m():
    print("2", end=" ")

def z():
    print("3", end=" ")
    m()

print("4", end=" ")
z()
m()
print("5", end=" ")
`,
          reponse: "1 4 3 2 2 5",
          explication: l(
            "1. Ligne 1 : affiche `1`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `4`.",
            "4. `m()` affiche `2` ; `z()` affiche `3`, puis appelle `m()` qui affiche `2`.",
            "5. Ordre des appels ici : `z()` puis `m()`. Après eux, affiche `5`.",
            "6. Affichage : `1 4 3 2 2 5`.",
          ),
        },
        {
          code: `
print("k", end=" ")

def m():
    print("l", end=" ")

def z():
    print("m", end=" ")
    m()

print("n", end=" ")
m()
z()
print("p", end=" ")
`,
          reponse: "k n l m l p",
          explication: l(
            "1. Ligne 1 : affiche `k`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `n`.",
            "4. `m()` affiche `l` ; `z()` affiche `m`, puis appelle `m()` qui affiche `l`.",
            "5. Ordre des appels ici : `m()` puis `z()`. Après eux, affiche `p`.",
            "6. Affichage : `k n l m l p`.",
          ),
        },
        {
          code: `
print("go", end=" ")

def m():
    print("hop", end=" ")

def z():
    print("top", end=" ")
    m()

print("bip", end=" ")
m()
z()
print("fin", end=" ")
`,
          reponse: "go bip hop top hop fin",
          explication: l(
            "1. Ligne 1 : affiche `go`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `bip`.",
            "4. `m()` affiche `hop` ; `z()` affiche `top`, puis appelle `m()` qui affiche `hop`.",
            "5. Ordre des appels ici : `m()` puis `z()`. Après eux, affiche `fin`.",
            "6. Affichage : `go bip hop top hop fin`.",
          ),
        },
        {
          code: `
print("r", end=" ")

def m():
    print("s", end=" ")

def z():
    print("t", end=" ")
    m()

print("u", end=" ")
z()
z()
print("v", end=" ")
`,
          reponse: "r u t s t s v",
          explication: l(
            "1. Ligne 1 : affiche `r`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `u`.",
            "4. `m()` affiche `s` ; `z()` affiche `t`, puis appelle `m()` qui affiche `s`.",
            "5. Ordre des appels ici : `z()` puis `z()`. Après eux, affiche `v`.",
            "6. Affichage : `r u t s t s v`.",
          ),
        },
        {
          code: `
print("5", end=" ")

def m():
    print("6", end=" ")

def z():
    print("7", end=" ")
    m()

print("8", end=" ")
m()
z()
print("9", end=" ")
`,
          reponse: "5 8 6 7 6 9",
          explication: l(
            "1. Ligne 1 : affiche `5`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `8`.",
            "4. `m()` affiche `6` ; `z()` affiche `7`, puis appelle `m()` qui affiche `6`.",
            "5. Ordre des appels ici : `m()` puis `z()`. Après eux, affiche `9`.",
            "6. Affichage : `5 8 6 7 6 9`.",
          ),
        },
        {
          code: `
print("A", end=" ")

def m():
    print("B", end=" ")

def z():
    print("C", end=" ")
    m()

print("D", end=" ")
z()
m()
print("E", end=" ")
`,
          reponse: "A D C B B E",
          explication: l(
            "1. Ligne 1 : affiche `A`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `D`.",
            "4. `m()` affiche `B` ; `z()` affiche `C`, puis appelle `m()` qui affiche `B`.",
            "5. Ordre des appels ici : `z()` puis `m()`. Après eux, affiche `E`.",
            "6. Affichage : `A D C B B E`.",
          ),
        },
        {
          code: `
print("un", end=" ")

def m():
    print("deux", end=" ")

def z():
    print("trois", end=" ")
    m()

print("zero", end=" ")
m()
z()
print("fin", end=" ")
`,
          reponse: "un zero deux trois deux fin",
          explication: l(
            "1. Ligne 1 : affiche `un`.",
            "2. Les deux fonctions sont **définies**, mais rien n'y est exécuté pour l'instant.",
            "3. Affiche `zero`.",
            "4. `m()` affiche `deux` ; `z()` affiche `trois`, puis appelle `m()` qui affiche `deux`.",
            "5. Ordre des appels ici : `m()` puis `z()`. Après eux, affiche `fin`.",
            "6. Affichage : `un zero deux trois deux fin`.",
          ),
        },
      ],
    },
    {
      id: "parametres-defaut-nommes",
      notion: "Paramètres par défaut et arguments nommés",
      lien: "?onglet=parametres",
      justification: l(
        "Vérifie que vous savez quelle valeur reçoit chaque paramètre :",
        "",
        "- un argument passé remplace la valeur par défaut ;",
        "- un paramètre omis garde sa valeur par défaut ;",
        "- un argument nommé (`y=2`) cible un paramètre précis, peu importe sa position.",
        "",
        "Vérifie aussi que chaque appel exécute **tout** le corps de la fonction (le `print` aussi).",
      ),
      variantes: [
        {
          code: `
print("a", end=" ")

def m(x = 5, y = 10):
    print("b", end=" ")
    return x * y

resultat = m(10,10)
print(resultat, end=" ")
print(m(), end=" ")
print(m(30), end=" ")
print(m(y = 2), end=" ")
`,
          reponse: "a b 100 b 50 b 300 b 10",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(10, 10)` affiche `b` et retourne 10 × 10 = `100`, qui est affiché ensuite.",
            "3. `m()` : `x` et `y` gardent leurs valeurs par défaut. Affiche `b`, puis le retour 5 × 10 = `50`.",
            "4. `m(30)` : `x = 30`, `y = 10`. Affiche `b`, puis `300`.",
            "5. `m(y = 2)` : `x = 5` (défaut), `y = 2`. Affiche `b`, puis `10`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord, puis `print` affiche ce qu'elle retourne.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 2, y = 10):
    print("b", end=" ")
    return x * y

resultat = m(3,3)
print(resultat, end=" ")
print(m(), end=" ")
print(m(7), end=" ")
print(m(y = 4), end=" ")
`,
          reponse: "a b 9 b 20 b 70 b 8",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(3, 3)` affiche `b` et retourne 3 × 3 = `9`.",
            "3. `m()` : valeurs par défaut → `b`, puis 2 × 10 = `20`.",
            "4. `m(7)` : `x = 7`, `y = 10` → `b`, puis `70`.",
            "5. `m(y = 4)` : `x = 2`, `y = 4` → `b`, puis `8`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 9 b 20 b 70 b 8`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 4, y = 5):
    print("b", end=" ")
    return x * y

resultat = m(2,8)
print(resultat, end=" ")
print(m(), end=" ")
print(m(10), end=" ")
print(m(y = 3), end=" ")
`,
          reponse: "a b 16 b 20 b 50 b 12",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(2, 8)` affiche `b` et retourne 2 × 8 = `16`.",
            "3. `m()` : valeurs par défaut → `b`, puis 4 × 5 = `20`.",
            "4. `m(10)` : `x = 10`, `y = 5` → `b`, puis `50`.",
            "5. `m(y = 3)` : `x = 4`, `y = 3` → `b`, puis `12`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 16 b 20 b 50 b 12`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 3, y = 10):
    print("b", end=" ")
    return x * y

resultat = m(5,5)
print(resultat, end=" ")
print(m(), end=" ")
print(m(6), end=" ")
print(m(y = 2), end=" ")
`,
          reponse: "a b 25 b 30 b 60 b 6",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(5, 5)` affiche `b` et retourne 5 × 5 = `25`.",
            "3. `m()` : valeurs par défaut → `b`, puis 3 × 10 = `30`.",
            "4. `m(6)` : `x = 6`, `y = 10` → `b`, puis `60`.",
            "5. `m(y = 2)` : `x = 3`, `y = 2` → `b`, puis `6`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 25 b 30 b 60 b 6`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 10, y = 2):
    print("b", end=" ")
    return x * y

resultat = m(4,4)
print(resultat, end=" ")
print(m(), end=" ")
print(m(20), end=" ")
print(m(y = 5), end=" ")
`,
          reponse: "a b 16 b 20 b 40 b 50",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(4, 4)` affiche `b` et retourne 4 × 4 = `16`.",
            "3. `m()` : valeurs par défaut → `b`, puis 10 × 2 = `20`.",
            "4. `m(20)` : `x = 20`, `y = 2` → `b`, puis `40`.",
            "5. `m(y = 5)` : `x = 10`, `y = 5` → `b`, puis `50`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 16 b 20 b 40 b 50`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 5, y = 4):
    print("b", end=" ")
    return x * y

resultat = m(6,2)
print(resultat, end=" ")
print(m(), end=" ")
print(m(3), end=" ")
print(m(y = 10), end=" ")
`,
          reponse: "a b 12 b 20 b 12 b 50",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(6, 2)` affiche `b` et retourne 6 × 2 = `12`.",
            "3. `m()` : valeurs par défaut → `b`, puis 5 × 4 = `20`.",
            "4. `m(3)` : `x = 3`, `y = 4` → `b`, puis `12`.",
            "5. `m(y = 10)` : `x = 5`, `y = 10` → `b`, puis `50`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 12 b 20 b 12 b 50`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 2, y = 3):
    print("b", end=" ")
    return x * y

resultat = m(10,5)
print(resultat, end=" ")
print(m(), end=" ")
print(m(7), end=" ")
print(m(y = 9), end=" ")
`,
          reponse: "a b 50 b 6 b 21 b 18",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(10, 5)` affiche `b` et retourne 10 × 5 = `50`.",
            "3. `m()` : valeurs par défaut → `b`, puis 2 × 3 = `6`.",
            "4. `m(7)` : `x = 7`, `y = 3` → `b`, puis `21`.",
            "5. `m(y = 9)` : `x = 2`, `y = 9` → `b`, puis `18`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 50 b 6 b 21 b 18`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 6, y = 10):
    print("b", end=" ")
    return x * y

resultat = m(2,2)
print(resultat, end=" ")
print(m(), end=" ")
print(m(8), end=" ")
print(m(y = 3), end=" ")
`,
          reponse: "a b 4 b 60 b 80 b 18",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(2, 2)` affiche `b` et retourne 2 × 2 = `4`.",
            "3. `m()` : valeurs par défaut → `b`, puis 6 × 10 = `60`.",
            "4. `m(8)` : `x = 8`, `y = 10` → `b`, puis `80`.",
            "5. `m(y = 3)` : `x = 6`, `y = 3` → `b`, puis `18`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 4 b 60 b 80 b 18`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 7, y = 2):
    print("b", end=" ")
    return x * y

resultat = m(3,5)
print(resultat, end=" ")
print(m(), end=" ")
print(m(10), end=" ")
print(m(y = 4), end=" ")
`,
          reponse: "a b 15 b 14 b 20 b 28",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(3, 5)` affiche `b` et retourne 3 × 5 = `15`.",
            "3. `m()` : valeurs par défaut → `b`, puis 7 × 2 = `14`.",
            "4. `m(10)` : `x = 10`, `y = 2` → `b`, puis `20`.",
            "5. `m(y = 4)` : `x = 7`, `y = 4` → `b`, puis `28`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 15 b 14 b 20 b 28`.",
          ),
        },
        {
          code: `
print("a", end=" ")

def m(x = 4, y = 10):
    print("b", end=" ")
    return x * y

resultat = m(8,2)
print(resultat, end=" ")
print(m(), end=" ")
print(m(5), end=" ")
print(m(y = 6), end=" ")
`,
          reponse: "a b 16 b 40 b 50 b 24",
          explication: l(
            "1. Affiche `a`.",
            "2. `m(8, 2)` affiche `b` et retourne 8 × 2 = `16`.",
            "3. `m()` : valeurs par défaut → `b`, puis 4 × 10 = `40`.",
            "4. `m(5)` : `x = 5`, `y = 10` → `b`, puis `50`.",
            "5. `m(y = 6)` : `x = 4`, `y = 6` → `b`, puis `24`.",
            "6. Le `b` s'affiche **avant** chaque résultat : la fonction s'exécute d'abord.",
            "7. Affichage : `a b 16 b 40 b 50 b 24`.",
          ),
        },
      ],
    },
    {
      id: "parametres-position",
      notion: "Ordre des arguments, défaut et nommés",
      lien: "?onglet=parametres",
      justification: l(
        "Vérifie que les arguments sont associés aux paramètres **dans l'ordre**, que les paramètres omis",
        "prennent leur valeur par défaut, et qu'un argument nommé peut sauter un paramètre (`d=\"x\"` sans donner `c`).",
      ),
      variantes: [
        {
          code: `
def m(a, b, c="z", d="y"):
    print(f"{a} {c} {d}", end=" ")

m(1,2,3,4)
m("a", 2)
m("a", "b", d="x")
`,
          reponse: "1 3 4 a z y a z x",
          explication: l(
            "1. `m(1, 2, 3, 4)` : `a=1`, `b=2`, `c=3`, `d=4` → affiche `1 3 4` (`b` n'est pas affiché).",
            "2. `m(\"a\", 2)` : `c` et `d` gardent leurs valeurs par défaut → `a z y`.",
            "3. `m(\"a\", \"b\", d=\"x\")` : `c` garde `\"z\"`, `d` reçoit `\"x\"` → `a z x`.",
            "4. Affichage : `1 3 4 a z y a z x`.",
          ),
        },
        {
          code: `
def m(a, b, c="k", d="j"):
    print(f"{a} {c} {d}", end=" ")

m(5,6,7,8)
m("b", 3)
m("c", "d", d="m")
`,
          reponse: "5 7 8 b k j c k m",
          explication: l(
            "1. `m(5, 6, 7, 8)` : les arguments vont dans l'ordre → `5 7 8` (`b` n'est pas affiché).",
            "2. `m(\"b\", 3)` : `c` et `d` gardent leurs valeurs par défaut → `b k j`.",
            "3. `m(\"c\", \"d\", d=\"m\")` : `c` garde `\"k\"`, `d` reçoit `\"m\"` → `c k m`.",
            "4. Affichage : `5 7 8 b k j c k m`.",
          ),
        },
        {
          code: `
def m(a, b, c="x", d="w"):
    print(f"{a} {c} {d}", end=" ")

m(9,8,7,6)
m("k", 1)
m("m", "n", d="p")
`,
          reponse: "9 7 6 k x w m x p",
          explication: l(
            "1. `m(9, 8, 7, 6)` : les arguments vont dans l'ordre → `9 7 6` (`b` n'est pas affiché).",
            "2. `m(\"k\", 1)` : `c` et `d` gardent leurs valeurs par défaut → `k x w`.",
            "3. `m(\"m\", \"n\", d=\"p\")` : `c` garde `\"x\"`, `d` reçoit `\"p\"` → `m x p`.",
            "4. Affichage : `9 7 6 k x w m x p`.",
          ),
        },
        {
          code: `
def m(a, b, c="n", d="m"):
    print(f"{a} {c} {d}", end=" ")

m(2,4,6,8)
m("z", 5)
m("y", "x", d="r")
`,
          reponse: "2 6 8 z n m y n r",
          explication: l(
            "1. `m(2, 4, 6, 8)` : les arguments vont dans l'ordre → `2 6 8` (`b` n'est pas affiché).",
            "2. `m(\"z\", 5)` : `c` et `d` gardent leurs valeurs par défaut → `z n m`.",
            "3. `m(\"y\", \"x\", d=\"r\")` : `c` garde `\"n\"`, `d` reçoit `\"r\"` → `y n r`.",
            "4. Affichage : `2 6 8 z n m y n r`.",
          ),
        },
        {
          code: `
def m(a, b, c="r", d="s"):
    print(f"{a} {c} {d}", end=" ")

m(1,3,5,7)
m("d", 9)
m("e", "f", d="t")
`,
          reponse: "1 5 7 d r s e r t",
          explication: l(
            "1. `m(1, 3, 5, 7)` : les arguments vont dans l'ordre → `1 5 7` (`b` n'est pas affiché).",
            "2. `m(\"d\", 9)` : `c` et `d` gardent leurs valeurs par défaut → `d r s`.",
            "3. `m(\"e\", \"f\", d=\"t\")` : `c` garde `\"r\"`, `d` reçoit `\"t\"` → `e r t`.",
            "4. Affichage : `1 5 7 d r s e r t`.",
          ),
        },
        {
          code: `
def m(a, b, c="u", d="v"):
    print(f"{a} {c} {d}", end=" ")

m(4,3,2,1)
m("g", 7)
m("h", "i", d="w")
`,
          reponse: "4 2 1 g u v h u w",
          explication: l(
            "1. `m(4, 3, 2, 1)` : les arguments vont dans l'ordre → `4 2 1` (`b` n'est pas affiché).",
            "2. `m(\"g\", 7)` : `c` et `d` gardent leurs valeurs par défaut → `g u v`.",
            "3. `m(\"h\", \"i\", d=\"w\")` : `c` garde `\"u\"`, `d` reçoit `\"w\"` → `h u w`.",
            "4. Affichage : `4 2 1 g u v h u w`.",
          ),
        },
        {
          code: `
def m(a, b, c="p", d="q"):
    print(f"{a} {c} {d}", end=" ")

m(10,20,30,40)
m("a", 2)
m("b", "c", d="s")
`,
          reponse: "10 30 40 a p q b p s",
          explication: l(
            "1. `m(10, 20, 30, 40)` : les arguments vont dans l'ordre → `10 30 40` (`b` n'est pas affiché).",
            "2. `m(\"a\", 2)` : `c` et `d` gardent leurs valeurs par défaut → `a p q`.",
            "3. `m(\"b\", \"c\", d=\"s\")` : `c` garde `\"p\"`, `d` reçoit `\"s\"` → `b p s`.",
            "4. Affichage : `10 30 40 a p q b p s`.",
          ),
        },
        {
          code: `
def m(a, b, c="s", d="t"):
    print(f"{a} {c} {d}", end=" ")

m(3,6,9,12)
m("x", 4)
m("w", "v", d="u")
`,
          reponse: "3 9 12 x s t w s u",
          explication: l(
            "1. `m(3, 6, 9, 12)` : les arguments vont dans l'ordre → `3 9 12` (`b` n'est pas affiché).",
            "2. `m(\"x\", 4)` : `c` et `d` gardent leurs valeurs par défaut → `x s t`.",
            "3. `m(\"w\", \"v\", d=\"u\")` : `c` garde `\"s\"`, `d` reçoit `\"u\"` → `w s u`.",
            "4. Affichage : `3 9 12 x s t w s u`.",
          ),
        },
        {
          code: `
def m(a, b, c="e", d="f"):
    print(f"{a} {c} {d}", end=" ")

m(8,6,4,2)
m("j", 8)
m("k", "l", d="g")
`,
          reponse: "8 4 2 j e f k e g",
          explication: l(
            "1. `m(8, 6, 4, 2)` : les arguments vont dans l'ordre → `8 4 2` (`b` n'est pas affiché).",
            "2. `m(\"j\", 8)` : `c` et `d` gardent leurs valeurs par défaut → `j e f`.",
            "3. `m(\"k\", \"l\", d=\"g\")` : `c` garde `\"e\"`, `d` reçoit `\"g\"` → `k e g`.",
            "4. Affichage : `8 4 2 j e f k e g`.",
          ),
        },
        {
          code: `
def m(a, b, c="h", d="i"):
    print(f"{a} {c} {d}", end=" ")

m(7,1,8,2)
m("t", 6)
m("r", "s", d="o")
`,
          reponse: "7 8 2 t h i r h o",
          explication: l(
            "1. `m(7, 1, 8, 2)` : les arguments vont dans l'ordre → `7 8 2` (`b` n'est pas affiché).",
            "2. `m(\"t\", 6)` : `c` et `d` gardent leurs valeurs par défaut → `t h i`.",
            "3. `m(\"r\", \"s\", d=\"o\")` : `c` garde `\"h\"`, `d` reçoit `\"o\"` → `r h o`.",
            "4. Affichage : `7 8 2 t h i r h o`.",
          ),
        },
      ],
    },
    {
      id: "retour-none",
      notion: "Fonction sans return : None",
      lien: "?onglet=retour",
      justification: l(
        "Vérifie que vous savez qu'une fonction **sans `return`** retourne `None`, même si elle fait un calcul.",
        "",
        "Calculer `a * b` dans la fonction ne suffit pas : sans `return`, le résultat est perdu.",
      ),
      variantes: [
        {
          code: `
def m(a, b):
    a * b

resultat = m(5,2)
print(resultat, end=" ")
`,
          reponse: "None",
          explication: l(
            "1. `m(5, 2)` calcule `5 * 2`, mais ce résultat n'est ni conservé, ni retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Affichage : `None`.",
          ),
        },
        {
          code: `
def m(a, b):
    a + b

resultat = m(4,3)
print(resultat, end=" ")
print(4 + 3)
`,
          reponse: "None 7",
          explication: l(
            "1. `m(4, 3)` calcule `4 + 3`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `7`.",
            "4. Affichage : `None 7`.",
          ),
        },
        {
          code: `
def m(a, b):
    a * b

resultat = m(6,3)
print(resultat, end=" ")
print(6 * 3)
`,
          reponse: "None 18",
          explication: l(
            "1. `m(6, 3)` calcule `6 * 3`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `18`.",
            "4. Affichage : `None 18`.",
          ),
        },
        {
          code: `
def calcul(a, b):
    a * b

resultat = calcul(2,8)
print(resultat, end=" ")
print(2 * 8)
`,
          reponse: "None 16",
          explication: l(
            "1. `calcul(2, 8)` calcule `2 * 8`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `16`.",
            "4. Affichage : `None 16`.",
          ),
        },
        {
          code: `
def f(a, b):
    a - b

resultat = f(9,4)
print(resultat, end=" ")
print(9 - 4)
`,
          reponse: "None 5",
          explication: l(
            "1. `f(9, 4)` calcule `9 - 4`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `5`.",
            "4. Affichage : `None 5`.",
          ),
        },
        {
          code: `
def somme(a, b):
    a + b

resultat = somme(7,8)
print(resultat, end=" ")
print(7 + 8)
`,
          reponse: "None 15",
          explication: l(
            "1. `somme(7, 8)` calcule `7 + 8`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `15`.",
            "4. Affichage : `None 15`.",
          ),
        },
        {
          code: `
def produit(a, b):
    a * b

resultat = produit(4,4)
print(resultat, end=" ")
print(4 * 4)
`,
          reponse: "None 16",
          explication: l(
            "1. `produit(4, 4)` calcule `4 * 4`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `16`.",
            "4. Affichage : `None 16`.",
          ),
        },
        {
          code: `
def m(a, b):
    a - b

resultat = m(12,5)
print(resultat, end=" ")
print(12 - 5)
`,
          reponse: "None 7",
          explication: l(
            "1. `m(12, 5)` calcule `12 - 5`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `7`.",
            "4. Affichage : `None 7`.",
          ),
        },
        {
          code: `
def g(a, b):
    a + b

resultat = g(10,20)
print(resultat, end=" ")
print(10 + 20)
`,
          reponse: "None 30",
          explication: l(
            "1. `g(10, 20)` calcule `10 + 20`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `30`.",
            "4. Affichage : `None 30`.",
          ),
        },
        {
          code: `
def m(a, b):
    a * b

resultat = m(7,3)
print(resultat, end=" ")
print(7 * 3)
`,
          reponse: "None 21",
          explication: l(
            "1. `m(7, 3)` calcule `7 * 3`, mais ce résultat n'est pas retourné.",
            "2. Sans `return`, la fonction retourne `None`.",
            "3. Le deuxième `print`, lui, affiche directement le calcul : `21`.",
            "4. Affichage : `None 21`.",
          ),
        },
      ],
    },
    {
      id: "retour-none-min-max",
      notion: "Expression calculée mais non retournée",
      lien: "?onglet=retour",
      justification: l(
        "Même piège que la question précédente, avec des fonctions prédéfinies : `min()` et `max()` retournent",
        "une valeur, mais si la fonction `m` ne la **retourne** pas à son tour, l'appel `m(...)` vaut `None`.",
      ),
      variantes: [
        {
          code: `
def m(a, b, c):
    min(a, b) + max(b,c)

print(m(1,2,3))
`,
          reponse: "None",
          explication: l(
            "1. Dans `m(1, 2, 3)`, `min(1, 2) + max(2, 3)` vaut 1 + 3 = 4…",
            "2. … mais il n'y a pas de `return` : la valeur `4` est perdue.",
            "3. `m(1, 2, 3)` retourne donc `None`. Affichage : `None`.",
          ),
        },
        {
          code: `
def m(a, b, c):
    min(a, b) + max(b,c)

print(m(2,5,8), end=" ")
print(min(2,5) + max(5,8))
`,
          reponse: "None 10",
          explication: l(
            "1. La fonction calcule `min(2, 5) + max(5, 8)`, mais il n'y a pas de `return`.",
            "2. `m(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 2 + 8 = `10`.",
            "4. Affichage : `None 10`.",
          ),
        },
        {
          code: `
def m(a, b, c):
    max(a, b) + min(b,c)

print(m(4,6,9), end=" ")
print(max(4,6) + min(6,9))
`,
          reponse: "None 12",
          explication: l(
            "1. La fonction calcule `max(4, 6) + min(6, 9)`, mais il n'y a pas de `return`.",
            "2. `m(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 6 + 6 = `12`.",
            "4. Affichage : `None 12`.",
          ),
        },
        {
          code: `
def m(a, b, c):
    min(a, b) * max(b,c)

print(m(3,4,5), end=" ")
print(min(3,4) * max(4,5))
`,
          reponse: "None 15",
          explication: l(
            "1. La fonction calcule `min(3, 4) * max(4, 5)`, mais il n'y a pas de `return`.",
            "2. `m(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 3 * 5 = `15`.",
            "4. Affichage : `None 15`.",
          ),
        },
        {
          code: `
def calc(a, b, c):
    max(a, b) - max(b,c)

print(calc(9,2,1), end=" ")
print(max(9,2) - max(2,1))
`,
          reponse: "None 7",
          explication: l(
            "1. La fonction calcule `max(9, 2) - max(2, 1)`, mais il n'y a pas de `return`.",
            "2. `calc(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 9 - 2 = `7`.",
            "4. Affichage : `None 7`.",
          ),
        },
        {
          code: `
def m(a, b, c):
    min(a, b) + min(b,c)

print(m(7,3,5), end=" ")
print(min(7,3) + min(3,5))
`,
          reponse: "None 6",
          explication: l(
            "1. La fonction calcule `min(7, 3) + min(3, 5)`, mais il n'y a pas de `return`.",
            "2. `m(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 3 + 3 = `6`.",
            "4. Affichage : `None 6`.",
          ),
        },
        {
          code: `
def m(a, b, c):
    max(a, b) * max(b,c)

print(m(2,3,4), end=" ")
print(max(2,3) * max(3,4))
`,
          reponse: "None 12",
          explication: l(
            "1. La fonction calcule `max(2, 3) * max(3, 4)`, mais il n'y a pas de `return`.",
            "2. `m(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 3 * 4 = `12`.",
            "4. Affichage : `None 12`.",
          ),
        },
        {
          code: `
def f(a, b, c):
    min(a, b) + max(b,c)

print(f(10,4,6), end=" ")
print(min(10,4) + max(4,6))
`,
          reponse: "None 10",
          explication: l(
            "1. La fonction calcule `min(10, 4) + max(4, 6)`, mais il n'y a pas de `return`.",
            "2. `f(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 4 + 6 = `10`.",
            "4. Affichage : `None 10`.",
          ),
        },
        {
          code: `
def m(a, b, c):
    max(a, b) - min(b,c)

print(m(8,5,2), end=" ")
print(max(8,5) - min(5,2))
`,
          reponse: "None 6",
          explication: l(
            "1. La fonction calcule `max(8, 5) - min(5, 2)`, mais il n'y a pas de `return`.",
            "2. `m(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 8 - 2 = `6`.",
            "4. Affichage : `None 6`.",
          ),
        },
        {
          code: `
def m(a, b, c):
    min(a, b) * max(b,c)

print(m(5,6,2), end=" ")
print(min(5,6) * max(6,2))
`,
          reponse: "None 30",
          explication: l(
            "1. La fonction calcule `min(5, 6) * max(6, 2)`, mais il n'y a pas de `return`.",
            "2. `m(...)` vaut donc `None`.",
            "3. Le deuxième `print` affiche le calcul lui-même : 5 * 6 = `30`.",
            "4. Affichage : `None 30`.",
          ),
        },
      ],
    },
    {
      id: "composition-fonctions",
      notion: "Utiliser la valeur de retour d'une fonction dans une autre",
      lien: "?onglet=retour",
      justification: l(
        "Vérifie que vous savez suivre des fonctions qui s'appellent entre elles : la valeur **retournée** par",
        "une fonction peut être stockée, puis passée en argument à une autre fonction.",
      ),
      variantes: [
        {
          code: `
def m1(x, y):
    return x + y

def m2(x, y):
    return x * y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(2, 3, 4)
print(valeur)
`,
          reponse: "20",
          explication: l(
            "1. `c(2, 3, 4)` : `a=2`, `b=3`, `c=4`.",
            "2. `r1 = m1(2, 3)` → 2 + 3 = `5`.",
            "3. `r2 = m2(5, 4)` → 5 × 4 = `20`.",
            "4. `c` retourne `20`. Affichage : `20`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x + y

def m2(x, y):
    return x * y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(1, 4, 3)
print(valeur)
`,
          reponse: "15",
          explication: l(
            "1. `c(1, 4, 3)` : `a=1`, `b=4`, `c=3`.",
            "2. `r1 = m1(1, 4)` → 1 + 4 = `5`.",
            "3. `r2 = m2(r1, 3)` → 5 * 3 = `15`, la valeur retournée.",
            "4. Affichage : `15`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x + y

def m2(x, y):
    return x * y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(5, 5, 2)
print(valeur)
`,
          reponse: "20",
          explication: l(
            "1. `c(5, 5, 2)` : `a=5`, `b=5`, `c=2`.",
            "2. `r1 = m1(5, 5)` → 5 + 5 = `10`.",
            "3. `r2 = m2(r1, 2)` → 10 * 2 = `20`, la valeur retournée.",
            "4. Affichage : `20`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x * y

def m2(x, y):
    return x + y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(3, 4, 5)
print(valeur)
`,
          reponse: "17",
          explication: l(
            "1. `c(3, 4, 5)` : `a=3`, `b=4`, `c=5`.",
            "2. `r1 = m1(3, 4)` → 3 * 4 = `12`.",
            "3. `r2 = m2(r1, 5)` → 12 + 5 = `17`, la valeur retournée.",
            "4. Affichage : `17`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x - y

def m2(x, y):
    return x * y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(10, 4, 3)
print(valeur)
`,
          reponse: "18",
          explication: l(
            "1. `c(10, 4, 3)` : `a=10`, `b=4`, `c=3`.",
            "2. `r1 = m1(10, 4)` → 10 - 4 = `6`.",
            "3. `r2 = m2(r1, 3)` → 6 * 3 = `18`, la valeur retournée.",
            "4. Affichage : `18`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x * y

def m2(x, y):
    return x - y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(5, 4, 8)
print(valeur)
`,
          reponse: "12",
          explication: l(
            "1. `c(5, 4, 8)` : `a=5`, `b=4`, `c=8`.",
            "2. `r1 = m1(5, 4)` → 5 * 4 = `20`.",
            "3. `r2 = m2(r1, 8)` → 20 - 8 = `12`, la valeur retournée.",
            "4. Affichage : `12`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x + y

def m2(x, y):
    return x - y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(9, 9, 6)
print(valeur)
`,
          reponse: "12",
          explication: l(
            "1. `c(9, 9, 6)` : `a=9`, `b=9`, `c=6`.",
            "2. `r1 = m1(9, 9)` → 9 + 9 = `18`.",
            "3. `r2 = m2(r1, 6)` → 18 - 6 = `12`, la valeur retournée.",
            "4. Affichage : `12`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x - y

def m2(x, y):
    return x + y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(20, 5, 10)
print(valeur)
`,
          reponse: "25",
          explication: l(
            "1. `c(20, 5, 10)` : `a=20`, `b=5`, `c=10`.",
            "2. `r1 = m1(20, 5)` → 20 - 5 = `15`.",
            "3. `r2 = m2(r1, 10)` → 15 + 10 = `25`, la valeur retournée.",
            "4. Affichage : `25`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x * y

def m2(x, y):
    return x + y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(6, 6, 4)
print(valeur)
`,
          reponse: "40",
          explication: l(
            "1. `c(6, 6, 4)` : `a=6`, `b=6`, `c=4`.",
            "2. `r1 = m1(6, 6)` → 6 * 6 = `36`.",
            "3. `r2 = m2(r1, 4)` → 36 + 4 = `40`, la valeur retournée.",
            "4. Affichage : `40`.",
          ),
        },
        {
          code: `
def m1(x, y):
    return x + y

def m2(x, y):
    return x * y

def c(a, b, c):
    r1 = m1(a, b)
    r2 = m2(r1, c)
    return r2

valeur = c(7, 3, 5)
print(valeur)
`,
          reponse: "50",
          explication: l(
            "1. `c(7, 3, 5)` : `a=7`, `b=3`, `c=5`.",
            "2. `r1 = m1(7, 3)` → 7 + 3 = `10`.",
            "3. `r2 = m2(r1, 5)` → 10 * 5 = `50`, la valeur retournée.",
            "4. Affichage : `50`.",
          ),
        },
      ],
    },
    {
      id: "fonction-listes",
      notion: "Appeler une fonction avec des éléments de listes",
      lien: "?onglet=parametres",
      justification: l(
        "Vérifie que vous savez qu'un argument peut être n'importe quelle expression, par exemple `l1[0]` :",
        "elle est évaluée **avant** l'appel, et c'est sa valeur que reçoit le paramètre.",
      ),
      variantes: [
        {
          code: `
def m(x, y):
    r = x * y
    return r

l1 = [1, 2]
l2 = [2, 3]

print(m(l1[0], l2[0]), end=" ")
print(m(l1[1], l2[1]), end=" ")
`,
          reponse: "2 6",
          explication: l(
            "1. `m(l1[0], l2[0])` → `m(1, 2)` → 1 × 2 = `2`.",
            "2. `m(l1[1], l2[1])` → `m(2, 3)` → 2 × 3 = `6`.",
            "3. Affichage : `2 6`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x * y
    return r

l1 = [3, 4]
l2 = [5, 2]

print(m(l1[0], l2[0]), end=" ")
print(m(l1[1], l2[1]), end=" ")
`,
          reponse: "15 8",
          explication: l(
            "1. `l1 = [3, 4]` et `l2 = [5, 2]`.",
            "2. Premier appel : `m(3, 5)` → `15`.",
            "3. Deuxième appel : `m(4, 2)` → `8`.",
            "4. Affichage : `15 8`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x + y
    return r

l1 = [6, 2]
l2 = [3, 9]

print(m(l1[0], l2[0]), end=" ")
print(m(l1[1], l2[1]), end=" ")
`,
          reponse: "9 11",
          explication: l(
            "1. `l1 = [6, 2]` et `l2 = [3, 9]`.",
            "2. Premier appel : `m(6, 3)` → `9`.",
            "3. Deuxième appel : `m(2, 9)` → `11`.",
            "4. Affichage : `9 11`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x * y
    return r

l1 = [2, 5]
l2 = [4, 3]

print(m(l1[1], l2[1]), end=" ")
print(m(l1[0], l2[0]), end=" ")
`,
          reponse: "15 8",
          explication: l(
            "1. `l1 = [2, 5]` et `l2 = [4, 3]`.",
            "2. Premier appel : `m(5, 3)` → `15`.",
            "3. Deuxième appel : `m(2, 4)` → `8`.",
            "4. Affichage : `15 8`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x - y
    return r

l1 = [10, 8]
l2 = [3, 5]

print(m(l1[0], l2[0]), end=" ")
print(m(l1[1], l2[1]), end=" ")
`,
          reponse: "7 3",
          explication: l(
            "1. `l1 = [10, 8]` et `l2 = [3, 5]`.",
            "2. Premier appel : `m(10, 3)` → `7`.",
            "3. Deuxième appel : `m(8, 5)` → `3`.",
            "4. Affichage : `7 3`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x + y
    return r

l1 = [7, 4]
l2 = [1, 6]

print(m(l1[0], l2[1]), end=" ")
print(m(l1[1], l2[0]), end=" ")
`,
          reponse: "13 5",
          explication: l(
            "1. `l1 = [7, 4]` et `l2 = [1, 6]`.",
            "2. Premier appel : `m(7, 6)` → `13`.",
            "3. Deuxième appel : `m(4, 1)` → `5`.",
            "4. Affichage : `13 5`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x * y
    return r

l1 = [5, 6]
l2 = [2, 4]

print(m(l1[0], l2[1]), end=" ")
print(m(l1[1], l2[0]), end=" ")
`,
          reponse: "20 12",
          explication: l(
            "1. `l1 = [5, 6]` et `l2 = [2, 4]`.",
            "2. Premier appel : `m(5, 4)` → `20`.",
            "3. Deuxième appel : `m(6, 2)` → `12`.",
            "4. Affichage : `20 12`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x * y
    return r

l1 = [3, 7]
l2 = [3, 1]

print(m(l1[1], l2[0]), end=" ")
print(m(l1[0], l2[1]), end=" ")
`,
          reponse: "21 3",
          explication: l(
            "1. `l1 = [3, 7]` et `l2 = [3, 1]`.",
            "2. Premier appel : `m(7, 3)` → `21`.",
            "3. Deuxième appel : `m(3, 1)` → `3`.",
            "4. Affichage : `21 3`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x + y
    return r

l1 = [12, 15]
l2 = [4, 5]

print(m(l1[1], l2[1]), end=" ")
print(m(l1[0], l2[0]), end=" ")
`,
          reponse: "20 16",
          explication: l(
            "1. `l1 = [12, 15]` et `l2 = [4, 5]`.",
            "2. Premier appel : `m(15, 5)` → `20`.",
            "3. Deuxième appel : `m(12, 4)` → `16`.",
            "4. Affichage : `20 16`.",
          ),
        },
        {
          code: `
def m(x, y):
    r = x - y
    return r

l1 = [20, 30]
l2 = [5, 8]

print(m(l1[1], l2[0]), end=" ")
print(m(l1[0], l2[1]), end=" ")
`,
          reponse: "25 12",
          explication: l(
            "1. `l1 = [20, 30]` et `l2 = [5, 8]`.",
            "2. Premier appel : `m(30, 5)` → `25`.",
            "3. Deuxième appel : `m(20, 8)` → `12`.",
            "4. Affichage : `25 12`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Tuples
    {
      id: "tuples-liste-indices",
      notion: "Liste de tuples : double indice",
      lien: "?onglet=tuple",
      justification: l(
        "Vérifie que vous savez accéder à un élément d'un tuple placé dans une liste :",
        "le premier indice choisit le tuple, le deuxième choisit l'élément dans ce tuple.",
        "",
        "Les indices négatifs fonctionnent aussi : `points[-1]` est le dernier tuple.",
      ),
      variantes: [
        {
          code: `
points = [(1, 2, 3), (3, 4, 5), (5, 6, 7)]

print(points[0][0] + points[0][1], end=" ")
print(points[1][0] + points[1][1], end=" ")
print(points[-1][0] + points[-1][1], end=" ")
`,
          reponse: "3 7 11",
          explication: l(
            "1. `points[0]` → `(1, 2, 3)`, donc `points[0][0] + points[0][1]` → 1 + 2 = `3`.",
            "2. `points[1]` → `(3, 4, 5)` → 3 + 4 = `7`.",
            "3. `points[-1]` → le dernier tuple, `(5, 6, 7)` → 5 + 6 = `11`.",
            "4. Affichage : `3 7 11`.",
          ),
        },
        {
          code: `
points = [(2, 3, 4), (4, 5, 6), (6, 7, 8)]

print(points[0][0] + points[0][1], end=" ")
print(points[1][0] + points[1][1], end=" ")
print(points[-1][0] + points[-1][1], end=" ")
`,
          reponse: "5 9 13",
          explication: l(
            "1. `points[0]` → `(2, 3, 4)` : 2 + 3 = `5`.",
            "2. `points[1]` → `(4, 5, 6)` : 4 + 5 = `9`.",
            "3. `points[-1]` → le dernier tuple, `(6, 7, 8)` : 6 + 7 = `13`.",
            "4. Affichage : `5 9 13`.",
          ),
        },
        {
          code: `
points = [(1, 1, 2), (2, 2, 3), (3, 3, 4)]

print(points[0][0] + points[0][1], end=" ")
print(points[1][0] + points[1][1], end=" ")
print(points[-1][0] + points[-1][1], end=" ")
`,
          reponse: "2 4 6",
          explication: l(
            "1. `points[0]` → `(1, 1, 2)` : 1 + 1 = `2`.",
            "2. `points[1]` → `(2, 2, 3)` : 2 + 2 = `4`.",
            "3. `points[-1]` → le dernier tuple, `(3, 3, 4)` : 3 + 3 = `6`.",
            "4. Affichage : `2 4 6`.",
          ),
        },
        {
          code: `
points = [(5, 1, 2), (6, 2, 3), (7, 3, 4)]

print(points[0][0] + points[0][2], end=" ")
print(points[1][0] + points[1][2], end=" ")
print(points[-1][0] + points[-1][2], end=" ")
`,
          reponse: "7 9 11",
          explication: l(
            "1. `points[0]` → `(5, 1, 2)` : 5 + 2 = `7`.",
            "2. `points[1]` → `(6, 2, 3)` : 6 + 3 = `9`.",
            "3. `points[-1]` → le dernier tuple, `(7, 3, 4)` : 7 + 4 = `11`.",
            "4. Affichage : `7 9 11`.",
          ),
        },
        {
          code: `
points = [(10, 20, 30), (1, 2, 3), (4, 5, 6)]

print(points[0][0] + points[0][1], end=" ")
print(points[1][0] + points[1][1], end=" ")
print(points[-1][0] + points[-1][1], end=" ")
`,
          reponse: "30 3 9",
          explication: l(
            "1. `points[0]` → `(10, 20, 30)` : 10 + 20 = `30`.",
            "2. `points[1]` → `(1, 2, 3)` : 1 + 2 = `3`.",
            "3. `points[-1]` → le dernier tuple, `(4, 5, 6)` : 4 + 5 = `9`.",
            "4. Affichage : `30 3 9`.",
          ),
        },
        {
          code: `
points = [(3, 0, 1), (4, 2, 2), (8, 1, 1)]

print(points[0][1] + points[0][2], end=" ")
print(points[1][1] + points[1][2], end=" ")
print(points[-1][1] + points[-1][2], end=" ")
`,
          reponse: "1 4 2",
          explication: l(
            "1. `points[0]` → `(3, 0, 1)` : 0 + 1 = `1`.",
            "2. `points[1]` → `(4, 2, 2)` : 2 + 2 = `4`.",
            "3. `points[-1]` → le dernier tuple, `(8, 1, 1)` : 1 + 1 = `2`.",
            "4. Affichage : `1 4 2`.",
          ),
        },
        {
          code: `
points = [(2, 4, 6), (1, 3, 5), (7, 8, 9)]

print(points[0][0] + points[0][2], end=" ")
print(points[1][0] + points[1][2], end=" ")
print(points[-1][0] + points[-1][2], end=" ")
`,
          reponse: "8 6 16",
          explication: l(
            "1. `points[0]` → `(2, 4, 6)` : 2 + 6 = `8`.",
            "2. `points[1]` → `(1, 3, 5)` : 1 + 5 = `6`.",
            "3. `points[-1]` → le dernier tuple, `(7, 8, 9)` : 7 + 9 = `16`.",
            "4. Affichage : `8 6 16`.",
          ),
        },
        {
          code: `
points = [(9, 1, 0), (8, 2, 1), (7, 3, 2)]

print(points[0][0] + points[0][1], end=" ")
print(points[1][0] + points[1][1], end=" ")
print(points[-1][0] + points[-1][1], end=" ")
`,
          reponse: "10 10 10",
          explication: l(
            "1. `points[0]` → `(9, 1, 0)` : 9 + 1 = `10`.",
            "2. `points[1]` → `(8, 2, 1)` : 8 + 2 = `10`.",
            "3. `points[-1]` → le dernier tuple, `(7, 3, 2)` : 7 + 3 = `10`.",
            "4. Affichage : `10 10 10`.",
          ),
        },
        {
          code: `
points = [(4, 4, 1), (2, 6, 3), (5, 5, 5)]

print(points[0][1] + points[0][2], end=" ")
print(points[1][1] + points[1][2], end=" ")
print(points[-1][1] + points[-1][2], end=" ")
`,
          reponse: "5 9 10",
          explication: l(
            "1. `points[0]` → `(4, 4, 1)` : 4 + 1 = `5`.",
            "2. `points[1]` → `(2, 6, 3)` : 6 + 3 = `9`.",
            "3. `points[-1]` → le dernier tuple, `(5, 5, 5)` : 5 + 5 = `10`.",
            "4. Affichage : `5 9 10`.",
          ),
        },
        {
          code: `
points = [(6, 3, 1), (5, 2, 4), (1, 8, 2)]

print(points[0][0] + points[0][2], end=" ")
print(points[1][0] + points[1][2], end=" ")
print(points[-1][0] + points[-1][2], end=" ")
`,
          reponse: "7 9 3",
          explication: l(
            "1. `points[0]` → `(6, 3, 1)` : 6 + 1 = `7`.",
            "2. `points[1]` → `(5, 2, 4)` : 5 + 4 = `9`.",
            "3. `points[-1]` → le dernier tuple, `(1, 8, 2)` : 1 + 2 = `3`.",
            "4. Affichage : `7 9 3`.",
          ),
        },
      ],
    },
    {
      id: "tuple-indices-len",
      notion: "Indices et longueur d'un tuple",
      lien: "?onglet=tuple",
      justification: l(
        "Vérifie qu'un tuple s'utilise comme une liste pour **lire** ses éléments : indices (positifs et négatifs) et `len()`.",
      ),
      variantes: [
        {
          code: `
t = (3, 2, 1)

print(len(t), end=" ")
print(t[0] + t[2], end=" ")
print(t[-1], end=" ")
`,
          reponse: "3 4 1",
          explication: l(
            "1. `len(t)` → le tuple contient `3` éléments.",
            "2. `t[0] + t[2]` → 3 + 1 = `4`.",
            "3. `t[-1]` → le dernier élément, `1`.",
            "4. Affichage : `3 4 1`.",
          ),
        },
        {
          code: `
t = (4, 5, 6)

print(len(t), end=" ")
print(t[0] + t[2], end=" ")
print(t[-1], end=" ")
`,
          reponse: "3 10 6",
          explication: l(
            "1. `len(t)` → `3` éléments.",
            "2. `t[0] + t[2]` → 4 + 6 = `10`.",
            "3. `t[-1]` (on compte depuis la fin) → `6`.",
            "4. Affichage : `3 10 6`.",
          ),
        },
        {
          code: `
t = (7, 2, 1, 5)

print(len(t), end=" ")
print(t[0] + t[3], end=" ")
print(t[-1], end=" ")
`,
          reponse: "4 12 5",
          explication: l(
            "1. `len(t)` → `4` éléments.",
            "2. `t[0] + t[3]` → 7 + 5 = `12`.",
            "3. `t[-1]` (on compte depuis la fin) → `5`.",
            "4. Affichage : `4 12 5`.",
          ),
        },
        {
          code: `
t = (10, 20, 30)

print(len(t), end=" ")
print(t[1] + t[2], end=" ")
print(t[-3], end=" ")
`,
          reponse: "3 50 10",
          explication: l(
            "1. `len(t)` → `3` éléments.",
            "2. `t[1] + t[2]` → 20 + 30 = `50`.",
            "3. `t[-3]` (on compte depuis la fin) → `10`.",
            "4. Affichage : `3 50 10`.",
          ),
        },
        {
          code: `
t = (8, 6, 4, 2)

print(len(t), end=" ")
print(t[0] + t[1], end=" ")
print(t[-2], end=" ")
`,
          reponse: "4 14 4",
          explication: l(
            "1. `len(t)` → `4` éléments.",
            "2. `t[0] + t[1]` → 8 + 6 = `14`.",
            "3. `t[-2]` (on compte depuis la fin) → `4`.",
            "4. Affichage : `4 14 4`.",
          ),
        },
        {
          code: `
t = (1, 3, 5, 7, 9)

print(len(t), end=" ")
print(t[0] + t[4], end=" ")
print(t[-1], end=" ")
`,
          reponse: "5 10 9",
          explication: l(
            "1. `len(t)` → `5` éléments.",
            "2. `t[0] + t[4]` → 1 + 9 = `10`.",
            "3. `t[-1]` (on compte depuis la fin) → `9`.",
            "4. Affichage : `5 10 9`.",
          ),
        },
        {
          code: `
t = (9, 8, 7)

print(len(t), end=" ")
print(t[0] + t[1], end=" ")
print(t[-1], end=" ")
`,
          reponse: "3 17 7",
          explication: l(
            "1. `len(t)` → `3` éléments.",
            "2. `t[0] + t[1]` → 9 + 8 = `17`.",
            "3. `t[-1]` (on compte depuis la fin) → `7`.",
            "4. Affichage : `3 17 7`.",
          ),
        },
        {
          code: `
t = (2, 2, 6, 4)

print(len(t), end=" ")
print(t[1] + t[2], end=" ")
print(t[-4], end=" ")
`,
          reponse: "4 8 2",
          explication: l(
            "1. `len(t)` → `4` éléments.",
            "2. `t[1] + t[2]` → 2 + 6 = `8`.",
            "3. `t[-4]` (on compte depuis la fin) → `2`.",
            "4. Affichage : `4 8 2`.",
          ),
        },
        {
          code: `
t = (5, 0, 3)

print(len(t), end=" ")
print(t[0] + t[2], end=" ")
print(t[-2], end=" ")
`,
          reponse: "3 8 0",
          explication: l(
            "1. `len(t)` → `3` éléments.",
            "2. `t[0] + t[2]` → 5 + 3 = `8`.",
            "3. `t[-2]` (on compte depuis la fin) → `0`.",
            "4. Affichage : `3 8 0`.",
          ),
        },
        {
          code: `
t = (6, 1, 4, 3, 2)

print(len(t), end=" ")
print(t[2] + t[3], end=" ")
print(t[-1], end=" ")
`,
          reponse: "5 7 2",
          explication: l(
            "1. `len(t)` → `5` éléments.",
            "2. `t[2] + t[3]` → 4 + 3 = `7`.",
            "3. `t[-1]` (on compte depuis la fin) → `2`.",
            "4. Affichage : `5 7 2`.",
          ),
        },
      ],
    },
    {
      id: "tuple-deballage",
      notion: "Déballage d'un tuple et échange de variables",
      lien: "?onglet=tuple",
      justification: l(
        "Vérifie que vous savez **déballer** un tuple (`a, b, c = t` range les valeurs dans l'ordre) et",
        "échanger deux variables avec `a, c = c, a` (le côté droit est évalué en entier **avant** l'affectation).",
      ),
      variantes: [
        {
          code: `
t = (3, 2, 1)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, c = c, a
print(a, end=" ")
print(c, end=" ")
`,
          reponse: "3 3 1 3",
          explication: l(
            "1. Déballage : `a = 3`, `b = 2`, `c = 1`.",
            "2. Affiche `a` → `3`, puis `b + c` → 2 + 1 = `3`.",
            "3. `a, c = c, a` : le côté droit crée le tuple `(1, 3)`, puis `a = 1` et `c = 3`.",
            "4. Affiche `1`, puis `3`. Affichage : `3 3 1 3`.",
          ),
        },
        {
          code: `
t = (5, 4, 3)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, c = c, a
print(a, end=" ")
print(c, end=" ")
`,
          reponse: "5 7 3 5",
          explication: l(
            "1. Déballage : `a = 5`, `b = 4`, `c = 3`.",
            "2. Affiche `a` → `5`, puis `b + c` → `7`.",
            "3. `a, c = c, a` échange les deux valeurs : `a` devient `3` et `c` devient `5`.",
            "4. Affichage : `5 7 3 5`.",
          ),
        },
        {
          code: `
t = (1, 2, 3)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, b = b, a
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "1 5 2 1",
          explication: l(
            "1. Déballage : `a = 1`, `b = 2`, `c = 3`.",
            "2. Affiche `a` → `1`, puis `b + c` → `5`.",
            "3. `a, b = b, a` échange les deux valeurs : `a` devient `2` et `b` devient `1`.",
            "4. Affichage : `1 5 2 1`.",
          ),
        },
        {
          code: `
t = (7, 1, 2)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, c = c, a
print(a, end=" ")
print(c, end=" ")
`,
          reponse: "7 3 2 7",
          explication: l(
            "1. Déballage : `a = 7`, `b = 1`, `c = 2`.",
            "2. Affiche `a` → `7`, puis `b + c` → `3`.",
            "3. `a, c = c, a` échange les deux valeurs : `a` devient `2` et `c` devient `7`.",
            "4. Affichage : `7 3 2 7`.",
          ),
        },
        {
          code: `
t = (9, 5, 1)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

b, c = c, b
print(b, end=" ")
print(c, end=" ")
`,
          reponse: "9 6 1 5",
          explication: l(
            "1. Déballage : `a = 9`, `b = 5`, `c = 1`.",
            "2. Affiche `a` → `9`, puis `b + c` → `6`.",
            "3. `b, c = c, b` échange les deux valeurs : `b` devient `1` et `c` devient `5`.",
            "4. Affichage : `9 6 1 5`.",
          ),
        },
        {
          code: `
t = (4, 6, 8)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, b = b, a
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "4 14 6 4",
          explication: l(
            "1. Déballage : `a = 4`, `b = 6`, `c = 8`.",
            "2. Affiche `a` → `4`, puis `b + c` → `14`.",
            "3. `a, b = b, a` échange les deux valeurs : `a` devient `6` et `b` devient `4`.",
            "4. Affichage : `4 14 6 4`.",
          ),
        },
        {
          code: `
t = (2, 8, 5)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, c = c, a
print(a, end=" ")
print(c, end=" ")
`,
          reponse: "2 13 5 2",
          explication: l(
            "1. Déballage : `a = 2`, `b = 8`, `c = 5`.",
            "2. Affiche `a` → `2`, puis `b + c` → `13`.",
            "3. `a, c = c, a` échange les deux valeurs : `a` devient `5` et `c` devient `2`.",
            "4. Affichage : `2 13 5 2`.",
          ),
        },
        {
          code: `
t = (10, 20, 30)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

b, c = c, b
print(b, end=" ")
print(c, end=" ")
`,
          reponse: "10 50 30 20",
          explication: l(
            "1. Déballage : `a = 10`, `b = 20`, `c = 30`.",
            "2. Affiche `a` → `10`, puis `b + c` → `50`.",
            "3. `b, c = c, b` échange les deux valeurs : `b` devient `30` et `c` devient `20`.",
            "4. Affichage : `10 50 30 20`.",
          ),
        },
        {
          code: `
t = (6, 3, 9)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, b = b, a
print(a, end=" ")
print(b, end=" ")
`,
          reponse: "6 12 3 6",
          explication: l(
            "1. Déballage : `a = 6`, `b = 3`, `c = 9`.",
            "2. Affiche `a` → `6`, puis `b + c` → `12`.",
            "3. `a, b = b, a` échange les deux valeurs : `a` devient `3` et `b` devient `6`.",
            "4. Affichage : `6 12 3 6`.",
          ),
        },
        {
          code: `
t = (8, 2, 4)
a, b, c = t
print(a, end=" ")
print(b + c, end=" ")

a, c = c, a
print(a, end=" ")
print(c, end=" ")
`,
          reponse: "8 6 4 8",
          explication: l(
            "1. Déballage : `a = 8`, `b = 2`, `c = 4`.",
            "2. Affiche `a` → `8`, puis `b + c` → `6`.",
            "3. `a, c = c, a` échange les deux valeurs : `a` devient `4` et `c` devient `8`.",
            "4. Affichage : `8 6 4 8`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Ensembles (set)
    {
      id: "liste-vs-set",
      notion: "Liste ou ensemble (set) : doublons",
      lien: "?onglet=set",
      justification: l(
        "Vérifie les différences entre une liste et un ensemble :",
        "",
        "- une liste accepte les doublons, un ensemble **non** (`add` d'un élément déjà présent ne change rien) ;",
        "- `remove` retire l'élément dans les deux cas.",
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
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `[\"a\", \"b\", \"c\"]` → `append(\"a\")` → `[\"a\", \"b\", \"c\", \"a\"]` → `remove(\"b\")` → `[\"a\", \"c\", \"a\"]` : 3 éléments.",
            "2. Ensemble : `add(\"a\")` ne change rien (`\"a\"` y est déjà) → `remove(\"b\")` → `{\"a\", \"c\"}` : 2 éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
        {
          code: `
l1 = ["x", "y", "z"]
e1 = {"x", "y", "z"}
l1.append("x")
e1.add("x")
l1.remove("y")
e1.remove("y")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `append(\"x\")` ajoute toujours, même un doublon ; puis `remove(\"y\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"x\")` ne change rien (déjà présent) ; puis `remove` : `2` éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
        {
          code: `
l1 = ["a", "b", "c"]
e1 = {"a", "b", "c"}
l1.append("d")
e1.add("d")
l1.remove("a")
e1.remove("a")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 3",
          explication: l(
            "1. Liste : `append(\"d\")` ajoute toujours, même un doublon ; puis `remove(\"a\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"d\")` ajoute un nouvel élément ; puis `remove` : `3` éléments.",
            "3. Affichage : `3 3`.",
          ),
        },
        {
          code: `
l1 = ["u", "v", "w"]
e1 = {"u", "v", "w"}
l1.append("w")
e1.add("w")
l1.remove("u")
e1.remove("u")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `append(\"w\")` ajoute toujours, même un doublon ; puis `remove(\"u\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"w\")` ne change rien (déjà présent) ; puis `remove` : `2` éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
        {
          code: `
l1 = ["m", "n", "p"]
e1 = {"m", "n", "p"}
l1.append("n")
e1.add("n")
l1.remove("m")
e1.remove("m")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `append(\"n\")` ajoute toujours, même un doublon ; puis `remove(\"m\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"n\")` ne change rien (déjà présent) ; puis `remove` : `2` éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
        {
          code: `
l1 = ["r", "s", "t"]
e1 = {"r", "s", "t"}
l1.append("q")
e1.add("q")
l1.remove("s")
e1.remove("s")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 3",
          explication: l(
            "1. Liste : `append(\"q\")` ajoute toujours, même un doublon ; puis `remove(\"s\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"q\")` ajoute un nouvel élément ; puis `remove` : `3` éléments.",
            "3. Affichage : `3 3`.",
          ),
        },
        {
          code: `
l1 = ["a", "b", "c"]
e1 = {"a", "b", "c"}
l1.append("c")
e1.add("c")
l1.remove("a")
e1.remove("a")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `append(\"c\")` ajoute toujours, même un doublon ; puis `remove(\"a\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"c\")` ne change rien (déjà présent) ; puis `remove` : `2` éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
        {
          code: `
l1 = ["k", "l", "m"]
e1 = {"k", "l", "m"}
l1.append("l")
e1.add("l")
l1.remove("k")
e1.remove("k")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `append(\"l\")` ajoute toujours, même un doublon ; puis `remove(\"k\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"l\")` ne change rien (déjà présent) ; puis `remove` : `2` éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
        {
          code: `
l1 = ["e", "f", "g"]
e1 = {"e", "f", "g"}
l1.append("h")
e1.add("h")
l1.remove("g")
e1.remove("g")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 3",
          explication: l(
            "1. Liste : `append(\"h\")` ajoute toujours, même un doublon ; puis `remove(\"g\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"h\")` ajoute un nouvel élément ; puis `remove` : `3` éléments.",
            "3. Affichage : `3 3`.",
          ),
        },
        {
          code: `
l1 = ["a", "b", "c"]
e1 = {"a", "b", "c"}
l1.append("b")
e1.add("b")
l1.remove("c")
e1.remove("c")
print(len(l1), end=" ")
print(len(e1), end=" ")
`,
          reponse: "3 2",
          explication: l(
            "1. Liste : `append(\"b\")` ajoute toujours, même un doublon ; puis `remove(\"c\")` en retire **un** : `3` éléments.",
            "2. Ensemble : `add(\"b\")` ne change rien (déjà présent) ; puis `remove` : `2` éléments.",
            "3. Affichage : `3 2`.",
          ),
        },
      ],
    },
    {
      id: "not-in",
      notion: "Tester la présence avec in",
      lien: "?onglet=set",
      justification: l(
        "Vérifie que vous savez utiliser `in` pour tester si un élément est **présent** dans",
        "un ensemble : le résultat est un booléen (`True` ou `False`).",
      ),
      variantes: [
        {
          code: `
e1 = {2, 3, 4}
print(1 in e1, end=" ")
print(3 in e1, end=" ")
print(4 in e1, end=" ")
`,
          reponse: "False True True",
          explication: l(
            "1. `1 in e1` → `False` (`1` n'est pas dans l'ensemble).",
            "2. `3 in e1` → `True` (`3` est dans l'ensemble).",
            "3. `4 in e1` → `True` (`4` est dans l'ensemble).",
            "4. Affichage : `False True True`.",
          ),
        },
        {
          code: `
e1 = {5, 6, 7}
print(4 in e1, end=" ")
print(6 in e1, end=" ")
print(7 in e1, end=" ")
`,
          reponse: "False True True",
          explication: l(
            "1. `4 in e1` → `False` (`4` n'est pas dans l'ensemble).",
            "2. `6 in e1` → `True` (`6` est dans l'ensemble).",
            "3. `7 in e1` → `True` (`7` est dans l'ensemble).",
            "4. Affichage : `False True True`.",
          ),
        },
        {
          code: `
e1 = {1, 3, 5}
print(2 in e1, end=" ")
print(3 in e1, end=" ")
print(4 in e1, end=" ")
`,
          reponse: "False True False",
          explication: l(
            "1. `2 in e1` → `False` (`2` n'est pas dans l'ensemble).",
            "2. `3 in e1` → `True` (`3` est dans l'ensemble).",
            "3. `4 in e1` → `False` (`4` n'est pas dans l'ensemble).",
            "4. Affichage : `False True False`.",
          ),
        },
        {
          code: `
e1 = {10, 20, 30}
print(10 in e1, end=" ")
print(15 in e1, end=" ")
print(20 in e1, end=" ")
`,
          reponse: "True False True",
          explication: l(
            "1. `10 in e1` → `True` (`10` est dans l'ensemble).",
            "2. `15 in e1` → `False` (`15` n'est pas dans l'ensemble).",
            "3. `20 in e1` → `True` (`20` est dans l'ensemble).",
            "4. Affichage : `True False True`.",
          ),
        },
        {
          code: `
e1 = {2, 4, 6}
print(6 in e1, end=" ")
print(8 in e1, end=" ")
print(2 in e1, end=" ")
`,
          reponse: "True False True",
          explication: l(
            "1. `6 in e1` → `True` (`6` est dans l'ensemble).",
            "2. `8 in e1` → `False` (`8` n'est pas dans l'ensemble).",
            "3. `2 in e1` → `True` (`2` est dans l'ensemble).",
            "4. Affichage : `True False True`.",
          ),
        },
        {
          code: `
e1 = {8, 9, 7}
print(7 in e1, end=" ")
print(9 in e1, end=" ")
print(10 in e1, end=" ")
`,
          reponse: "True True False",
          explication: l(
            "1. `7 in e1` → `True` (`7` est dans l'ensemble).",
            "2. `9 in e1` → `True` (`9` est dans l'ensemble).",
            "3. `10 in e1` → `False` (`10` n'est pas dans l'ensemble).",
            "4. Affichage : `True True False`.",
          ),
        },
        {
          code: `
e1 = {1, 2, 3}
print(5 in e1, end=" ")
print(6 in e1, end=" ")
print(3 in e1, end=" ")
`,
          reponse: "False False True",
          explication: l(
            "1. `5 in e1` → `False` (`5` n'est pas dans l'ensemble).",
            "2. `6 in e1` → `False` (`6` n'est pas dans l'ensemble).",
            "3. `3 in e1` → `True` (`3` est dans l'ensemble).",
            "4. Affichage : `False False True`.",
          ),
        },
        {
          code: `
e1 = {8, 4, 12}
print(12 in e1, end=" ")
print(2 in e1, end=" ")
print(6 in e1, end=" ")
`,
          reponse: "True False False",
          explication: l(
            "1. `12 in e1` → `True` (`12` est dans l'ensemble).",
            "2. `2 in e1` → `False` (`2` n'est pas dans l'ensemble).",
            "3. `6 in e1` → `False` (`6` n'est pas dans l'ensemble).",
            "4. Affichage : `True False False`.",
          ),
        },
        {
          code: `
e1 = {9, 3, 6}
print(1 in e1, end=" ")
print(9 in e1, end=" ")
print(3 in e1, end=" ")
`,
          reponse: "False True True",
          explication: l(
            "1. `1 in e1` → `False` (`1` n'est pas dans l'ensemble).",
            "2. `9 in e1` → `True` (`9` est dans l'ensemble).",
            "3. `3 in e1` → `True` (`3` est dans l'ensemble).",
            "4. Affichage : `False True True`.",
          ),
        },
        {
          code: `
e1 = {10, 5, 15}
print(5 in e1, end=" ")
print(10 in e1, end=" ")
print(20 in e1, end=" ")
`,
          reponse: "True True False",
          explication: l(
            "1. `5 in e1` → `True` (`5` est dans l'ensemble).",
            "2. `10 in e1` → `True` (`10` est dans l'ensemble).",
            "3. `20 in e1` → `False` (`20` n'est pas dans l'ensemble).",
            "4. Affichage : `True True False`.",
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
        {
          code: `
l1 = [4, 5, 6]
l1.append(5)
l1.append(6)
l1.append(7)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "4",
          explication: l(
            "1. Après les `append`, la liste contient 6 éléments : `[4, 5, 6, 5, 6, 7]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 4 5 6 7.",
            "3. `len(e1)` → `4`.",
            "4. Affichage : `4`.",
          ),
        },
        {
          code: `
l1 = [1, 2, 3]
l1.append(1)
l1.append(1)
l1.append(1)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "3",
          explication: l(
            "1. Après les `append`, la liste contient 6 éléments : `[1, 2, 3, 1, 1, 1]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 1 2 3.",
            "3. `len(e1)` → `3`.",
            "4. Affichage : `3`.",
          ),
        },
        {
          code: `
l1 = [7, 8]
l1.append(7)
l1.append(9)
l1.append(10)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "4",
          explication: l(
            "1. Après les `append`, la liste contient 5 éléments : `[7, 8, 7, 9, 10]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 7 8 9 10.",
            "3. `len(e1)` → `4`.",
            "4. Affichage : `4`.",
          ),
        },
        {
          code: `
l1 = [2, 4, 6]
l1.append(8)
l1.append(10)
l1.append(2)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "5",
          explication: l(
            "1. Après les `append`, la liste contient 6 éléments : `[2, 4, 6, 8, 10, 2]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 2 4 6 8 10.",
            "3. `len(e1)` → `5`.",
            "4. Affichage : `5`.",
          ),
        },
        {
          code: `
l1 = [3, 3, 5]
l1.append(5)
l1.append(3)
l1.append(1)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "3",
          explication: l(
            "1. Après les `append`, la liste contient 6 éléments : `[3, 3, 5, 5, 3, 1]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 1 3 5.",
            "3. `len(e1)` → `3`.",
            "4. Affichage : `3`.",
          ),
        },
        {
          code: `
l1 = [9, 8, 7]
l1.append(6)
l1.append(5)
l1.append(4)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "6",
          explication: l(
            "1. Après les `append`, la liste contient 6 éléments : `[9, 8, 7, 6, 5, 4]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 4 5 6 7 8 9.",
            "3. `len(e1)` → `6`.",
            "4. Affichage : `6`.",
          ),
        },
        {
          code: `
l1 = [1, 5, 9]
l1.append(9)
l1.append(5)
l1.append(1)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "3",
          explication: l(
            "1. Après les `append`, la liste contient 6 éléments : `[1, 5, 9, 9, 5, 1]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 1 5 9.",
            "3. `len(e1)` → `3`.",
            "4. Affichage : `3`.",
          ),
        },
        {
          code: `
l1 = [10, 20]
l1.append(30)
l1.append(20)
l1.append(30)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "3",
          explication: l(
            "1. Après les `append`, la liste contient 5 éléments : `[10, 20, 30, 20, 30]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 10 20 30.",
            "3. `len(e1)` → `3`.",
            "4. Affichage : `3`.",
          ),
        },
        {
          code: `
l1 = [6, 2, 6]
l1.append(2)
l1.append(4)
l1.append(4)
e1 = set(l1)
print(len(e1), end=" ")
`,
          reponse: "3",
          explication: l(
            "1. Après les `append`, la liste contient 6 éléments : `[6, 2, 6, 2, 4, 4]`.",
            "2. `set(l1)` enlève les doublons : les valeurs distinctes sont 2 4 6.",
            "3. `len(e1)` → `3`.",
            "4. Affichage : `3`.",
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
        "",
        "`sorted()` retourne les éléments dans une liste triée : l'affichage ne dépend donc pas de l'ordre de l'ensemble.",
      ),
      variantes: [
        {
          code: `
e1 = {1,2,3}
e2 = {2,3,4}
e3 = {3,4,5}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 2 1",
          explication: l(
            "1. `e1 & e2 & e3` → seul 3 est dans les trois ensembles → 1 élément.",
            "2. `e1 & e2` → 2 et 3 → 2 éléments.",
            "3. `e2 - e1` → les éléments de `e2` absents de `e1` : seulement 4 → 1 élément.",
            "4. Affichage : `1 2 1`.",
          ),
        },
        {
          code: `
e1 = {1, 2, 3}
e2 = {3, 4, 5}
e3 = {3, 5, 7}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 1 2",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `1` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `1`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `2`.",
            "4. Affichage : `1 1 2`.",
          ),
        },
        {
          code: `
e1 = {5, 6, 7}
e2 = {8, 5, 6}
e3 = {8, 9, 6}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 2 1",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `1` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `2`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `1`.",
            "4. Affichage : `1 2 1`.",
          ),
        },
        {
          code: `
e1 = {1, 3, 5}
e2 = {3, 5, 7}
e3 = {9, 5, 7}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 2 1",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `1` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `2`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `1`.",
            "4. Affichage : `1 2 1`.",
          ),
        },
        {
          code: `
e1 = {2, 4, 6}
e2 = {8, 4, 6}
e3 = {8, 10, 6}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 2 1",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `1` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `2`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `1`.",
            "4. Affichage : `1 2 1`.",
          ),
        },
        {
          code: `
e1 = {1, 2, 3}
e2 = {1, 2, 3}
e3 = {3, 4, 5}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 3 0",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `1` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `3`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `0`.",
            "4. Affichage : `1 3 0`.",
          ),
        },
        {
          code: `
e1 = {1, 2}
e2 = {2, 3, 4}
e3 = {4, 5}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "0 1 2",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `0` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `1`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `2`.",
            "4. Affichage : `0 1 2`.",
          ),
        },
        {
          code: `
e1 = {1, 2, 3, 4}
e2 = {3, 4, 5}
e3 = {4, 5, 6}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 2 1",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `1` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `2`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `1`.",
            "4. Affichage : `1 2 1`.",
          ),
        },
        {
          code: `
e1 = {8, 9, 7}
e2 = {8, 9}
e3 = {9, 10}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "1 2 0",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `1` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `2`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `0`.",
            "4. Affichage : `1 2 0`.",
          ),
        },
        {
          code: `
e1 = {10, 20, 30}
e2 = {40, 50, 30}
e3 = {10, 50}
print(len(e1 & e2 & e3), end=" ")
print(len(e1 & e2), end=" ")
print(len(e2 - e1), end=" ")
`,
          reponse: "0 1 2",
          explication: l(
            "1. `e1 & e2 & e3` : éléments présents dans les trois → `0` élément(s).",
            "2. `e1 & e2` : éléments communs à `e1` et `e2` → `1`.",
            "3. `e2 - e1` : éléments de `e2` absents de `e1` → `2`.",
            "4. Affichage : `0 1 2`.",
          ),
        },
      ],
    },
    // ─────────────────────────────────────────────────────────────── Portée
    {
      id: "portee-locale",
      notion: "Variable locale qui porte le même nom qu'une globale",
      lien: "?onglet=portee",
      justification: l(
        "Vérifie que vous savez qu'une affectation **dans** une fonction crée une variable **locale** :",
        "elle n'existe que pendant l'appel et ne modifie pas la variable globale du même nom.",
      ),
      variantes: [
        {
          code: `
a = 10

print(f"{a}", end=" ")
def m():
    a = 5
    print(f"{a}", end=" ")

m()
print(f"{a}", end=" ")
`,
          reponse: "10 5 10",
          explication: l(
            "1. Affiche le `a` global : `10`.",
            "2. Dans `m()`, `a = 5` crée une variable **locale** `a` : la fonction affiche `5`.",
            "3. Après l'appel, la variable locale disparaît : le `a` global vaut toujours `10`.",
            "4. Affichage : `10 5 10`.",
          ),
        },
        {
          code: `
a = 20

print(f"{a}", end=" ")
def m():
    a = 7
    print(f"{a}", end=" ")

m()
print(f"{a}", end=" ")
`,
          reponse: "20 7 20",
          explication: l(
            "1. Affiche le `a` global : `20`.",
            "2. Dans `m()`, `a = 7` crée une variable **locale** : la fonction affiche `7`.",
            "3. Après l'appel, le `a` global vaut toujours `20`.",
            "4. Affichage : `20 7 20`.",
          ),
        },
        {
          code: `
a = 3

print(f"{a}", end=" ")
def m():
    a = 9
    print(f"{a}", end=" ")

m()
print(f"{a}", end=" ")
`,
          reponse: "3 9 3",
          explication: l(
            "1. Affiche le `a` global : `3`.",
            "2. Dans `m()`, `a = 9` crée une variable **locale** : la fonction affiche `9`.",
            "3. Après l'appel, le `a` global vaut toujours `3`.",
            "4. Affichage : `3 9 3`.",
          ),
        },
        {
          code: `
x = 8

print(f"{x}", end=" ")
def m():
    x = 2
    print(f"{x}", end=" ")

m()
print(f"{x}", end=" ")
`,
          reponse: "8 2 8",
          explication: l(
            "1. Affiche le `x` global : `8`.",
            "2. Dans `m()`, `x = 2` crée une variable **locale** : la fonction affiche `2`.",
            "3. Après l'appel, le `x` global vaut toujours `8`.",
            "4. Affichage : `8 2 8`.",
          ),
        },
        {
          code: `
n = 100

print(f"{n}", end=" ")
def m():
    n = 1
    print(f"{n}", end=" ")

m()
print(f"{n}", end=" ")
`,
          reponse: "100 1 100",
          explication: l(
            "1. Affiche le `n` global : `100`.",
            "2. Dans `m()`, `n = 1` crée une variable **locale** : la fonction affiche `1`.",
            "3. Après l'appel, le `n` global vaut toujours `100`.",
            "4. Affichage : `100 1 100`.",
          ),
        },
        {
          code: `
b = 4

print(f"{b}", end=" ")
def m():
    b = 40
    print(f"{b}", end=" ")

m()
print(f"{b}", end=" ")
`,
          reponse: "4 40 4",
          explication: l(
            "1. Affiche le `b` global : `4`.",
            "2. Dans `m()`, `b = 40` crée une variable **locale** : la fonction affiche `40`.",
            "3. Après l'appel, le `b` global vaut toujours `4`.",
            "4. Affichage : `4 40 4`.",
          ),
        },
        {
          code: `
total = 15

print(f"{total}", end=" ")
def m():
    total = 6
    print(f"{total}", end=" ")

m()
print(f"{total}", end=" ")
`,
          reponse: "15 6 15",
          explication: l(
            "1. Affiche le `total` global : `15`.",
            "2. Dans `m()`, `total = 6` crée une variable **locale** : la fonction affiche `6`.",
            "3. Après l'appel, le `total` global vaut toujours `15`.",
            "4. Affichage : `15 6 15`.",
          ),
        },
        {
          code: `
y = 1

print(f"{y}", end=" ")
def m():
    y = 11
    print(f"{y}", end=" ")

m()
print(f"{y}", end=" ")
`,
          reponse: "1 11 1",
          explication: l(
            "1. Affiche le `y` global : `1`.",
            "2. Dans `m()`, `y = 11` crée une variable **locale** : la fonction affiche `11`.",
            "3. Après l'appel, le `y` global vaut toujours `1`.",
            "4. Affichage : `1 11 1`.",
          ),
        },
        {
          code: `
a = 9

print(f"{a}", end=" ")
def m():
    a = 0
    print(f"{a}", end=" ")

m()
print(f"{a}", end=" ")
`,
          reponse: "9 0 9",
          explication: l(
            "1. Affiche le `a` global : `9`.",
            "2. Dans `m()`, `a = 0` crée une variable **locale** : la fonction affiche `0`.",
            "3. Après l'appel, le `a` global vaut toujours `9`.",
            "4. Affichage : `9 0 9`.",
          ),
        },
        {
          code: `
k = 12

print(f"{k}", end=" ")
def m():
    k = 25
    print(f"{k}", end=" ")

m()
print(f"{k}", end=" ")
`,
          reponse: "12 25 12",
          explication: l(
            "1. Affiche le `k` global : `12`.",
            "2. Dans `m()`, `k = 25` crée une variable **locale** : la fonction affiche `25`.",
            "3. Après l'appel, le `k` global vaut toujours `12`.",
            "4. Affichage : `12 25 12`.",
          ),
        },
      ],
    },
    {
      id: "portee-lecture-globale",
      notion: "Lire une variable globale dans une fonction",
      lien: "?onglet=portee",
      justification: l(
        "Vérifie qu'une fonction qui **lit** une variable globale (sans l'affecter) utilise sa valeur",
        "**au moment de l'appel**, et non au moment où la fonction a été définie.",
      ),
      variantes: [
        {
          code: `
a = 0

print(f"{a}", end=" ")
def m():
    print(f"{a + 1}", end=" ")

m()
a = a + 1
m()
a = a + 1
m()
`,
          reponse: "0 1 2 3",
          explication: l(
            "1. Affiche `0`.",
            "2. Premier appel : `a` vaut 0, la fonction affiche 0 + 1 = `1`.",
            "3. `a` devient 1. Deuxième appel : affiche `2`.",
            "4. `a` devient 2. Troisième appel : affiche `3`.",
            "5. La fonction ne modifie jamais `a` : elle lit sa valeur actuelle. Affichage : `0 1 2 3`.",
          ),
        },
        {
          code: `
a = 1

print(f"{a}", end=" ")
def m():
    print(f"{a + 1}", end=" ")

m()
a = a + 1
m()
a = a + 1
m()
`,
          reponse: "1 2 3 4",
          explication: l(
            "1. Affiche `1`.",
            "2. Premier appel : `a` vaut 1, la fonction affiche 1 + 1 = `2`.",
            "3. `a` devient 2 : le deuxième appel affiche `3`.",
            "4. `a` devient 3 : le troisième appel affiche `4`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `1 2 3 4`.",
          ),
        },
        {
          code: `
a = 0

print(f"{a}", end=" ")
def m():
    print(f"{a + 2}", end=" ")

m()
a = a + 1
m()
a = a + 1
m()
`,
          reponse: "0 2 3 4",
          explication: l(
            "1. Affiche `0`.",
            "2. Premier appel : `a` vaut 0, la fonction affiche 0 + 2 = `2`.",
            "3. `a` devient 1 : le deuxième appel affiche `3`.",
            "4. `a` devient 2 : le troisième appel affiche `4`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `0 2 3 4`.",
          ),
        },
        {
          code: `
a = 5

print(f"{a}", end=" ")
def m():
    print(f"{a + 1}", end=" ")

m()
a = a + 2
m()
a = a + 2
m()
`,
          reponse: "5 6 8 10",
          explication: l(
            "1. Affiche `5`.",
            "2. Premier appel : `a` vaut 5, la fonction affiche 5 + 1 = `6`.",
            "3. `a` devient 7 : le deuxième appel affiche `8`.",
            "4. `a` devient 9 : le troisième appel affiche `10`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `5 6 8 10`.",
          ),
        },
        {
          code: `
a = 2

print(f"{a}", end=" ")
def m():
    print(f"{a + 10}", end=" ")

m()
a = a + 1
m()
a = a + 1
m()
`,
          reponse: "2 12 13 14",
          explication: l(
            "1. Affiche `2`.",
            "2. Premier appel : `a` vaut 2, la fonction affiche 2 + 10 = `12`.",
            "3. `a` devient 3 : le deuxième appel affiche `13`.",
            "4. `a` devient 4 : le troisième appel affiche `14`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `2 12 13 14`.",
          ),
        },
        {
          code: `
a = 0

print(f"{a}", end=" ")
def m():
    print(f"{a + 1}", end=" ")

m()
a = a + 5
m()
a = a + 5
m()
`,
          reponse: "0 1 6 11",
          explication: l(
            "1. Affiche `0`.",
            "2. Premier appel : `a` vaut 0, la fonction affiche 0 + 1 = `1`.",
            "3. `a` devient 5 : le deuxième appel affiche `6`.",
            "4. `a` devient 10 : le troisième appel affiche `11`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `0 1 6 11`.",
          ),
        },
        {
          code: `
a = 10

print(f"{a}", end=" ")
def m():
    print(f"{a + 1}", end=" ")

m()
a = a + 10
m()
a = a + 10
m()
`,
          reponse: "10 11 21 31",
          explication: l(
            "1. Affiche `10`.",
            "2. Premier appel : `a` vaut 10, la fonction affiche 10 + 1 = `11`.",
            "3. `a` devient 20 : le deuxième appel affiche `21`.",
            "4. `a` devient 30 : le troisième appel affiche `31`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `10 11 21 31`.",
          ),
        },
        {
          code: `
a = 3

print(f"{a}", end=" ")
def m():
    print(f"{a + 2}", end=" ")

m()
a = a + 2
m()
a = a + 2
m()
`,
          reponse: "3 5 7 9",
          explication: l(
            "1. Affiche `3`.",
            "2. Premier appel : `a` vaut 3, la fonction affiche 3 + 2 = `5`.",
            "3. `a` devient 5 : le deuxième appel affiche `7`.",
            "4. `a` devient 7 : le troisième appel affiche `9`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `3 5 7 9`.",
          ),
        },
        {
          code: `
a = 4

print(f"{a}", end=" ")
def m():
    print(f"{a + 3}", end=" ")

m()
a = a + 1
m()
a = a + 1
m()
`,
          reponse: "4 7 8 9",
          explication: l(
            "1. Affiche `4`.",
            "2. Premier appel : `a` vaut 4, la fonction affiche 4 + 3 = `7`.",
            "3. `a` devient 5 : le deuxième appel affiche `8`.",
            "4. `a` devient 6 : le troisième appel affiche `9`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `4 7 8 9`.",
          ),
        },
        {
          code: `
a = 1

print(f"{a}", end=" ")
def m():
    print(f"{a + 5}", end=" ")

m()
a = a + 2
m()
a = a + 2
m()
`,
          reponse: "1 6 8 10",
          explication: l(
            "1. Affiche `1`.",
            "2. Premier appel : `a` vaut 1, la fonction affiche 1 + 5 = `6`.",
            "3. `a` devient 3 : le deuxième appel affiche `8`.",
            "4. `a` devient 5 : le troisième appel affiche `10`.",
            "5. La fonction lit la valeur actuelle de `a` sans la modifier.",
            "6. Affichage : `1 6 8 10`.",
          ),
        },
      ],
    },

    // ─────────────────────────────────────────────────────────────── Défis (3 tirés parmi 15)
    {
      id: "defi-fonctions-collections",
      defi: true,
      nombre: 3,
      notion: "Fonctions + tuples + set + portée",
      justification: l(
        "Défi : il faut combiner plusieurs notions de la rencontre (fonctions et valeur de retour, portée,",
        "tuples et ensembles). Suivez le code ligne par ligne en notant la valeur de chaque variable.",
      ),
      variantes: [
        {
          code: `
def bornes(l):
    return min(l), max(l)

petit, grand = bornes([4, 9, 2, 7])
print(petit, grand, end=" ")
print(grand - petit)
`,
          reponse: "2 9 7",
          explication: l(
            "1. `bornes` retourne un tuple `(min, max)` : ici 2 et 9.",
            "2. Le déballage donne `petit = 2`, `grand = 9`.",
            "3. `9 - 2` → `7`.",
            "4. Affichage : `2 9 7`.",
          ),
        },
        {
          code: `
def ajoute(e, x=5):
    e.add(x)
    return len(e)

s = {1, 5}
print(ajoute(s), end=" ")
print(ajoute(s, 3), end=" ")
print(ajoute(s, 1))
`,
          reponse: "2 3 3",
          explication: l(
            "1. `ajoute(s)` ajoute 5, déjà présent : longueur `2`.",
            "2. `ajoute(s, 3)` ajoute 3 : longueur `3`.",
            "3. `ajoute(s, 1)` : 1 est déjà là : `3`.",
            "4. Affichage : `2 3 3`.",
          ),
        },
        {
          code: `
x = 10

def f(n):
    x = n * 2
    return x

y = f(4)
print(x, y, end=" ")
print(f(x))
`,
          reponse: "10 8 20",
          explication: l(
            "1. Le `x` de `f` est local : le `x` global reste `10`.",
            "2. `y = f(4)` → `8`.",
            "3. `f(x)` → `f(10)` → `20`.",
            "4. Affichage : `10 8 20`.",
          ),
        },
        {
          code: `
points = [(2, 3), (4, 1)]

def somme(p):
    a, b = p
    return a + b

print(somme(points[0]), end=" ")
print(somme(points[-1]), end=" ")
print(len(points))
`,
          reponse: "5 5 2",
          explication: l(
            "1. `points[0]` → `(2, 3)` : 2 + 3 = `5`.",
            "2. `points[-1]` → `(4, 1)` : `5`.",
            "3. La liste contient `2` tuples.",
            "4. Affichage : `5 5 2`.",
          ),
        },
        {
          code: `
def m(a, b):
    a + b

def n(a, b):
    return a + b

print(m(2, 3), end=" ")
print(n(n(1, 2), 4))
`,
          reponse: "None 7",
          explication: l(
            "1. `m` n'a pas de `return` : elle retourne `None`.",
            "2. `n(1, 2)` → 3, puis `n(3, 4)` → `7`.",
            "3. Affichage : `None 7`.",
          ),
        },
        {
          code: `
notes = [7, 9, 7, 8, 9]
uniques = set(notes)
print(len(notes), len(uniques), end=" ")
print(max(uniques) - min(uniques), end=" ")
print(8 in uniques)
`,
          reponse: "5 3 2 True",
          explication: l(
            "1. La liste a `5` éléments, l'ensemble seulement `3` (7, 8, 9).",
            "2. `9 - 7` → `2`.",
            "3. 8 est dans l'ensemble, donc `8 in uniques` → `True`.",
            "4. Affichage : `5 3 2 True`.",
          ),
        },
        {
          code: `
def echange(t):
    a, b = t
    return b, a

x, y = echange((3, 8))
x, y = echange((x, y))
print(x, y, end=" ")
print(x * y)
`,
          reponse: "3 8 24",
          explication: l(
            "1. Le premier appel donne `x = 8`, `y = 3`.",
            "2. Le deuxième échange de nouveau : `x = 3`, `y = 8`.",
            "3. `3 * 8` → `24`.",
            "4. Affichage : `3 8 24`.",
          ),
        },
        {
          code: `
def prix(base, taxe=2, rabais=0):
    return base + taxe - rabais

print(prix(10), end=" ")
print(prix(10, rabais=3), end=" ")
print(prix(10, 5, 1))
`,
          reponse: "12 9 14",
          explication: l(
            "1. `prix(10)` → 10 + 2 - 0 = `12`.",
            "2. `prix(10, rabais=3)` : `taxe` garde 2 → `9`.",
            "3. `prix(10, 5, 1)` → 10 + 5 - 1 = `14`.",
            "4. Affichage : `12 9 14`.",
          ),
        },
        {
          code: `
a = {1, 2, 3}
b = {3, 4}

def commun(x, y):
    return len(x & y)

a.add(4)
print(commun(a, b), end=" ")
print(len(a - b), end=" ")
print(4 in a)
`,
          reponse: "2 2 True",
          explication: l(
            "1. Après `add(4)`, `a` contient 1, 2, 3, 4.",
            "2. `a & b` → 3 et 4 : `2` éléments.",
            "3. `a - b` → 1 et 2 : `2` éléments.",
            "4. 4 est bien dans `a` : `True`.",
            "5. Affichage : `2 2 True`.",
          ),
        },
        {
          code: `
def double(n):
    print("d", end=" ")
    return n * 2

def plus(n):
    print("p", end=" ")
    return n + 1

print(double(plus(3)))
`,
          reponse: "p d 8",
          explication: l(
            "1. L'appel intérieur s'exécute d'abord : `plus(3)` affiche `p` et retourne 4.",
            "2. `double(4)` affiche `d` et retourne 8.",
            "3. Le `print` extérieur affiche enfin `8`.",
            "4. Affichage : `p d 8`.",
          ),
        },
        {
          code: `
t = (6, 2, 9)
a, b, c = t
a, c = c, a

def diff(x, y=1):
    return x - y

print(diff(a, b), end=" ")
print(diff(c), end=" ")
print(t[0])
`,
          reponse: "7 5 6",
          explication: l(
            "1. Déballage puis échange : `a = 9`, `b = 2`, `c = 6`.",
            "2. `diff(a, b)` → `7` ; `diff(c)` → 6 - 1 = `5`.",
            "3. Le tuple `t` n'a pas changé : `t[0]` → `6`.",
            "4. Affichage : `7 5 6`.",
          ),
        },
        {
          code: `
compteur = 1

def montre():
    print(compteur * 10, end=" ")

montre()
compteur = compteur + 2
montre()

def local():
    compteur = 0
    return compteur

print(local(), compteur)
`,
          reponse: "10 30 0 3",
          explication: l(
            "1. `montre()` lit la valeur actuelle : `10`, puis `30` après l'ajout de 2.",
            "2. `local()` utilise sa propre variable et retourne `0`.",
            "3. Le `compteur` global vaut toujours `3`.",
            "4. Affichage : `10 30 0 3`.",
          ),
        },
        {
          code: `
def stats(l):
    return len(l), sum(set(l))

n, s = stats([2, 2, 3, 3, 4])
print(n, s, end=" ")
print(s - n)
`,
          reponse: "5 9 4",
          explication: l(
            "1. `len(l)` compte les doublons : `5`.",
            "2. `set(l)` garde 2, 3 et 4 : somme `9`.",
            "3. `9 - 5` → `4`.",
            "4. Affichage : `5 9 4`.",
          ),
        },
        {
          code: `
l1 = [1, 2]

def ajoute(l, x):
    l.append(x)

r = ajoute(l1, 3)
print(r, end=" ")
print(len(l1), end=" ")
print(l1[-1] + l1[0])
`,
          reponse: "None 3 4",
          explication: l(
            "1. `ajoute` n'a pas de `return` : `r` vaut `None`.",
            "2. La liste a quand même été modifiée : `3` éléments.",
            "3. `l1[-1] + l1[0]` → 3 + 1 = `4`.",
            "4. Affichage : `None 3 4`.",
          ),
        },
        {
          code: `
def moyenne(a, b):
    return (a + b) / 2

paires = [(4, 6), (10, 2)]
m1 = moyenne(paires[0][0], paires[0][1])
m2 = moyenne(paires[1][0], paires[1][1])
print(m1, m2, end=" ")
print(max(m1, m2))
`,
          reponse: "5.0 6.0 6.0",
          explication: l(
            "1. Première paire : (4 + 6) / 2 → `5.0`.",
            "2. Deuxième paire : (10 + 2) / 2 → `6.0`.",
            "3. `max` → `6.0`.",
            "4. Affichage : `5.0 6.0 6.0`.",
          ),
        },
      ],
    },
  ],
};

export default questionnaire;

import type { TraceExercice } from "@site/src/components/TraceInteractive/types";

/**
 * Traces d'exécution interactives — Rencontre 5 (activités à faire à la maison).
 *
 * Les solutions sont vérifiées en exécutant le code avec Python :
 *     node scripts/verifier-traces.js r05
 */

export const traceRevisionFonction: TraceExercice = {
  id: "r05-trace-revision-fonction",
  titre: "Exercice - Révision : Trace avec fonction",
  notions: ["Appel de fonction", "Ordre des arguments", "return", "Variable locale"],
  code: `
def double(x, y, z):
    b = 9
    return x * y + z - x

a = 5
b = 6
z = 7
a = double(z, b, a)
`,
  portees: [
    { nom: "globale", variables: ["a", "b", "z"] },
    { nom: "double", variables: ["x", "y", "z", "b"] },
  ],
  etapes: [
    { ligne: 5, contexte: "globale", valeurs: { globale: ["5"] }, explication: "Le `def` est sauté : création de la variable globale `a`." },
    { ligne: 6, contexte: "globale", valeurs: { globale: ["5", "6"] }, explication: "Création de `b` (globale)." },
    { ligne: 7, contexte: "globale", valeurs: { globale: ["5", "6", "7"] }, explication: "Création de `z` (globale)." },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: { globale: ["5", "6", "7"] },
      explication: "Avant d'affecter `a`, Python appelle `double(z, b, a)` : la ligne est notée une première fois, `a` vaut encore 5.",
    },
    {
      ligne: 2,
      contexte: "double",
      valeurs: { globale: ["5", "6", "7"], double: ["7", "6", "5", "9"] },
      explication:
        "Les paramètres reçoivent les arguments **par position** : `x ← z` (7), `y ← b` (6), `z ← a` (5). Puis `b = 9` crée une variable **locale** `b` : le `b` global (6) ne change pas.",
    },
    {
      ligne: 3,
      contexte: "double",
      valeurs: { globale: ["5", "6", "7"], double: ["7", "6", "5", "9"] },
      explication: "`x * y + z - x` → 7 × 6 + 5 − 7 = `40`, renvoyé par `return`.",
    },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: { globale: ["40", "6", "7"] },
      explication: "Retour à la ligne 8 : `a` reçoit `40`. Les variables de `double` n'existent plus, et le `b` global vaut toujours `6`.",
    },
  ],
};

export const traceWhileIfBreak: TraceExercice = {
  id: "r05-trace-while-if-break",
  titre: "Exercice - Trace while, if, break",
  notions: ["while", "if", "break", "%", "+="],
  code: `
compteur = 1
nombre = 1
while compteur < 3:
    nombre = nombre + compteur
    if compteur % 2 == 0:
        break
    compteur += 1
print(f"compteur = {compteur} nombre = {nombre}")
`,
  portees: [{ nom: "globale", variables: ["compteur", "nombre"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["1"] }, explication: "Création de `compteur`." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["1", "1"] }, explication: "Création de `nombre`." },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["1", "1"] }, explication: "`1 < 3` est vrai : on entre dans la boucle." },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["1", "2"] }, explication: "`nombre = 1 + 1` → `2`." },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: { globale: ["1", "2"] },
      explication: "`1 % 2` → 1 : `1 == 0` est faux, on saute le `break`.",
    },
    { ligne: 7, contexte: "globale", valeurs: { globale: ["2", "2"] }, explication: "`compteur += 1` → `2`." },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["2", "2"] }, explication: "Retour au `while` : `2 < 3` est vrai." },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["2", "4"] }, explication: "`nombre = 2 + 2` → `4`." },
    { ligne: 5, contexte: "globale", valeurs: { globale: ["2", "4"] }, explication: "`2 % 2` → 0 : `0 == 0` est vrai." },
    {
      ligne: 6,
      contexte: "globale",
      valeurs: { globale: ["2", "4"] },
      explication:
        "`break` **quitte la boucle immédiatement** : la ligne 7 n'est pas exécutée et la condition du `while` n'est **pas** testée de nouveau.",
    },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: { globale: ["2", "4"] },
      affichage: "compteur = 2 nombre = 4",
      explication: "On continue après la boucle : `compteur = 2 nombre = 4`.",
    },
  ],
};

export const traceRangeContinue: TraceExercice = {
  id: "r05-trace-range-imbrique-continue",
  titre: "Exercice - Trace range imbriqué, if, continue",
  notions: ["for imbriqués", "range()", "if", "continue"],
  code: `
for i in range(1, 3):
    if i == 2:
        continue
    for j in range(4, 6):
        print(i + j)
`,
  portees: [{ nom: "globale", variables: ["i", "j"] }],
  etapes: [
    {
      ligne: 1,
      contexte: "globale",
      valeurs: { globale: ["1"] },
      explication: "`range(1, 3)` produit 1 puis 2 (le 3 est exclu). Premier tour : `i` reçoit `1`.",
    },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["1"] }, explication: "`1 == 2` est faux : on saute le `continue`." },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["1", "4"] },
      explication: "Boucle **imbriquée** : `range(4, 6)` produit 4 puis 5. `j` reçoit `4`.",
    },
    { ligne: 5, contexte: "globale", valeurs: { globale: ["1", "4"] }, affichage: "5", explication: "Affichage de `1 + 4` → `5`." },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["1", "5"] }, explication: "Tour suivant de la boucle interne : `j` reçoit `5`." },
    { ligne: 5, contexte: "globale", valeurs: { globale: ["1", "5"] }, affichage: "6", explication: "Affichage de `1 + 5` → `6`." },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["1", "5"] },
      explication: "Plus de valeur dans `range(4, 6)` : la boucle interne se termine (ce dernier passage est noté). `j` garde sa valeur `5`.",
    },
    { ligne: 1, contexte: "globale", valeurs: { globale: ["2", "5"] }, explication: "Retour à la boucle externe : `i` reçoit `2`." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["2", "5"] }, explication: "`2 == 2` est vrai." },
    {
      ligne: 3,
      contexte: "globale",
      valeurs: { globale: ["2", "5"] },
      explication: "`continue` **passe directement au tour suivant** de la boucle externe : la boucle interne n'est pas exécutée pour `i = 2`.",
    },
    {
      ligne: 1,
      contexte: "globale",
      valeurs: { globale: ["2", "5"] },
      explication: "Plus de valeur dans `range(1, 3)` : le programme se termine (ce dernier passage est noté).",
    },
  ],
};

export default [traceRevisionFonction, traceWhileIfBreak, traceRangeContinue];

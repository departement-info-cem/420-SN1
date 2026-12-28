import type { TraceExercice } from "@site/src/components/TraceInteractive/types";

/**
 * Traces d'exécution interactives — Rencontre 2 (activités à faire à la maison).
 *
 * Les solutions sont vérifiées en exécutant le code avec Python :
 *     node scripts/verifier-traces.js r02
 */

export const traceSimple: TraceExercice = {
  id: "r02-trace-simple",
  titre: "Exercice - Trace simple",
  notions: ["Variables", "Réaffectation", "math.sqrt", "Opérateurs / et **", "f-string"],
  code: `
import math

a = 16
b = math.sqrt(a)
a = a + 4
c = (a / b) ** 2
print(c)
a = 4
print(c)
b = b * 2
print(f"{a} {b} {c}")
`,
  portees: [{ nom: "globale", variables: ["a", "b", "c"] }],
  etapes: [
    {
      ligne: 3,
      contexte: "globale",
      valeurs: { globale: ["16"] },
      explication:
        "L'`import math` (ligne 1) rend le module disponible, mais on ne le note pas dans la trace, pas plus que la ligne vide. Tout le code est dans le contexte `globale`. Ici, la variable `a` est créée.",
    },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["16", "4.0"] },
      explication:
        "`math.sqrt(a)` calcule la racine carrée de 16 : `4.0`. La racine carrée donne toujours un `float`, d'où le `.0`.",
    },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: { globale: ["20", "4.0"] },
      explication:
        "**Réaffectation** : Python calcule d'abord `a + 4` avec l'ancienne valeur (16 + 4 = 20), puis la range dans `a`. L'ancienne valeur 16 est perdue.",
    },
    {
      ligne: 6,
      contexte: "globale",
      valeurs: { globale: ["20", "4.0", "25.0"] },
      explication:
        "Les parenthèses d'abord : `a / b` = `20 / 4.0` = `5.0`, puis `** 2` (exposant) : `5.0 ** 2` = `25.0`.",
    },
    {
      ligne: 7,
      contexte: "globale",
      valeurs: { globale: ["20", "4.0", "25.0"] },
      affichage: "25.0",
      explication: "`print(c)` affiche la valeur de `c`. Aucune variable ne change.",
    },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: { globale: ["4", "4.0", "25.0"] },
      explication:
        "`a` reçoit `4`. Attention : `c` a été calculée à la ligne 6 avec l'**ancienne** valeur de `a`; elle ne change **pas** toute seule.",
    },
    {
      ligne: 9,
      contexte: "globale",
      valeurs: { globale: ["4", "4.0", "25.0"] },
      affichage: "25.0",
      explication:
        "On affiche encore `c` : toujours `25.0`. Une variable garde sa valeur tant qu'on ne lui en affecte pas une nouvelle, même si les variables qui ont servi à la calculer changent.",
    },
    {
      ligne: 10,
      contexte: "globale",
      valeurs: { globale: ["4", "8.0", "25.0"] },
      explication: "Réaffectation de `b` : `4.0 * 2` = `8.0`.",
    },
    {
      ligne: 11,
      contexte: "globale",
      valeurs: { globale: ["4", "8.0", "25.0"] },
      affichage: "4 8.0 25.0",
      explication:
        "La f-string remplace chaque `{...}` par la valeur de la variable : `4 8.0 25.0`, avec les espaces écrites entre les accolades.",
    },
  ],
};

/** Trace de l'onglet « Trace » (premier exercice, sur le programme de l'onglet « Script »). */
export const tracePremierScript: TraceExercice = {
  id: "r02-trace-premier-script",
  titre: "Exercice - Trace du premier script",
  notions: ["Commentaires", "Ordre d'exécution", "Affichage", "Réaffectation"],
  code: `
# ceci est un commentaire, cette ligne est pour les humains
# l'ordinateur va l'ignorer car elle commence par un "#"
print("bonjour bonjour cher maitre humain")
6 / 2 * (1 + 2)
print("Ca va aujourd'hui?")
print(4 / 5 * (9 + 6))
x = 6
y = 7
resultat = x * y
x = 0
y = resultat
`,
  portees: [{ nom: "globale", variables: ["x", "y", "resultat"] }],
  etapes: [
    {
      ligne: 3,
      contexte: "globale",
      valeurs: {},
      affichage: "bonjour bonjour cher maitre humain",
      explication:
        "Les lignes 1 et 2 sont des commentaires : Python les ignore, elles n'apparaissent donc pas dans la trace. La première ligne exécutée est la ligne 3, qui affiche le texte, sans les guillemets.",
    },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: {},
      explication:
        "Python calcule bien `6 / 2 * (1 + 2)` (ce qui donne `9.0`), mais le résultat n'est ni **affiché** (pas de `print`) ni **rangé** dans une variable : il est perdu. Rien ne change dans la trace.",
    },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: {},
      affichage: "Ca va aujourd'hui?",
      explication:
        "`print()` affiche le texte. L'apostrophe ne pose pas de problème, parce que la chaîne est entourée de guillemets doubles.",
    },
    {
      ligne: 6,
      contexte: "globale",
      valeurs: {},
      affichage: "12.0",
      explication:
        "Les parenthèses d'abord : `9 + 6` = `15`, puis `4 / 5` = `0.8` et `0.8 * 15` = `12.0`. La division `/` donne **toujours** un `float`, d'où le `.0`.",
    },
    {
      ligne: 7,
      contexte: "globale",
      valeurs: { globale: ["6"] },
      explication:
        "La variable `x` est créée avec la valeur `6`. Les autres n'existent pas encore : leurs cases restent barrées.",
    },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: { globale: ["6", "7"] },
      explication:
        "La variable `y` est créée avec la valeur `7`. On recopie `x`, qui n'a pas changé.",
    },
    {
      ligne: 9,
      contexte: "globale",
      valeurs: { globale: ["6", "7", "42"] },
      explication:
        "Python calcule `6 * 7` et range **la valeur** `42` dans `resultat`.",
    },
    {
      ligne: 10,
      contexte: "globale",
      valeurs: { globale: ["0", "7", "42"] },
      explication:
        "**Réaffectation** : `x` reçoit `0`. `resultat` garde `42` : il n'est pas « relié » à `x`, et changer `x` ne recalcule rien.",
    },
    {
      ligne: 11,
      contexte: "globale",
      valeurs: { globale: ["0", "42", "42"] },
      explication:
        "`y` reçoit la valeur actuelle de `resultat` : `42`. L'ancienne valeur 7 est perdue.",
    },
  ],
};

export default [tracePremierScript, traceSimple];

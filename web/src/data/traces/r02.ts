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

export default [traceSimple];

import type { TraceExercice } from "@site/src/components/TraceInteractive/types";

/**
 * Traces d'exécution interactives — Rencontre 1 (activités à faire à la maison).
 *
 * Les solutions sont vérifiées en exécutant le code avec Python :
 *     node scripts/verifier-traces.js r01
 */

export const traceSimplifiee1: TraceExercice = {
  id: "r01-trace-simplifiee-1",
  titre: "Exercice - Trace simplifiée #1",
  notions: ["Variables", "Réaffectation", "Ordre d'exécution", "Opérateurs arithmétiques"],
  code: `
n1 = 10
n2 = n1 * n1
n1 = 40
n3 = n2 - n1 - 10
print(f"{n1} {n2} {n3}")
`,
  portees: [{ nom: "globale", variables: ["n1", "n2", "n3"] }],
  etapes: [
    {
      ligne: 1,
      contexte: "globale",
      valeurs: { globale: ["10"] },
      explication:
        "Tout le code est à l'extérieur de toute fonction : le contexte est `globale`. La variable `n1` est créée avec la valeur `10`. Les autres n'existent pas encore : leurs cases sont barrées.",
    },
    {
      ligne: 2,
      contexte: "globale",
      valeurs: { globale: ["10", "100"] },
      explication:
        "Python calcule d'abord la partie de droite avec la valeur **actuelle** de `n1` : `10 * 10` = `100`, puis la range dans `n2`. On recopie `n1`, qui n'a pas changé.",
    },
    {
      ligne: 3,
      contexte: "globale",
      valeurs: { globale: ["40", "100"] },
      explication:
        "**Réaffectation** : `n1` reçoit `40`; l'ancienne valeur 10 est perdue. Attention : `n2` ne change **pas**, elle a été calculée à la ligne 2 et garde sa valeur.",
    },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["40", "100", "50"] },
      explication: "Avec les valeurs actuelles : `100 - 40 - 10` = `50` (de gauche à droite).",
    },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: { globale: ["40", "100", "50"] },
      affichage: "40 100 50",
      explication:
        "La f-string remplace chaque `{...}` par la valeur de la variable, en gardant les espaces écrites entre les accolades : `40 100 50`.",
    },
  ],
};

export const traceSimplifiee2: TraceExercice = {
  id: "r01-trace-simplifiee-2",
  titre: "Exercice - Trace simplifiée #2",
  notions: ["Variables", "Échange de valeurs", "Variable temporaire", "Réaffectation"],
  code: `
x = 50
y = 100
temporaire = y
y = x
x = temporaire
print(f"{x} {y}")
`,
  portees: [{ nom: "globale", variables: ["x", "y", "temporaire"] }],
  etapes: [
    {
      ligne: 1,
      contexte: "globale",
      valeurs: { globale: ["50"] },
      explication: "Création de `x` avec la valeur `50`, dans le contexte `globale`.",
    },
    {
      ligne: 2,
      contexte: "globale",
      valeurs: { globale: ["50", "100"] },
      explication: "Création de `y` avec la valeur `100`.",
    },
    {
      ligne: 3,
      contexte: "globale",
      valeurs: { globale: ["50", "100", "100"] },
      explication:
        "On met de côté la valeur de `y` dans `temporaire`. C'est la clé de l'échange : sans elle, la valeur 100 serait perdue à la ligne suivante.",
    },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["50", "50", "100"] },
      explication: "`y` reçoit la valeur de `x` (50). L'ancienne valeur de `y` est perdue… mais elle est sauvée dans `temporaire`!",
    },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: { globale: ["100", "50", "100"] },
      explication: "`x` reçoit la valeur gardée dans `temporaire` (100). Les valeurs de `x` et `y` sont maintenant **échangées**.",
    },
    {
      ligne: 6,
      contexte: "globale",
      valeurs: { globale: ["100", "50", "100"] },
      affichage: "100 50",
      explication:
        "Affichage : `100 50`. Les deux variables ont échangé leurs valeurs grâce à la variable temporaire.",
    },
  ],
};

/** Exemple de l'onglet Variables (« Les variables peuvent... varier! »), fait en classe. */
export const traceVariablesVarient: TraceExercice = {
  id: "r01-trace-variables-varient",
  titre: "Trace - Les variables peuvent... varier!",
  notions: ["Variables", "Réaffectation", "Opérateur d'assignation =", "f-string"],
  code: `
nombre1 = 10
nombre2 = 20
nombre3 = 30
resultat = nombre1 + nombre2
resultat = resultat + nombre3
nombre1 = 40
resultat = resultat / 3
print(f"resultat : {resultat}")
`,
  portees: [{ nom: "globale", variables: ["nombre1", "nombre2", "nombre3", "resultat"] }],
  etapes: [
    {
      ligne: 1,
      contexte: "globale",
      valeurs: { globale: ["10"] },
      explication: "Création de `nombre1` avec la valeur `10`. Tout le code est dans le contexte `globale`.",
    },
    {
      ligne: 2,
      contexte: "globale",
      valeurs: { globale: ["10", "20"] },
      explication: "Création de `nombre2`. On recopie `nombre1`, qui n'a pas changé.",
    },
    {
      ligne: 3,
      contexte: "globale",
      valeurs: { globale: ["10", "20", "30"] },
      explication: "Création de `nombre3`.",
    },
    {
      ligne: 4,
      contexte: "globale",
      valeurs: { globale: ["10", "20", "30", "30"] },
      explication: "`resultat` est créée : `10 + 20` = `30`.",
    },
    {
      ligne: 5,
      contexte: "globale",
      valeurs: { globale: ["10", "20", "30", "60"] },
      explication:
        "**Réaffectation** : Python calcule d'abord la partie de droite avec l'ancienne valeur de `resultat` (`30 + 30` = `60`), puis la range dans `resultat`. L'ancienne valeur 30 est perdue.",
    },
    {
      ligne: 6,
      contexte: "globale",
      valeurs: { globale: ["40", "20", "30", "60"] },
      explication:
        "`nombre1` reçoit `40`. Piège : `resultat` ne change **pas**, elle a déjà été calculée avec l'ancienne valeur de `nombre1`.",
    },
    {
      ligne: 7,
      contexte: "globale",
      valeurs: { globale: ["40", "20", "30", "20.0"] },
      explication:
        "`resultat / 3` = `60 / 3` = `20.0` : la division `/` donne toujours un nombre décimal (`float`). On vient de calculer la **moyenne** de 10, 20 et 30!",
    },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: { globale: ["40", "20", "30", "20.0"] },
      affichage: "resultat : 20.0",
      explication: "La f-string remplace `{resultat}` par sa valeur : `resultat : 20.0`.",
    },
  ],
};

export default [traceSimplifiee1, traceSimplifiee2, traceVariablesVarient];

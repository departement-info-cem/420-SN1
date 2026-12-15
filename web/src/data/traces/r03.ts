import type { TraceExercice } from "@site/src/components/TraceInteractive/types";

/**
 * Traces d'exécution interactives — Rencontre 3 (activités à faire à la maison).
 *
 * Les solutions sont vérifiées en exécutant le code avec Python :
 *     node scripts/verifier-traces.js r03
 * Pour une nouvelle trace, générer la solution avec :
 *     node scripts/verifier-traces.js --generer programme.py
 */

export const traceAvecFonction: TraceExercice = {
  id: "r03-trace-avec-fonction",
  titre: "Exercice - Trace avec fonction",
  notions: ["Appel de fonction", "Ordre des arguments", "return", "Portée locale"],
  code: `
def fonction_lineaire(a, x, b) :
    print("appel de la fonction")
    z = a * x + b
    return z

x = 5
y = 10
z = 2
# Attention à l'ordre des paramètres
r = fonction_lineaire(x, z, y)
x = x - 3
print(f"{r} {x}")
`,
  portees: [
    { nom: "globale", variables: ["x", "y", "z", "r"] },
    { nom: "fonction_lineaire", variables: ["a", "x", "b", "z"] },
  ],
  etapes: [
    {
      ligne: 6,
      contexte: "globale",
      valeurs: { globale: ["5"] },
      explication:
        "Les lignes 1 à 4 ne font que **définir** la fonction (on ne note pas le `def`) : l'exécution commence vraiment à la ligne 6, dans le contexte `globale`. La variable globale `x` est créée.",
    },
    {
      ligne: 7,
      contexte: "globale",
      valeurs: { globale: ["5", "10"] },
      explication: "Création de la variable globale `y`. On recopie la valeur de `x`, qui n'a pas changé.",
    },
    {
      ligne: 8,
      contexte: "globale",
      valeurs: { globale: ["5", "10", "2"] },
      explication: "Création de la variable globale `z`.",
    },
    {
      ligne: 10,
      contexte: "globale",
      valeurs: { globale: ["5", "10", "2"] },
      explication:
        "Avant de pouvoir affecter `r`, Python doit **appeler** `fonction_lineaire`. La ligne est notée une première fois, toujours dans le contexte `globale` : `r` n'existe pas encore.",
    },
    {
      ligne: 2,
      contexte: "fonction_lineaire",
      valeurs: { globale: ["5", "10", "2"], fonction_lineaire: ["5", "2", "10"] },
      affichage: "appel de la fonction",
      explication:
        "On entre dans la fonction : le contexte devient `fonction_lineaire`. Les paramètres reçoivent les arguments **dans l'ordre** : `a ← x` (5), `x ← z` (2), `b ← y` (10). Le `x` de la fonction est une **autre variable** que le `x` global!",
    },
    {
      ligne: 3,
      contexte: "fonction_lineaire",
      valeurs: { globale: ["5", "10", "2"], fonction_lineaire: ["5", "2", "10", "20"] },
      explication:
        "`z = a * x + b` = `5 * 2 + 10` = `20`. Cette affectation crée une variable `z` **locale** : le `z` global (2) n'est pas modifié.",
    },
    {
      ligne: 4,
      contexte: "fonction_lineaire",
      valeurs: { globale: ["5", "10", "2"], fonction_lineaire: ["5", "2", "10", "20"] },
      explication: "`return z` renvoie la valeur `20` à l'appelant. Aucune variable ne change sur cette ligne.",
    },
    {
      ligne: 10,
      contexte: "globale",
      valeurs: { globale: ["5", "10", "2", "20"] },
      explication:
        "Retour à la ligne de l'appel, notée une **deuxième fois** : la valeur retournée (20) est affectée à `r`. La fonction est terminée : ses variables locales n'existent plus (cellules barrées).",
    },
    {
      ligne: 11,
      contexte: "globale",
      valeurs: { globale: ["2", "10", "2", "20"] },
      explication: "`x = x - 3` utilise le `x` **global** (5) : il vaut maintenant `2`.",
    },
    {
      ligne: 12,
      contexte: "globale",
      valeurs: { globale: ["2", "10", "2", "20"] },
      affichage: "20 2",
      explication: "La f-string `f\"{r} {x}\"` affiche les deux valeurs séparées par une espace : `20 2`.",
    },
  ],
};

export const traceAvecFonctionsAvecParametres: TraceExercice = {
  id: "r03-trace-avec-fonctions-avec-parametres",
  titre: "Exercice - Trace avec fonctions avec paramètres",
  notions: ["Appels imbriqués", "Paramètres", "return", "Ordre d'exécution"],
  code: `
def ajoute_cinq(x):
    return x + 5

def carre(x):
    return x * x

def calcul_final(a, b):
    print("appel de calcul_final")
    return carre(a) + ajoute_cinq(b)

x = 2
resultat = calcul_final(x, 3)
print(resultat)
`,
  portees: [
    { nom: "globale", variables: ["x", "resultat"] },
    { nom: "calcul_final", variables: ["a", "b"] },
    { nom: "carre", variables: ["x"] },
    { nom: "ajoute_cinq", variables: ["x"] },
  ],
  etapes: [
    {
      ligne: 11,
      contexte: "globale",
      valeurs: { globale: ["2"] },
      explication:
        "Les trois `def` ne font que définir les fonctions : l'exécution commence à la ligne 11, où la variable globale `x` est créée.",
    },
    {
      ligne: 12,
      contexte: "globale",
      valeurs: { globale: ["2"] },
      explication:
        "Pour affecter `resultat`, Python doit d'abord **appeler** `calcul_final(x, 3)`. Ligne notée avant l'appel : `resultat` n'existe pas encore.",
    },
    {
      ligne: 8,
      contexte: "calcul_final",
      valeurs: { globale: ["2"], calcul_final: ["2", "3"] },
      affichage: "appel de calcul_final",
      explication:
        "Entrée dans `calcul_final` : `a ← x` (2) et `b ← 3`. Le contexte devient `calcul_final` et la ligne affiche un message.",
    },
    {
      ligne: 9,
      contexte: "calcul_final",
      valeurs: { globale: ["2"], calcul_final: ["2", "3"] },
      explication:
        "Pour calculer `carre(a) + ajoute_cinq(b)`, Python évalue de **gauche à droite** : il commence par appeler `carre(a)`.",
    },
    {
      ligne: 5,
      contexte: "carre",
      valeurs: { globale: ["2"], carre: ["2"] },
      explication:
        "Dans `carre`, le paramètre `x` reçoit `2`, puis la fonction retourne `2 * 2` = `4`. Les variables `a` et `b` de `calcul_final` existent toujours, mais ne sont **pas accessibles** ici : on les barre.",
    },
    {
      ligne: 9,
      contexte: "calcul_final",
      valeurs: { globale: ["2"], calcul_final: ["2", "3"] },
      explication:
        "Retour dans `calcul_final` avec la valeur `4`. L'expression n'est pas terminée : il faut maintenant appeler `ajoute_cinq(b)`.",
    },
    {
      ligne: 2,
      contexte: "ajoute_cinq",
      valeurs: { globale: ["2"], ajoute_cinq: ["3"] },
      explication: "Dans `ajoute_cinq`, le paramètre `x` reçoit `3` (la valeur de `b`), puis la fonction retourne `3 + 5` = `8`.",
    },
    {
      ligne: 9,
      contexte: "calcul_final",
      valeurs: { globale: ["2"], calcul_final: ["2", "3"] },
      explication: "Retour dans `calcul_final` : `4 + 8` = `12`, que `return` renvoie à l'appelant.",
    },
    {
      ligne: 12,
      contexte: "globale",
      valeurs: { globale: ["2", "12"] },
      explication:
        "Retour à la ligne 12, notée une **deuxième fois** : `resultat` reçoit `12`. Le `x` global vaut toujours `2` : les `x` de `carre` et `ajoute_cinq` étaient des variables différentes.",
    },
    {
      ligne: 13,
      contexte: "globale",
      valeurs: { globale: ["2", "12"] },
      affichage: "12",
      explication: "Affichage de `resultat` : `12`.",
    },
  ],
};

export default [traceAvecFonction, traceAvecFonctionsAvecParametres];

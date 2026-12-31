import type { TraceExercice } from "./types";

/**
 * Traces montrées en exemple : onglet Variables de R01, onglets Trace de R03 à R05 et recette (docs/_components/Trace*.mdx). Leur solution
 * est publique : elles sont dans le site, contrairement aux exercices (Firestore, cours.ts). Le code doit rester
 * identique à celui de la page; `exemples.test.mjs` le vérifie, et compare la solution à celle de Python.
 */

const simple: TraceExercice = {
  id: "recette-trace-exemple-simple",
  titre: "Trace guidée - Exemple simple",
  notions: ["Variables", "Affectation", "print()"],
  code: `
a = 3 + 4
b = a * 2
print(f'salut {b}')
`,
  portees: [{ nom: "globale", variables: ["a", "b"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["7"] }, explication: "Python calcule `3 + 4`, puis met le résultat dans `a`. La variable `b` n'existe pas encore." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["7", "14"] }, explication: "Python calcule `7 * 2`, puis crée `b`. La variable `a` ne change pas." },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["7", "14"] }, affichage: "salut 14", explication: "La f-string remplace `{b}` par `14`. Le programme est terminé." },
  ],
};

/** Même programme que la trace à remplir juste dessous (`r01-trace-variables-varient`, dans Firestore). */
const variables: TraceExercice = {
  id: "r01-trace-exemple-variables",
  titre: "Les variables peuvent... varier!",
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
    { ligne: 1, contexte: "globale", valeurs: { globale: ["10"] } },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["10", "20"] } },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["10", "20", "30"] } },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["10", "20", "30", "30"] } },
    { ligne: 5, contexte: "globale", valeurs: { globale: ["10", "20", "30", "60"] } },
    { ligne: 6, contexte: "globale", valeurs: { globale: ["40", "20", "30", "60"] } },
    { ligne: 7, contexte: "globale", valeurs: { globale: ["40", "20", "30", "20.0"] } },
    { ligne: 8, contexte: "globale", valeurs: { globale: ["40", "20", "30", "20.0"] }, affichage: "resultat : 20.0" },
  ],
};

const fonctions: TraceExercice = {
  id: "r03-trace-exemple-fonctions",
  titre: "Trace guidée - Des fonctions qui s'appellent",
  notions: ["Appel de fonction", "Contexte", "Portée locale", "return"],
  code: `
def carre(n):
    return n * n

def affiche_resultat():
    a = 2
    b = 3
    total = carre(a) + carre(b)
    print(f'La somme des carrés est : {total}')

z = 42
affiche_resultat()
`,
  portees: [
    { nom: "globale", variables: ["z"] },
    { nom: "affiche_resultat", variables: ["a", "b", "total"] },
    { nom: "carre", variables: ["n"] },
  ],
  etapes: [
    { ligne: 10, contexte: "globale", valeurs: { globale: ["42"] }, explication: "La variable globale `z` est créée. Les fonctions sont seulement mémorisées : leurs variables n'existent pas encore." },
    { ligne: 11, contexte: "globale", valeurs: { globale: ["42"] }, explication: "La ligne de l'appel est notée **avant** d'entrer dans la fonction : le contexte est encore `globale`." },
    { ligne: 5, contexte: "affiche_resultat", valeurs: { globale: ["42"], affiche_resultat: ["2"] }, explication: "On est dans `affiche_resultat` : sa variable locale `a` est créée. La globale `z` reste visible." },
    { ligne: 6, contexte: "affiche_resultat", valeurs: { globale: ["42"], affiche_resultat: ["2", "3"] }, explication: "La variable locale `b` est créée." },
    { ligne: 7, contexte: "affiche_resultat", valeurs: { globale: ["42"], affiche_resultat: ["2", "3"] }, explication: "Avant de créer `total`, Python doit appeler `carre(a)` : `total` n'existe pas encore." },
    { ligne: 2, contexte: "carre", valeurs: { globale: ["42"], carre: ["2"] }, explication: "`n` a reçu la valeur de `a` (2). `return` renvoie `2 * 2` = `4`." },
    { ligne: 7, contexte: "affiche_resultat", valeurs: { globale: ["42"], affiche_resultat: ["2", "3"] }, explication: "`carre(a)` vaut `4`, mais il reste `carre(b)` à appeler : `total` n'existe toujours pas." },
    { ligne: 2, contexte: "carre", valeurs: { globale: ["42"], carre: ["3"] }, explication: "Deuxième appel : un **nouveau** `n` reçoit la valeur de `b` (3). `return` renvoie `3 * 3` = `9`." },
    { ligne: 7, contexte: "affiche_resultat", valeurs: { globale: ["42"], affiche_resultat: ["2", "3", "13"] }, explication: "Les deux appels ont renvoyé leur valeur : `total` reçoit `4 + 9` = `13`." },
    { ligne: 8, contexte: "affiche_resultat", valeurs: { globale: ["42"], affiche_resultat: ["2", "3", "13"] }, affichage: "La somme des carrés est : 13", explication: "La f-string remplace `{total}` par `13`. La fonction se termine, et le programme aussi." },
  ],
};

const portee: TraceExercice = {
  id: "r03-trace-exemple-portee",
  titre: "Trace guidée - Deux variables du même nom",
  notions: ["Portée locale", "Portée globale", "Paramètre"],
  code: `
def ma_fonction(y):
    x = 3 + y
    print(f'dans ma_fonction, x vaut {x}')

x = 5
print(f'dans main, x vaut {x}')
ma_fonction(100)
print(f'dans main, x vaut toujours {x}')
`,
  portees: [
    { nom: "globale", variables: ["x"] },
    { nom: "ma_fonction", variables: ["y", "x"] },
  ],
  etapes: [
    { ligne: 5, contexte: "globale", valeurs: { globale: ["5"] }, explication: "La variable **globale** `x` est créée." },
    { ligne: 6, contexte: "globale", valeurs: { globale: ["5"] }, affichage: "dans main, x vaut 5", explication: "On est à l'extérieur des fonctions : `x` est la variable globale." },
    { ligne: 7, contexte: "globale", valeurs: { globale: ["5"] }, explication: "La ligne de l'appel est notée **avant** d'entrer dans la fonction." },
    { ligne: 2, contexte: "ma_fonction", valeurs: { globale: ["5"], ma_fonction: ["100", "103"] }, explication: "`x = 3 + y` crée une **nouvelle** variable `x`, locale à la fonction. La variable globale `x` vaut toujours `5`." },
    { ligne: 3, contexte: "ma_fonction", valeurs: { globale: ["5"], ma_fonction: ["100", "103"] }, affichage: "dans ma_fonction, x vaut 103", explication: "Dans la fonction, la variable locale `x` **masque** la variable globale du même nom." },
    { ligne: 8, contexte: "globale", valeurs: { globale: ["5"] }, affichage: "dans main, x vaut toujours 5", explication: "Les variables de `ma_fonction` n'existent plus : `x` est la variable globale, qui n'a jamais changé." },
  ],
};

const condition: TraceExercice = {
  id: "r04-trace-exemple-condition",
  titre: "Trace guidée - Des conditions",
  notions: ["if", "elif", "else", "Lignes sautées"],
  code: `
a = 42
if a > 100:
    print('a est grand')
elif a > 10:
    print('a est moyen')
elif a > 1:
    print('a est petit')
else:
    print('a est très petit')

if a == 0:
    print('a est nul')
else:
    print('fin')
`,
  portees: [{ nom: "globale", variables: ["a"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["42"] }, explication: "La variable `a` est créée." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["42"] }, explication: "Tester une condition ne change aucune variable et n'affiche rien." },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["42"] }, explication: "La ligne du `elif` teste une condition : elle est notée." },
    { ligne: 5, contexte: "globale", valeurs: { globale: ["42"] }, affichage: "a est moyen", explication: "C'est le seul bloc exécuté de ce `if`/`elif`/`else`." },
    { ligne: 11, contexte: "globale", valeurs: { globale: ["42"] }, explication: "C'est un **nouveau** `if`, indépendant du premier : sa condition est testée." },
    { ligne: 14, contexte: "globale", valeurs: { globale: ["42"] }, affichage: "fin", explication: "Le bloc du `else` est exécuté, et le programme est terminé." },
  ],
};

const tantQue: TraceExercice = {
  id: "r04-trace-exemple-while",
  titre: "Trace guidée - Une boucle while",
  notions: ["Boucle while", "Condition", "Compteur"],
  code: `
i = 0
while i < 2:
    print(f'i vaut {i}')
    i = i + 1
print("fin")
`,
  portees: [{ nom: "globale", variables: ["i"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["0"] }, explication: "Le compteur `i` est créé." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["0"] }, explication: "Tester la condition ne change pas `i`." },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["0"] }, affichage: "i vaut 0" },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["1"] }, explication: "`i` vaut maintenant `1` : le premier tour est terminé." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["1"] }, explication: "La ligne 2 est notée une deuxième fois : une ligne du tableau par ligne **exécutée**." },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["1"] }, affichage: "i vaut 1" },
    { ligne: 4, contexte: "globale", valeurs: { globale: ["2"] }, explication: "`i` vaut maintenant `2` : le deuxième tour est terminé." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["2"] }, explication: "C'est la **dernière vérification** : la ligne qu'on oublie le plus souvent!" },
    { ligne: 5, contexte: "globale", valeurs: { globale: ["2"] }, affichage: "fin", explication: "Après la boucle, `i` garde sa dernière valeur." },
  ],
};

const pour: TraceExercice = {
  id: "r05-trace-exemple-for",
  titre: "Trace guidée - Une boucle for",
  notions: ["Boucle for", "range()", "Variable de boucle"],
  code: `
for j in range(2):
    print(f'j vaut {j}')
print("fin")
`,
  portees: [{ nom: "globale", variables: ["j"] }],
  etapes: [
    { ligne: 1, contexte: "globale", valeurs: { globale: ["0"] }, explication: "Le `for` a créé `j` et lui a donné sa première valeur." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["0"] }, affichage: "j vaut 0", explication: "Le premier tour est terminé." },
    { ligne: 1, contexte: "globale", valeurs: { globale: ["1"] }, explication: "`j` a reçu la valeur suivante, sans aucun `j = j + 1` : le `for` s'en occupe." },
    { ligne: 2, contexte: "globale", valeurs: { globale: ["1"] }, affichage: "j vaut 1", explication: "Le deuxième tour est terminé." },
    { ligne: 1, contexte: "globale", valeurs: { globale: ["1"] }, explication: "C'est la **dernière vérification** : il n'y a plus de valeur, donc `j` garde la valeur `1`." },
    { ligne: 3, contexte: "globale", valeurs: { globale: ["1"] }, affichage: "fin", explication: "Le programme est terminé." },
  ],
};

export const EXEMPLES = { simple, variables, fonctions, portee, condition, tantQue, pour };
export type NomExemple = keyof typeof EXEMPLES;

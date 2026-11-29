"""
Produit la trace d'exécution d'un programme Python selon les conventions du cours
(voir la recette « Produire une trace ») :

- une ligne de trace par ligne exécutée, dans l'ordre du débogueur;
- les lignes `def` (et `class`, décorateurs) et `import` ne sont pas notées;
- les valeurs notées sont celles APRÈS l'exécution de la ligne;
- une ligne qui appelle une fonction est notée avant l'appel (valeurs avant l'affectation),
  puis de nouveau au retour de la fonction, sauf si l'appel est une instruction seule
  (ex. `ma_fonction(100)`), où il n'y a plus rien à faire au retour. Avec l'option
  `--retour-appels-seuls`, la ligne d'un appel seul est aussi notée au retour (comme le débogueur);
- seules les variables de la portée globale et celles du contexte courant ont une valeur.

Usage : python trace_python.py [--retour-appels-seuls] < programme.py   →   JSON sur la sortie standard :
  { "portees": [{"nom": "globale", "variables": [...]}, ...],
    "lignes": [{"ligne": 6, "contexte": "globale", "valeurs": {"globale": {"x": "5"}}, "affichage": ""}],
    "sortie": "..." }
"""
import ast
import io
import json
import sys
import types

FICHIER = "<trace>"


def main():
    retour_appels_seuls = "--retour-appels-seuls" in sys.argv
    source = sys.stdin.read()
    arbre = ast.parse(source)

    # Lignes à ne pas noter (définitions) et lignes contenant un appel « seul ».
    lignes_ignorees = set()
    appels_seuls = {}  # ligne → nom de la fonction appelée seule sur cette ligne
    for noeud in ast.walk(arbre):
        if isinstance(noeud, (ast.Import, ast.ImportFrom)):
            lignes_ignorees.add(noeud.lineno)
        if isinstance(noeud, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            lignes_ignorees.add(noeud.lineno)
            for deco in noeud.decorator_list:
                lignes_ignorees.add(deco.lineno)
        if isinstance(noeud, ast.Expr) and isinstance(noeud.value, ast.Call):
            f = noeud.value.func
            nom = f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else None
            if nom:
                appels_seuls[noeud.lineno] = nom

    code = compile(source, FICHIER, "exec")
    globales = {"__name__": "__main__"}
    tampon = io.StringIO()

    lignes = []
    portees = {"globale": []}  # nom → variables dans l'ordre d'apparition
    en_cours = [None]  # ligne de trace en attente : (ligne, cadre, position dans le tampon)

    def visibles(espace):
        return {
            k: v
            for k, v in espace.items()
            if not k.startswith("__")
            and not isinstance(v, (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, type))
        }

    def noter_variables(portee, espace):
        liste = portees.setdefault(portee, [])
        for k in espace:
            if k not in liste:
                liste.append(k)

    def vider():
        """Termine la ligne de trace en attente avec l'état courant."""
        if en_cours[0] is None:
            return
        ligne, cadre, debut = en_cours[0]
        en_cours[0] = None
        contexte = "globale" if cadre.f_code.co_name == "<module>" else cadre.f_code.co_name
        valeurs = {}
        g = visibles(cadre.f_globals)
        noter_variables("globale", g)
        valeurs["globale"] = {k: repr(v) for k, v in g.items()}
        if contexte != "globale":
            loc = visibles(dict(cadre.f_locals))
            noter_variables(contexte, loc)
            valeurs[contexte] = {k: repr(v) for k, v in loc.items()}
        affichage = tampon.getvalue()[debut:]
        if affichage.endswith("\n"):
            affichage = affichage[:-1]
        lignes.append({"ligne": ligne, "contexte": contexte, "valeurs": valeurs, "affichage": affichage})

    def commencer(ligne, cadre):
        en_cours[0] = (ligne, cadre, len(tampon.getvalue()))

    def locale(cadre, evenement, arg):
        if evenement == "line":
            vider()
            if cadre.f_lineno not in lignes_ignorees:
                commencer(cadre.f_lineno, cadre)
        elif evenement == "return":
            vider()
            appelant = cadre.f_back
            if cadre.f_code.co_name != "<module>" and appelant and appelant.f_code.co_filename == FICHIER:
                if retour_appels_seuls or appels_seuls.get(appelant.f_lineno) != cadre.f_code.co_name:
                    commencer(appelant.f_lineno, appelant)
        return locale

    def globale(cadre, evenement, arg):
        if cadre.f_code.co_filename != FICHIER:
            return None
        if evenement == "call":
            vider()
        return locale

    sortie_originale = sys.stdout
    sys.stdout = tampon
    try:
        sys.settrace(globale)
        exec(code, globales)
    finally:
        sys.settrace(None)
        sys.stdout = sortie_originale
    vider()

    resultat = {
        "portees": [{"nom": nom, "variables": variables} for nom, variables in portees.items()],
        "lignes": lignes,
        "sortie": tampon.getvalue(),
    }
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(resultat, ensure_ascii=False))


main()

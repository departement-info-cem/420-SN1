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

Ce fichier sert à deux endroits :
- en ligne de commande, pour les tests (src/components/Evaluations/traceAuto.test.mjs) ou un essai :
    python trace_python.py [--retour-appels-seuls] < programme.py   →   JSON sur la sortie standard;
- dans le navigateur, avec Pyodide, pour exécuter pas à pas les exemples du site et calculer la solution des traces dans les éditeurs
  (src/components/ExecutionPasAPas) : la fonction `tracer()` est appelée directement.

Résultat :
  { "portees": [{"nom": "globale", "variables": [...]}, ...],
    "lignes": [{"ligne": 6, "contexte": "globale", "valeurs": {"globale": {"x": "5"}}, "affichage": "",
                "renvoi": "..." (au retour d'une fonction), "erreur": true (ligne qui a levé l'erreur)}],
    "sortie": "...",
    "erreur": null | {"type": "NameError", "message": "...", "ligne": 3},
    "entreeManquante": null | {"invite": "Votre âge : "},
    "limiteAtteinte": false }
"""
import ast
import builtins
import io
import json
import sys
import types

FICHIER = "<trace>"


class _EntreeManquante(Exception):
    """input() appelé alors qu'aucune valeur n'a été fournie : le navigateur demande la valeur et relance."""


class _LimiteAtteinte(Exception):
    """Trop d'étapes (boucle infinie?)."""


def _valeur(v):
    """Valeur notée dans la trace : repr(), sauf pour un tableau pandas (trop grand pour une case) : ses dimensions."""
    if type(v).__module__.split(".")[0] == "pandas":
        if type(v).__name__ == "DataFrame":
            return f"DataFrame ({v.shape[0]} lignes × {v.shape[1]} colonnes)"
        if type(v).__name__ == "Series":
            return f"Series ({len(v)} valeurs)"
    return repr(v)


def tracer(source, retour_appels_seuls=False, entrees=None, max_etapes=None, prealable=""):
    """Trace `source`. `prealable` : code exécuté avant, sans être tracé (ex. les données communes d'un contrôle)."""
    entrees = list(entrees or [])
    resultat = {"portees": [], "lignes": [], "sortie": "", "erreur": None, "entreeManquante": None, "limiteAtteinte": False}

    try:
        arbre = ast.parse(source)
    except SyntaxError as e:
        resultat["erreur"] = {"type": type(e).__name__, "message": e.msg, "ligne": e.lineno}
        return resultat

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
    tampon = io.StringIO()

    def faux_input(invite=""):
        if not entrees:
            raise _EntreeManquante(str(invite))
        valeur = str(entrees.pop(0))
        # Comme dans la console : l'invite, puis la valeur tapée par l'utilisateur.
        tampon.write(str(invite) + valeur + "\n")
        return valeur

    globales = {"__name__": "__main__", "__builtins__": dict(vars(builtins), input=faux_input)}

    if prealable:
        exec(compile(prealable, "<prealable>", "exec"), globales)

    lignes = resultat["lignes"]
    portees = {"globale": []}  # nom → variables dans l'ordre d'apparition
    en_cours = [None]  # ligne de trace en attente : (ligne, cadre, position dans le tampon, extras)
    etat = {"exception": False}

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

    def vider(erreur=False):
        """Termine la ligne de trace en attente avec l'état courant."""
        if en_cours[0] is None:
            return
        ligne, cadre, debut, extras = en_cours[0]
        en_cours[0] = None
        contexte = "globale" if cadre.f_code.co_name == "<module>" else cadre.f_code.co_name
        valeurs = {}
        g = visibles(cadre.f_globals)
        noter_variables("globale", g)
        valeurs["globale"] = {k: _valeur(v) for k, v in g.items()}
        if contexte != "globale":
            loc = visibles(dict(cadre.f_locals))
            noter_variables(contexte, loc)
            valeurs[contexte] = {k: _valeur(v) for k, v in loc.items()}
        affichage = tampon.getvalue()[debut:]
        if affichage.endswith("\n"):
            affichage = affichage[:-1]
        entree = {"ligne": ligne, "contexte": contexte, "valeurs": valeurs, "affichage": affichage, **extras}
        if erreur:
            entree["erreur"] = True
        lignes.append(entree)
        if max_etapes and len(lignes) >= max_etapes:
            raise _LimiteAtteinte()

    def commencer(ligne, cadre, **extras):
        en_cours[0] = (ligne, cadre, len(tampon.getvalue()), extras)

    def locale(cadre, evenement, arg):
        if evenement == "line":
            etat["exception"] = False
            vider()
            if cadre.f_lineno not in lignes_ignorees:
                commencer(cadre.f_lineno, cadre)
        elif evenement == "exception":
            etat["exception"] = True
        elif evenement == "return":
            if etat["exception"]:
                # L'erreur remonte : la fonction ne renvoie rien, l'appelant ne reprend pas.
                return locale
            vider()
            appelant = cadre.f_back
            if cadre.f_code.co_name != "<module>" and appelant and appelant.f_code.co_filename == FICHIER:
                if retour_appels_seuls or appels_seuls.get(appelant.f_lineno) != cadre.f_code.co_name:
                    commencer(appelant.f_lineno, appelant, renvoi=_valeur(arg), fonction=cadre.f_code.co_name)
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
    except _EntreeManquante as e:
        en_cours[0] = None
        resultat["entreeManquante"] = {"invite": str(e)}
    except _LimiteAtteinte:
        en_cours[0] = None
        resultat["limiteAtteinte"] = True
    except BaseException as e:  # erreur du programme : la trace s'arrête à la ligne fautive
        sys.settrace(None)
        ligne = None
        tb = e.__traceback__
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == FICHIER:
                ligne = tb.tb_lineno
            tb = tb.tb_next
        try:
            vider(erreur=True)
        except _LimiteAtteinte:
            pass
        resultat["erreur"] = {"type": type(e).__name__, "message": str(e), "ligne": ligne}
    finally:
        sys.settrace(None)
        sys.stdout = sortie_originale
    try:
        vider()
    except _LimiteAtteinte:
        resultat["limiteAtteinte"] = True

    resultat["portees"] = [{"nom": nom, "variables": variables} for nom, variables in portees.items()]
    resultat["sortie"] = tampon.getvalue()
    return resultat


def main():
    resultat = tracer(sys.stdin.read(), retour_appels_seuls="--retour-appels-seuls" in sys.argv)
    if resultat["erreur"] or resultat["entreeManquante"]:
        print(json.dumps(resultat["erreur"] or resultat["entreeManquante"], ensure_ascii=False), file=sys.stderr)
        sys.exit(1)
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(resultat, ensure_ascii=False))


if __name__ == "__main__":
    main()

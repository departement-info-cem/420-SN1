#!/usr/bin/env python
"""Inventaire Pandas / fichiers dans le cours 420-SN1 (analyse syntaxique ast).
Usage: python -I analyse.py <racine_depot> <dossier_sortie>
N'écrit RIEN dans le dépôt analysé (sauf le dossier de sortie demandé)."""
import ast, csv, inspect, importlib, json, re, sys, textwrap, collections, os, io
from pathlib import Path

RACINE = Path(sys.argv[1]).resolve()
SORTIE = Path(sys.argv[2]).resolve()
WEB = RACINE / "web"

# ---------------------------------------------------------------- corpus
CORPUS_MD = [("web/docs/01-cours", "cours"), ("web/docs/02-tp", "tp"), ("web/docs/tp_archives_idees", "archives")]
FICHIERS_PY = ["web/static/ressources/tp1/autocorrection.py", "web/static/ressources/tp2/autocorrecteur.py",
               "web/scripts/trace_python.py"]
NOTEBOOKS = sorted(str(p.relative_to(RACINE)).replace("\\", "/") for p in (WEB / "static/ressources/notebooks").glob("*.ipynb"))

PD_METHODES_DISTINCTES = set("""head tail info describe groupby agg aggregate value_counts dropna fillna drop_duplicates
sort_values sort_index reset_index set_index rename drop merge concat apply map astype isna isnull notna notnull to_csv
to_excel to_json unique nunique corr query iterrows itertuples pivot_table plot hist boxplot isin between nlargest nsmallest
idxmax idxmin duplicated mode cumsum replace to_numpy to_list tolist transform filter melt pivot crosstab cut qcut
select_dtypes nlargest rolling expanding sample squeeze""".split())
PD_ATTRS = set("shape columns index dtypes values T size ndim empty loc iloc at iat str dt".split())
NON_PD_RETOUR = {"tolist", "to_list", "to_numpy", "to_dict", "to_string", "item", "to_csv", "to_json", "to_excel", "info", "plot", "hist"}
FICHIER_METHODES = {"read", "readline", "readlines", "write", "writelines", "close", "seek", "tell", "flush", "truncate"}
EXC_FICHIERS = {"FileNotFoundError", "OSError", "IOError", "PermissionError", "IsADirectoryError", "FileExistsError",
                "NotADirectoryError", "UnicodeDecodeError", "UnicodeEncodeError", "JSONDecodeError", "EOFError"}
MOD_FICHIERS = {"os", "csv", "json", "pickle", "shutil", "glob", "pathlib", "io", "tempfile", "zipfile", "gzip"}
OS_EXCLUS = {"system", "getenv", "environ", "getpid", "urandom", "cpu_count"}
NP_FICHIERS = {"load", "save", "savez", "savez_compressed", "loadtxt", "savetxt", "genfromtxt", "fromfile", "tofile"}
PLT_FICHIERS = {"savefig", "imread", "imsave"}
PATH_METHODES = {"exists", "read_text", "write_text", "read_bytes", "write_bytes", "open", "mkdir", "iterdir", "glob", "rglob",
                 "is_file", "is_dir", "unlink", "rename", "resolve", "with_suffix", "touch", "rmdir", "stat"}
PATH_RETOURNE_PATH = {"resolve", "with_suffix", "with_name", "joinpath", "absolute", "expanduser"}

# ---------------------------------------------------------------- accumulation
occ = collections.defaultdict(list)       # clef -> [(fichier, ligne, categorie, exemple, certitude)]
meta = {}                                 # clef -> dict(domaine, type, sigref)
blocs_total = collections.Counter()
partiels = []
blocs_echec = []                          # (fichier, ligne, message)
fichiers_lus = collections.Counter()
fichiers_non_lus = []
blocs_par_cle = collections.defaultdict(set)  # clef -> {(fichier, ligne_bloc)}
code_dyn = []                             # getattr/eval/exec
data_refs = collections.defaultdict(set)  # nom de fichier de données -> {fichier source}


def enreg(cle, domaine, typ, sigref, fichier, ligne, cat, ex, certain=True, bloc=None):
    meta.setdefault(cle, dict(domaine=domaine, type=typ, sigref=sigref))
    occ[cle].append((fichier, ligne, cat, ex, certain))
    if bloc is not None:
        blocs_par_cle[cle].add(bloc)


class Analyseur(ast.NodeVisitor):
    def __init__(self, source, fichier, ligne0, cat, etat, bloc):
        self.src = source
        self.lignes = source.splitlines()
        self.f, self.l0, self.cat, self.bloc = fichier, ligne0, cat, bloc
        self.e = etat                      # état persistant par fichier
        self.parents = {}
        self.vus_attr_call = set()

    # --- utilitaires
    def ligne(self, n):
        return self.l0 + n.lineno - 1

    def exemple(self, node):
        p = node
        while p is not None and not isinstance(p, ast.stmt):
            p = self.parents.get(p)
        if p is None:
            p = node
        fin = p.end_lineno if not isinstance(p, (ast.With, ast.For, ast.While, ast.If, ast.Try, ast.FunctionDef)) else getattr(node, "end_lineno", p.lineno)
        seg = self.lignes[p.lineno - 1:fin]
        seg = seg[:5]
        return "\n".join(seg).rstrip()

    def rec(self, cle, domaine, typ, sigref, node, certain=True):
        enreg(cle, domaine, typ, sigref, self.f, self.ligne(node), self.cat, self.exemple(node), certain, self.bloc)

    def est_alias_pd(self, n):
        return isinstance(n, ast.Name) and n.id in self.e["pd"]

    def est_pd(self, n):
        """L'expression est-elle (probablement) un DataFrame/Series/GroupBy ? -> (bool, certain)"""
        e = self.e
        if isinstance(n, ast.Name):
            return n.id in e["pdvars"]
        if isinstance(n, ast.Attribute):
            if self.est_alias_pd(n.value):
                return False
            return self.est_pd(n.value)
        if isinstance(n, ast.Subscript):
            return self.est_pd(n.value)
        if isinstance(n, ast.Call):
            f = n.func
            if isinstance(f, ast.Attribute):
                if self.est_alias_pd(f.value):
                    return True
                if f.attr in NON_PD_RETOUR:
                    return False
                return self.est_pd(f.value)
            if isinstance(f, ast.Name) and f.id in e["pdfrom"]:
                return True
        return False

    def douteux_pd(self, n):
        """Nom jamais assigné mais au nom typique d'un DataFrame."""
        r = n
        while isinstance(r, (ast.Attribute, ast.Subscript, ast.Call)):
            r = r.func if isinstance(r, ast.Call) else r.value
            if isinstance(r, ast.Attribute) and False:
                break
        return isinstance(r, ast.Name) and re.fullmatch(r"(df|data|donnees|table)\w*|\w+_df|df_\w+|serie\w*", r.id) is not None and r.id not in self.e["pdvars"]

    # --- imports
    def visit_Import(self, n):
        for a in n.names:
            if a.name == "pandas":
                self.e["pd"].add(a.asname or "pandas")
            self.e["mods"][a.asname or a.name.split(".")[0]] = a.name
        self.generic_visit(n)

    def visit_ImportFrom(self, n):
        if n.module == "pandas":
            for a in n.names:
                self.e["pdfrom"][a.asname or a.name] = a.name
        elif n.module in ("pathlib",):
            for a in n.names:
                if a.name == "Path":
                    self.e["pathnames"].add(a.asname or a.name)
        elif n.module:
            for a in n.names:
                self.e["frommod"][a.asname or a.name] = n.module + "." + a.name
        self.generic_visit(n)

    # --- affectations
    def visit_Assign(self, n):
        self.generic_visit(n)
        v = n.value
        for t in n.targets:
            if isinstance(t, ast.Name):
                if self.est_pd(v):
                    self.e["pdvars"].add(t.id)
                if isinstance(v, ast.Call) and isinstance(v.func, ast.Name) and v.func.id == "open":
                    self.e["fh"][t.id] = "fichier"
                elif isinstance(v, ast.Call) and self.nom_complet(v.func) in ("csv.writer", "csv.DictWriter"):
                    self.e["fh"][t.id] = self.nom_complet(v.func)
                elif isinstance(v, ast.Call) and self.nom_complet(v.func) in ("csv.reader", "csv.DictReader"):
                    self.e["fh"][t.id] = self.nom_complet(v.func)
                elif self.est_path(v):
                    self.e["pathvars"].add(t.id)
            elif isinstance(t, ast.Tuple):
                pass

    def visit_AugAssign(self, n):
        self.generic_visit(n)

    def visit_With(self, n):
        for it in n.items:
            c = it.context_expr
            if isinstance(c, ast.Call) and isinstance(c.func, ast.Name) and c.func.id == "open":
                self.rec("with open(...) as", "fichiers", "construction", None, n)
                if isinstance(it.optional_vars, ast.Name):
                    self.e["fh"][it.optional_vars.id] = "fichier"
            elif isinstance(c, ast.Call) and isinstance(c.func, ast.Attribute) and c.func.attr == "open" and self.est_path(c.func.value):
                self.rec("with Path.open(...) as", "fichiers", "construction", None, n)
                if isinstance(it.optional_vars, ast.Name):
                    self.e["fh"][it.optional_vars.id] = "fichier"
        self.generic_visit(n)

    visit_AsyncWith = visit_With

    def visit_For(self, n):
        self.generic_visit(n)

    # --- noms
    def nom_complet(self, n):
        """a.b.c -> 'a.b.c' avec alias de module résolus ; None sinon."""
        parts = []
        while isinstance(n, ast.Attribute):
            parts.append(n.attr)
            n = n.value
        if isinstance(n, ast.Name):
            base = self.e["mods"].get(n.id, self.e["frommod"].get(n.id, n.id))
            parts.append(base)
            return ".".join(reversed(parts))
        return None

    def est_path(self, n):
        if isinstance(n, ast.Name):
            return n.id in self.e["pathvars"]
        if isinstance(n, ast.Call):
            f = n.func
            if isinstance(f, ast.Name) and f.id in self.e["pathnames"]:
                return True
            nc = self.nom_complet(f)
            if nc in ("pathlib.Path", "Path"):
                return True
            if isinstance(f, ast.Attribute) and f.attr in PATH_RETOURNE_PATH:
                return self.est_path(f.value)
        if isinstance(n, ast.BinOp) and isinstance(n.op, ast.Div):
            return self.est_path(n.left)
        if isinstance(n, ast.Attribute) and n.attr in ("parent", "stem"):
            return self.est_path(n.value)
        return False

    # --- appels
    def visit_Call(self, n):
        f = n.func
        e = self.e
        cat_certain = True
        if isinstance(f, ast.Name) and f.id in ("getattr", "eval", "exec", "__import__"):
            code_dyn.append((self.f, self.ligne(n), f.id))
        # ---- fonctions pandas importées par from
        if isinstance(f, ast.Name) and f.id in e["pdfrom"]:
            nom = e["pdfrom"][f.id]
            self.rec(f"pd.{nom}", "pandas", "fonction", f"pandas:{nom}", n)
        # ---- open
        if isinstance(f, ast.Name) and f.id == "open":
            self.rec("open", "fichiers", "fonction", "builtins:open", n)
            mode = None
            if len(n.args) >= 2 and isinstance(n.args[1], ast.Constant):
                mode = n.args[1].value
            for k in n.keywords:
                if k.arg == "mode" and isinstance(k.value, ast.Constant):
                    mode = k.value.value
                if k.arg in ("encoding", "newline", "errors"):
                    self.rec(f"open(..., {k.arg}=...)", "fichiers", "paramètre", None, n)
            if mode is None:
                self.rec('open — mode par défaut (omis)', "fichiers", "mode", None, n)
            else:
                self.rec(f'open — mode "{mode}"', "fichiers", "mode", None, n)
            if n.args and isinstance(n.args[0], ast.Constant) and isinstance(n.args[0].value, str):
                data_refs[n.args[0].value].add(self.f)
        # ---- appels de type a.b(...)
        if isinstance(f, ast.Attribute):
            nc = self.nom_complet(f)
            base = f.value
            # module pandas
            if self.est_alias_pd(base):
                self.rec(f"pd.{f.attr}", "pandas", "fonction", f"pandas:{f.attr}", n)
                if f.attr in ("read_csv", "read_excel", "read_json") and n.args and isinstance(n.args[0], ast.Constant):
                    data_refs[str(n.args[0].value)].add(self.f)
            # accesseurs .str / .dt
            elif isinstance(base, ast.Attribute) and base.attr in ("str", "dt") and self.est_pd(base.value):
                self.rec(f".{base.attr}.{f.attr}()", "pandas", "méthode (accesseur)", f"acc:{base.attr}:{f.attr}", n)
            # fichier / csv
            elif isinstance(base, ast.Name) and base.id in e["fh"]:
                kind = e["fh"][base.id]
                if kind == "fichier" and f.attr in FICHIER_METHODES:
                    self.rec(f"fichier.{f.attr}()", "fichiers", "méthode (fichier)", f"io:{f.attr}", n)
                elif kind in ("csv.writer", "csv.DictWriter"):
                    self.rec(f"{kind}.{f.attr}()", "fichiers", "méthode (csv)", f"csvw:{kind}:{f.attr}", n)
            # pathlib
            elif self.est_path(base) and f.attr in PATH_METHODES | PATH_RETOURNE_PATH | {"joinpath"}:
                self.rec(f"Path.{f.attr}()", "fichiers", "méthode (pathlib)", f"pathlib:{f.attr}", n)
            # modules fichiers
            elif nc and nc.split(".")[0] in MOD_FICHIERS:
                racine = nc.split(".")[0]
                if not (racine == "os" and nc.split(".")[-1] in OS_EXCLUS) and not (racine == "io" and False):
                    # pathlib.Path(...) construit un objet : l'enregistrer comme constructeur
                    self.rec(nc + ("()" if False else ""), "fichiers", "fonction", f"mod:{nc}", n)
            elif nc and nc.startswith("numpy.") and f.attr in NP_FICHIERS and nc.count(".") == 1:
                self.rec(f"np.{f.attr}", "fichiers", "fonction (NumPy)", f"mod:numpy.{f.attr}", n)
                if n.args and isinstance(n.args[0], ast.Constant) and isinstance(n.args[0].value, str):
                    data_refs[n.args[0].value].add(self.f)
            elif nc and nc.startswith("matplotlib.pyplot.") and f.attr in PLT_FICHIERS:
                self.rec(f"plt.{f.attr}", "fichiers", "fonction (matplotlib)", f"mod:matplotlib.pyplot.{f.attr}", n)
            elif nc and nc.endswith("Image.open") or (nc and nc.endswith("Image.save")):
                self.rec(nc.split(".")[-2] + "." + f.attr, "fichiers", "fonction (PIL)", None, n)
            # méthodes de DataFrame/Series/GroupBy
            elif self.est_pd(base):
                self.rec(f".{f.attr}()", "pandas", "méthode", f"m:{f.attr}", n)
            elif f.attr in PD_METHODES_DISTINCTES and self.douteux_pd(base):
                self.rec(f".{f.attr}()", "pandas", "méthode", f"m:{f.attr}", n, certain=False)
        elif isinstance(f, ast.Name) and f.id in e["pathnames"]:
            self.rec("Path(...)", "fichiers", "constructeur (pathlib)", "pathlib:Path", n)
        self.generic_visit(n)

    def visit_Attribute(self, n):
        # attributs / indexeurs (hors position d'appel : géré ici si le parent n'est pas un Call.func)
        p = self.parents.get(n)
        est_func = isinstance(p, ast.Call) and p.func is n
        if not est_func and n.attr in PD_ATTRS and not self.est_alias_pd(n.value):
            if self.est_pd(n.value):
                sub = isinstance(p, ast.Subscript) and p.value is n
                if n.attr in ("loc", "iloc", "at", "iat"):
                    if sub:
                        self.rec(f".{n.attr}[...]", "pandas", "indexeur", f"a:{n.attr}", n)
                elif n.attr in ("str", "dt"):
                    pass
                else:
                    self.rec(f".{n.attr}", "pandas", "attribut", f"a:{n.attr}", n)
            elif n.attr in ("shape", "columns", "dtypes") and self.douteux_pd(n.value):
                self.rec(f".{n.attr}", "pandas", "attribut", f"a:{n.attr}", n, certain=False)
        self.generic_visit(n)

    def visit_Subscript(self, n):
        v = n.value
        if not (isinstance(v, ast.Attribute) and v.attr in ("loc", "iloc", "at", "iat")):
            if self.est_pd(v):
                self.rec("Sélection / filtrage par crochets", "pandas", "opération", None, n)
            elif self.douteux_pd(v):
                self.rec("Sélection / filtrage par crochets", "pandas", "opération", None, n, certain=False)
        self.generic_visit(n)

    def visit_ExceptHandler(self, n):
        types = []
        if isinstance(n.type, ast.Tuple):
            types = list(n.type.elts)
        elif n.type is not None:
            types = [n.type]
        for t in types:
            nom = t.attr if isinstance(t, ast.Attribute) else getattr(t, "id", None)
            if nom in EXC_FICHIERS:
                self.rec(f"except {nom}", "fichiers", "exception", None, n)
        self.generic_visit(n)

    def lancer(self, arbre):
        for p in ast.walk(arbre):
            for c in ast.iter_child_nodes(p):
                self.parents[c] = p
        self.visit(arbre)


def nouvel_etat():
    return dict(pd=set(), pdvars=set(), pdfrom={}, mods={}, frommod={}, fh={}, pathvars=set(), pathnames=set())


def analyser_code(source, fichier, ligne0, cat, etat, bloc):
    lignes = []
    for l in source.splitlines():
        if re.match(r"^\s*[%!]", l):   # magics Jupyter
            lignes.append("")
        else:
            lignes.append(l)
    src = "\n".join(lignes)
    blocs_total[cat] += 1
    arbre = None
    msg0 = None
    for _ in range(4):
        try:
            arbre = ast.parse(src)
            break
        except SyntaxError as ex:
            if msg0 is None:
                msg0 = f"{ex.msg} (l.{ex.lineno})"
            if ex.lineno and ex.lineno > 1:
                src = "\n".join(src.splitlines()[:ex.lineno - 1])   # on garde le préfixe analysable
            else:
                break
    if arbre is None:
        blocs_echec.append((fichier, ligne0, msg0, cat, src))
        return False
    if msg0 is not None:
        partiels.append((fichier, ligne0, msg0))
    Analyseur(src, fichier, ligne0, cat, etat, bloc).lancer(arbre)
    return True


# ---------------------------------------------------------------- lecture des .md/.mdx
RE_OUV = re.compile(r"^\s*(:{3,})([A-Za-z][\w-]*)(?:\[(.*)\]|\s+(.*))?\s*$")
RE_FERM = re.compile(r"^\s*(:{3,})\s*$")
RE_EX = re.compile(r"^\s*(?:info|tip|note)\s*$")
RE_FENCE = re.compile(r"^(\s*)```(.*)$")
exercices_info = []   # dict(fichier, titre, ligne, tokens)
mentions = collections.defaultdict(lambda: collections.defaultdict(int))   # token -> {fichier: n}
mentions_ex = collections.defaultdict(set)   # (fichier,titre) -> tokens

def lire_md(chemin, cat_base):
    rel = str(chemin.relative_to(RACINE)).replace("\\", "/")
    try:
        texte = chemin.read_text(encoding="utf-8")
    except Exception as ex:
        fichiers_non_lus.append((rel, str(ex)))
        return
    fichiers_lus[chemin.suffix] += 1
    lignes = texte.splitlines()
    pile = []     # (nb_deux_points, est_exercice, titre)
    etat = nouvel_etat()
    i = 0
    cur_ex = None
    while i < len(lignes):
        l = lignes[i]
        m = RE_FENCE.match(l)
        if m:
            lang = m.group(2).strip().split()[0] if m.group(2).strip() else ""
            j = i + 1
            corps = []
            while j < len(lignes) and not re.match(r"^\s*```\s*$", lignes[j]):
                corps.append(lignes[j]); j += 1
            if lang in ("python", "py", ""):
                cat = "exercice" if any(p[1] for p in pile) else cat_base
                ind = len(m.group(1)); src = "\n".join(c[ind:] if c[:ind].strip() == "" else c.lstrip() for c in corps)
                ok = analyser_code(src, rel, i + 2, cat, etat, (rel, i + 2)) if (lang or re.search(r"\b(import|print|def|for|=|\()", src)) else False
                if not lang and not ok:
                    # bloc sans langage qui n'est pas du Python (sortie, trace...) : retiré des échecs
                    if blocs_echec and blocs_echec[-1][1] == i + 2 and blocs_echec[-1][0] == rel:
                        blocs_echec.pop(); blocs_total[cat] -= 1
            elif lang in ("csv", "json"):
                data_refs.setdefault(f"(bloc {lang} dans {rel})", set()).add(rel)
            i = j + 1
            continue
        mo = RE_OUV.match(l)
        mf = RE_FERM.match(l)
        if mf:
            n = len(mf.group(1))
            while pile and pile[-1][0] != n:
                pile.pop()
            if pile:
                pile.pop()
        elif mo:
            n = len(mo.group(1)); typ = mo.group(2); titre = (mo.group(3) or mo.group(4) or "").strip()
            est_ex = bool(re.match(r"^(info|tip|note)$", typ)) and re.match(r"^Exercice\s*[-–—]", titre, re.I) is not None
            pile.append((n, est_ex, titre))
            if est_ex:
                cur_ex = dict(fichier=rel, titre=re.sub(r"[`*]", "", titre), ligne=i + 1)
                exercices_info.append(cur_ex)
        else:
            if any(p[1] for p in pile):
                for tok in re.findall(r"`([^`\n]+)`", l):
                    tok = tok.strip()
                    mt = re.match(r"^([A-Za-z_][\w\.]*)\(", tok)
                    if mt:
                        mentions[mt.group(1)][rel] += 1
                        mentions_ex[(rel, exercices_info[-1]["titre"] if exercices_info else "")].add(mt.group(1))
        i += 1


def lire_py(chemin, cat):
    rel = str(chemin.relative_to(RACINE)).replace("\\", "/")
    try:
        src = chemin.read_text(encoding="utf-8")
    except Exception as ex:
        fichiers_non_lus.append((rel, str(ex))); return
    fichiers_lus[".py"] += 1
    analyser_code(src, rel, 1, cat, nouvel_etat(), (rel, 1))


def lire_nb(chemin):
    rel = str(chemin.relative_to(RACINE)).replace("\\", "/")
    try:
        nb = json.loads(chemin.read_text(encoding="utf-8"))
    except Exception as ex:
        fichiers_non_lus.append((rel, str(ex))); return
    fichiers_lus[".ipynb"] += 1
    etat = nouvel_etat()
    for k, c in enumerate(nb.get("cells", [])):
        if c.get("cell_type") == "code":
            analyser_code("".join(c.get("source", [])), rel, 1, "ressource", etat, (rel, k))


for dossier, cat in CORPUS_MD:
    for p in sorted((RACINE / dossier).rglob("*")):
        if p.suffix in (".md", ".mdx"):
            lire_md(p, cat)
for f in FICHIERS_PY:
    if f.startswith("web/scripts"):
        continue   # outil interne du site (pas un contenu de cours)
    lire_py(RACINE / f, "ressource")
for f in NOTEBOOKS:
    lire_nb(RACINE / f)

# fichiers existants mais non analysés (pour « Limites »)
non_analyses = []
for p in sorted((WEB / "static").rglob("*")):
    if p.suffix in (".pdf", ".zip"):
        non_analyses.append(str(p.relative_to(RACINE)).replace("\\", "/"))

# ---------------------------------------------------------------- signatures
import pandas as pd
import numpy as np
VERSIONS = f"Python {sys.version.split()[0]}, pandas {pd.__version__}, numpy {np.__version__}"
from pandas.core.groupby import DataFrameGroupBy, SeriesGroupBy

def sig_de(obj, nom):
    try:
        return f"{nom}{inspect.signature(obj)}"
    except (ValueError, TypeError):
        d = (getattr(obj, "__doc__", "") or "").strip().splitlines()
        t = getattr(obj, "__text_signature__", None)
        if t:
            return f"{nom}{t}"
        return None

def signature(sigref, cle):
    if not sigref:
        return "signature non vérifiée"
    try:
        kind, *rest = sigref.split(":")
        if kind == "pandas":
            o = getattr(pd, rest[0]); return sig_de(o, f"pd.{rest[0]}") or "signature non vérifiée"
        if kind == "builtins":
            o = getattr(__import__("builtins"), rest[0]); return sig_de(o, rest[0]) or "signature non vérifiée"
        if kind == "m":
            for cls, lab in ((pd.DataFrame, "DataFrame"), (pd.Series, "Series"), (DataFrameGroupBy, "DataFrameGroupBy"), (SeriesGroupBy, "SeriesGroupBy")):
                o = getattr(cls, rest[0], None)
                if o is not None and callable(o):
                    s = sig_de(o, f"{lab}.{rest[0]}")
                    if s:
                        return s
            return "signature non vérifiée"
        if kind == "acc":
            o = getattr(getattr(pd.Series, rest[0]) .fget(pd.Series(["a"]) if rest[0] == "str" else pd.Series(pd.to_datetime(["2020-01-01"]))), rest[1], None)
            return sig_de(o, f"Series.{rest[0]}.{rest[1]}") or "signature non vérifiée"
        if kind == "a":
            o = getattr(pd.DataFrame, rest[0], None)
            return f"propriété DataFrame.{rest[0]} (pas de signature)" if isinstance(o, (property, type(None))) or True else None
        if kind == "io":
            o = getattr(io.TextIOWrapper, rest[0]); return sig_de(o, f"TextIOWrapper.{rest[0]}") or "signature non vérifiée"
        if kind == "mod":
            chemin = rest[0]
            mod, _, nom = chemin.rpartition(".")
            o = getattr(importlib.import_module(mod), nom)
            return sig_de(o, chemin.replace("numpy.", "np.", 1).replace("matplotlib.pyplot.", "plt.")) or "signature non vérifiée"
        if kind == "pathlib":
            import pathlib
            o = getattr(pathlib.Path, rest[0]); return sig_de(o, f"Path.{rest[0]}") or "signature non vérifiée"
        if kind == "csvw":
            o = getattr(csv.writer(io.StringIO()), rest[1], None)
            if o is None:
                o = getattr(csv.DictWriter(io.StringIO(), ["a"]), rest[1], None)
            return sig_de(o, f"{rest[0]}.{rest[1]}") or "signature non vérifiée"
    except Exception as ex:
        return "signature non vérifiée"
    return "signature non vérifiée"

# ---------------------------------------------------------------- agrégats
PREF = {"exercice": 0, "tp": 1, "cours": 2, "ressource": 3, "archives": 4}
lignes_tab = []
for cle, lst in occ.items():
    m = meta[cle]
    certains = [o for o in lst if o[4]]
    douteux = [o for o in lst if not o[4]]
    total = len(lst)
    fich = collections.Counter(o[0] for o in lst)
    cats = collections.Counter(o[2] for o in lst)
    lst_tri = sorted(lst, key=lambda o: (not o[4], PREF[o[2]], len(o[3]) > 300, o[0], o[1]))
    ex = lst_tri[0]
    lignes_tab.append(dict(cle=cle, domaine=m["domaine"], type=m["type"], sig=signature(m["sigref"], cle), occ=total,
                           douteux=len(douteux), fichiers=len(fich), par_fichier=fich, cats=cats, ex=ex))
lignes_tab.sort(key=lambda d: (-d["occ"], -d["fichiers"], d["cle"].lower()))

# ---- résultats vers JSON pour le générateur de rapport
sortie = dict(
    versions=VERSIONS,
    fichiers_lus=dict(fichiers_lus), blocs_total=dict(blocs_total),
    blocs_echec=[(a, b, c, d) for a, b, c, d, _ in blocs_echec],
    echec_details=[(a, b, c, d, e[:300]) for a, b, c, d, e in blocs_echec],
    partiels=partiels, non_lus=fichiers_non_lus, non_analyses=non_analyses, code_dyn=code_dyn,
    lignes=[dict(cle=d["cle"], domaine=d["domaine"], type=d["type"], sig=d["sig"], occ=d["occ"], douteux=d["douteux"],
                 fichiers=d["fichiers"], par_fichier=dict(d["par_fichier"]), cats=dict(d["cats"]),
                 ex=dict(fichier=d["ex"][0], ligne=d["ex"][1], cat=d["ex"][2], code=d["ex"][3], certain=d["ex"][4])) for d in lignes_tab],
    data_refs={k: sorted(v) for k, v in data_refs.items()},
    exercices=exercices_info,
    mentions={k: dict(v) for k, v in mentions.items()},
    mentions_ex={f"{a}||{b}": sorted(v) for (a, b), v in mentions_ex.items()},
    blocs_par_cle={k: sorted(map(list, v)) for k, v in blocs_par_cle.items()},
)
SORTIE.mkdir(parents=True, exist_ok=True)
(SORTIE / "_donnees.json").write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
print(VERSIONS)
print("fichiers lus", dict(fichiers_lus), "blocs", dict(blocs_total), "échecs", len(blocs_echec))
print("clés", len(occ), "occ totales", sum(len(v) for v in occ.values()))

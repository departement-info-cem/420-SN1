import sourceTraceur from "!!raw-loader!@site/scripts/trace_python.py";

/**
 * Exécution de Python dans le navigateur avec Pyodide (CPython compilé en WebAssembly).
 *
 * - Pyodide n'est téléchargé qu'au premier clic sur « Exécuter pas à pas » (environ 10 Mo, ensuite en cache).
 * - Il tourne dans un Web Worker : la page reste fluide et un programme trop long peut être arrêté.
 * - Le traceur est le même script que pour vérifier les traces des exercices (scripts/trace_python.py) :
 *   les conventions du cours sont donc les mêmes partout.
 */

export const VERSION_PYODIDE = "0.28.3";
const URL_PYODIDE = `https://cdn.jsdelivr.net/pyodide/v${VERSION_PYODIDE}/full/`;

/** Nombre maximal de lignes de trace (une boucle infinie s'arrête là). */
export const MAX_ETAPES = 400;
const DELAI_CHARGEMENT_MS = 90_000;
const DELAI_EXECUTION_MS = 10_000;
/** Mode direct : un calcul NumPy ou un graphique peut prendre plus de temps qu'une trace. */
const DELAI_EXECUTION_DIRECTE_MS = 20_000;
/** Taille maximale de la console en mode direct (au-delà, la sortie est tronquée). */
const MAX_SORTIE_DIRECTE = 100_000;

export interface LigneBrute {
  ligne: number;
  contexte: string;
  valeurs: Record<string, Record<string, string>>;
  affichage: string;
  /** Au retour d'une fonction : valeur renvoyée (repr) et nom de la fonction. */
  renvoi?: string;
  fonction?: string;
  /** Ligne qui a levé l'erreur. */
  erreur?: boolean;
}

export interface ResultatBrut {
  portees: { nom: string; variables: string[] }[];
  lignes: LigneBrute[];
  sortie: string;
  erreur: { type: string; message: string; ligne: number | null } | null;
  entreeManquante: { invite: string } | null;
  limiteAtteinte: boolean;
}

export interface Demande {
  code: string;
  entrees?: string[];
  retourAppelsSeuls?: boolean;
  /** Code exécuté avant le programme, sans être montré ni tracé (ex. données communes). */
  prealable?: string;
}

/** Résultat de l'exécution directe (sans trace) : la console et les graphiques Matplotlib (PNG en base64). */
export interface ResultatDirect {
  sortie: string;
  figures: string[];
  erreur: { type: string; message: string; ligne: number | null } | null;
  entreeManquante: { invite: string } | null;
  tronquee: boolean;
  /** Imports ajoutés d'office à un extrait qui utilise np, pd ou plt sans les importer. */
  importsAjoutes: string[];
}

/**
 * Exécution directe, en Python : le programme s'exécute d'un coup, sans trace (rapide, même pour une grande boucle).
 * - la console (print, erreurs, avertissements) est capturée;
 * - Matplotlib utilise le moteur « Agg » (sans fenêtre) : chaque plt.show() capture les figures ouvertes en PNG,
 *   et les figures encore ouvertes à la fin sont capturées aussi;
 * - input() lit les valeurs données d'avance; s'il en manque, l'exécution s'arrête et l'invite est renvoyée.
 */
const PY_DIRECT = `
import sys, io, os, json, base64, traceback, builtins

class _EntreeManquante(Exception):
    pass

def _compatibilite_matplotlib(matplotlib):
    # Le Matplotlib de Pyodide peut être plus ancien que celui des étudiant·es (PyCharm) :
    # boxplot(tick_labels=...) s'appelait labels=... avant Matplotlib 3.9.
    import inspect
    from matplotlib.axes import Axes
    if getattr(Axes.boxplot, "_compat_sn1", False):
        return
    if "tick_labels" in inspect.signature(Axes.boxplot).parameters:
        return
    original = Axes.boxplot
    def boxplot(self, *args, tick_labels=None, **kwargs):
        if tick_labels is not None:
            kwargs["labels"] = tick_labels
        return original(self, *args, **kwargs)
    boxplot._compat_sn1 = True
    Axes.boxplot = boxplot
    # plt.boxplot() a sa propre signature (sans **kwargs) : on l'adapte aussi.
    import matplotlib.pyplot as plt
    original_plt = plt.boxplot
    def boxplot_plt(*args, tick_labels=None, **kwargs):
        if tick_labels is not None:
            kwargs["labels"] = tick_labels
        return original_plt(*args, **kwargs)
    plt.boxplot = boxplot_plt

_IMPORTS_IMPLICITES = [
    ("np", "numpy", "import numpy as np"),
    ("pd", "pandas", "import pandas as pd"),
    ("plt", "matplotlib", "import matplotlib.pyplot as plt"),
]

def _imports_manquants(source):
    # Un extrait du cours (ex. « print(np.mean(notes)) ») suppose les imports des exemples précédents.
    import re
    ajouts = []
    for alias, module, ligne in _IMPORTS_IMPLICITES:
        utilise = re.search(r"\\b" + alias + r"\\.", source)
        importe = re.search(r"^\\s*(import|from)\\s+" + module + r"\\b", source, re.M)
        if utilise and not importe:
            ajouts.append(ligne)
    return ajouts

def _executer_direct(source, entrees, maximum):
    sortie = io.StringIO()
    figures = []
    entrees = list(entrees)
    ajouts = _imports_manquants(source)
    resultat = {"sortie": "", "figures": figures, "erreur": None, "entreeManquante": None, "tronquee": False,
                "importsAjoutes": ajouts}

    def _input(invite=""):
        sortie.write(str(invite))
        if not entrees:
            raise _EntreeManquante(str(invite))
        valeur = entrees.pop(0)
        sortie.write(valeur + "\\n")
        return valeur

    plt = None
    if "matplotlib" in source or "import matplotlib.pyplot as plt" in ajouts:
        os.environ["MPLBACKEND"] = "Agg"
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        plt.close("all")
        _compatibilite_matplotlib(matplotlib)

    def _capturer(*args, **kwargs):
        for numero in plt.get_fignums():
            tampon = io.BytesIO()
            plt.figure(numero).savefig(tampon, format="png", dpi=100, bbox_inches="tight")
            figures.append(base64.b64encode(tampon.getvalue()).decode("ascii"))
        plt.close("all")

    if plt is not None:
        plt.show = _capturer

    espace = {"__name__": "__main__", "__builtins__": builtins}
    ancien_out, ancien_err, ancien_input = sys.stdout, sys.stderr, builtins.input
    sys.stdout = sys.stderr = sortie
    builtins.input = _input
    if "pandas" in source or "import pandas as pd" in ajouts:
        # La console du navigateur se croit étroite (80 colonnes) : Pandas couperait les tableaux avec « ... ».
        # On affiche toutes les colonnes, comme dans la console de PyCharm.
        import pandas
        pandas.set_option("display.max_columns", None)
        pandas.set_option("display.width", 1000)
    try:
        if ajouts:
            exec("\\n".join(ajouts), espace)
        exec(compile(source, "programme.py", "exec"), espace)
    except _EntreeManquante as e:
        resultat["entreeManquante"] = {"invite": str(e)}
    except SystemExit:
        pass
    except SyntaxError as e:
        resultat["erreur"] = {"type": type(e).__name__, "message": str(e.msg), "ligne": e.lineno}
    except BaseException as e:
        ligne = None
        for cadre in traceback.extract_tb(e.__traceback__):
            if cadre.filename == "programme.py":
                ligne = cadre.lineno
        resultat["erreur"] = {"type": type(e).__name__, "message": str(e), "ligne": ligne}
    finally:
        sys.stdout, sys.stderr, builtins.input = ancien_out, ancien_err, ancien_input
    if plt is not None and plt.get_fignums():
        try:
            _capturer()
        except Exception:
            pass
    texte = sortie.getvalue()
    if len(texte) > maximum:
        texte = texte[:maximum]
        resultat["tronquee"] = True
    resultat["sortie"] = texte
    return json.dumps(resultat, ensure_ascii=False)
`;

/* Code du worker : chargé depuis un Blob pour ne pas dépendre de la configuration de webpack. */
const CODE_WORKER = `
let pret = null;
async function charger(traceur) {
  importScripts(${JSON.stringify(URL_PYODIDE)} + "pyodide.js");
  const pyodide = await loadPyodide({ indexURL: ${JSON.stringify(URL_PYODIDE)} });
  // Matplotlib sans fenêtre (pas de page dans un Web Worker) : aussi pour un exemple tracé pas à pas.
  pyodide.runPython("import os\\nos.environ['MPLBACKEND'] = 'Agg'");
  const ns = pyodide.toPy({ __name__: "traceur" });
  pyodide.runPython(traceur, { globals: ns });
  pyodide.runPython(
    "import json\\n" +
    "def _executer(source, retour, entrees, maximum, prealable):\\n" +
    "    return json.dumps(tracer(source, retour, list(entrees), maximum, prealable), ensure_ascii=False)\\n",
    { globals: ns }
  );
  pyodide.runPython(${JSON.stringify(PY_DIRECT)}, { globals: ns });
  return { pyodide, executer: ns.get("_executer"), executerDirect: ns.get("_executer_direct") };
}
self.onmessage = async (e) => {
  const { id, traceur, code, prealable, entrees, retourAppelsSeuls, maxEtapes, mode, maxSortie, fichiers } = e.data;
  let moteur;
  try {
    if (!pret) pret = charger(traceur);
    moteur = await pret;
  } catch (err) {
    pret = null;
    self.postMessage({ id, echec: String(err && err.message || err) });
    return;
  }
  const { pyodide, executer, executerDirect } = moteur;
  if (mode === "direct") {
    // Les modules externes (numpy, matplotlib…) peuvent être longs à télécharger : un état à part.
    self.postMessage({ id, etat: "paquets" });
    // Un extrait qui utilise np, pd ou plt sans import : ces bibliothèques sont chargées aussi.
    const implicites =
      (code.includes("np.") ? "\\nimport numpy" : "") +
      (code.includes("pd.") ? "\\nimport pandas" : "") +
      (code.includes("plt.") ? "\\nimport matplotlib" : "");
    try { await pyodide.loadPackagesFromImports(code + implicites); } catch (_) {}
    // Fichiers de données de l'exemple (ex. un CSV) : copiés dans le dossier courant du Python du navigateur.
    for (const f of fichiers || []) {
      try { pyodide.FS.writeFile(f.nom, new Uint8Array(f.donnees)); } catch (_) {}
    }
    self.postMessage({ id, etat: "execution" });
    try {
      const json = executerDirect(code, pyodide.toPy(entrees || []), maxSortie);
      self.postMessage({ id, resultat: JSON.parse(json) });
    } catch (err) {
      self.postMessage({ id, erreurInterne: String(err && err.message || err) });
    }
    return;
  }
  self.postMessage({ id, etat: "paquets" });
  try {
    // Modules externes (numpy, pandas…) : téléchargés au besoin, avant de démarrer le délai d'exécution.
    try { await pyodide.loadPackagesFromImports((prealable || "") + "\\n" + code); } catch (_) {}
    self.postMessage({ id, etat: "execution" });
    const json = executer(code, !!retourAppelsSeuls, pyodide.toPy(entrees || []), maxEtapes, prealable || "");
    self.postMessage({ id, resultat: JSON.parse(json) });
  } catch (err) {
    self.postMessage({ id, erreurInterne: String(err && err.message || err) });
  }
};
`;

let worker: Worker | null = null;
let charge = false;
let compteur = 0;

function obtenirWorker(): Worker {
  if (!worker) {
    const url = URL.createObjectURL(new Blob([CODE_WORKER], { type: "text/javascript" }));
    worker = new Worker(url);
    charge = false;
  }
  return worker;
}

function arreterWorker() {
  worker?.terminate();
  worker = null;
  charge = false;
}

/** Vrai si Pyodide est déjà prêt (l'exécution sera quasi instantanée). */
export const pyodideCharge = () => charge;

/**
 * Exécute le programme et retourne sa trace.
 * `onEtat("chargement")` est appelé pendant le téléchargement de Pyodide, `onEtat("execution")` ensuite.
 */
export function executerPython(demande: Demande, onEtat?: (etat: "chargement" | "execution") => void): Promise<ResultatBrut> {
  const w = obtenirWorker();
  const id = ++compteur;
  if (!charge) onEtat?.("chargement");
  return new Promise((resoudre, rejeter) => {
    let minuterie = window.setTimeout(expire, charge ? DELAI_EXECUTION_MS : DELAI_CHARGEMENT_MS);
    function expire() {
      w.removeEventListener("message", recevoir);
      const enChargement = !charge;
      arreterWorker();
      rejeter(
        new Error(
          enChargement
            ? "Python n'a pas pu être chargé à temps. Vérifiez votre connexion Internet, puis réessayez."
            : "Le programme prend trop de temps à s'exécuter (boucle infinie?). Il a été arrêté.",
        ),
      );
    }
    function recevoir(e: MessageEvent) {
      if (e.data.id !== id) return;
      if (e.data.etat === "paquets") {
        // Pyodide est prêt; le téléchargement des bibliothèques a son propre délai, plus long.
        charge = true;
        window.clearTimeout(minuterie);
        minuterie = window.setTimeout(expire, DELAI_CHARGEMENT_MS);
        return;
      }
      if (e.data.etat === "execution") {
        // Pyodide est prêt : le délai d'exécution repart de zéro.
        charge = true;
        onEtat?.("execution");
        window.clearTimeout(minuterie);
        minuterie = window.setTimeout(expire, DELAI_EXECUTION_MS);
        return;
      }
      window.clearTimeout(minuterie);
      w.removeEventListener("message", recevoir);
      if (e.data.echec) {
        arreterWorker();
        rejeter(new Error(`Python n'a pas pu être chargé (${e.data.echec}). Vérifiez votre connexion Internet, puis réessayez.`));
      } else if (e.data.erreurInterne) {
        rejeter(new Error(`Le programme n'a pas pu être exécuté (${e.data.erreurInterne}).`));
      } else resoudre(e.data.resultat as ResultatBrut);
    }
    w.addEventListener("message", recevoir);
    w.postMessage({ id, traceur: sourceTraceur, maxEtapes: MAX_ETAPES, ...demande });
  });
}

/**
 * Exécute le programme d'un coup, sans trace, et retourne la console et les graphiques Matplotlib.
 * `onEtat` : « chargement » (Python), « paquets » (numpy, matplotlib…), puis « execution ».
 */
export function executerDirect(
  demande: { code: string; entrees?: string[]; fichiers?: { nom: string; donnees: ArrayBuffer }[] },
  onEtat?: (etat: "chargement" | "paquets" | "execution") => void,
): Promise<ResultatDirect> {
  const w = obtenirWorker();
  const id = ++compteur;
  if (!charge) onEtat?.("chargement");
  return new Promise((resoudre, rejeter) => {
    let enExecution = false;
    let minuterie = window.setTimeout(expire, DELAI_CHARGEMENT_MS);
    function expire() {
      w.removeEventListener("message", recevoir);
      arreterWorker();
      rejeter(
        new Error(
          enExecution
            ? "Le programme prend trop de temps à s'exécuter (boucle infinie?). Il a été arrêté."
            : "Python ou une bibliothèque n'a pas pu être chargé à temps. Vérifiez votre connexion Internet, puis réessayez.",
        ),
      );
    }
    function recevoir(e: MessageEvent) {
      if (e.data.id !== id) return;
      if (e.data.etat === "paquets") {
        // Python est prêt; le téléchargement des bibliothèques peut prendre un moment.
        charge = true;
        onEtat?.("paquets");
        window.clearTimeout(minuterie);
        minuterie = window.setTimeout(expire, DELAI_CHARGEMENT_MS);
        return;
      }
      if (e.data.etat === "execution") {
        enExecution = true;
        onEtat?.("execution");
        window.clearTimeout(minuterie);
        minuterie = window.setTimeout(expire, DELAI_EXECUTION_DIRECTE_MS);
        return;
      }
      window.clearTimeout(minuterie);
      w.removeEventListener("message", recevoir);
      if (e.data.echec) {
        arreterWorker();
        rejeter(new Error(`Python n'a pas pu être chargé (${e.data.echec}). Vérifiez votre connexion Internet, puis réessayez.`));
      } else if (e.data.erreurInterne) {
        rejeter(new Error(`Le programme n'a pas pu être exécuté (${e.data.erreurInterne}).`));
      } else resoudre(e.data.resultat as ResultatDirect);
    }
    w.addEventListener("message", recevoir);
    w.postMessage({ id, traceur: sourceTraceur, mode: "direct", maxSortie: MAX_SORTIE_DIRECTE, ...demande });
  });
}

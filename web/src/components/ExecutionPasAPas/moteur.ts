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
}

/* Code du worker : chargé depuis un Blob pour ne pas dépendre de la configuration de webpack. */
const CODE_WORKER = `
let pret = null;
async function charger(traceur) {
  importScripts(${JSON.stringify(URL_PYODIDE)} + "pyodide.js");
  const pyodide = await loadPyodide({ indexURL: ${JSON.stringify(URL_PYODIDE)} });
  const ns = pyodide.toPy({ __name__: "traceur" });
  pyodide.runPython(traceur, { globals: ns });
  pyodide.runPython(
    "import json\\n" +
    "def _executer(source, retour, entrees, maximum):\\n" +
    "    return json.dumps(tracer(source, retour, list(entrees), maximum), ensure_ascii=False)\\n",
    { globals: ns }
  );
  return { pyodide, executer: ns.get("_executer") };
}
self.onmessage = async (e) => {
  const { id, traceur, code, entrees, retourAppelsSeuls, maxEtapes } = e.data;
  let moteur;
  try {
    if (!pret) pret = charger(traceur);
    moteur = await pret;
  } catch (err) {
    pret = null;
    self.postMessage({ id, echec: String(err && err.message || err) });
    return;
  }
  const { pyodide, executer } = moteur;
  self.postMessage({ id, etat: "execution" });
  try {
    // Modules externes (numpy, pandas…) : téléchargés au besoin.
    try { await pyodide.loadPackagesFromImports(code); } catch (_) {}
    const json = executer(code, !!retourAppelsSeuls, pyodide.toPy(entrees || []), maxEtapes);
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

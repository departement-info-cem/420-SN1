/**
 * Solution d'une trace calculée à partir de son code (Éditeur) : la sortie du traceur Python du cours
 * (scripts/trace_python.py, exécuté par ExecutionPasAPas/moteur.ts) mise au format du corrigé, comme le fait
 * scripts/verifier-traces.js pour les traces des pages.
 */
import type { ResultatBrut } from "../ExecutionPasAPas/moteur";
import { nomsNonOfferts } from "../TraceInteractive/noms";
import type { CorrigeTrace } from "./types";

/** Lève une erreur (message affiché à l'enseignant·e) si le programme ne donne pas une trace complète. */
export function solutionDepuis(brut: ResultatBrut, code: string): CorrigeTrace {
  if (brut.erreur) throw new Error(`${brut.erreur.type}${brut.erreur.ligne ? ` à la ligne ${brut.erreur.ligne}` : ""} : ${brut.erreur.message}`);
  if (brut.entreeManquante) throw new Error("une trace ne peut pas utiliser input().");
  if (brut.limiteAtteinte) throw new Error("trop d'étapes (boucle infinie ?).");
  // Une portée sans variable n'a pas de colonne; il en faut tout de même une dans le corrigé.
  const remplies = brut.portees.filter((p) => p.variables.length > 0);
  const portees = remplies.length ? remplies : [{ nom: "globale", variables: [] }];
  const etapes = brut.lignes.map((l) => {
    const valeurs: Record<string, (string | null)[]> = {};
    for (const p of portees) {
      const v = l.valeurs[p.nom];
      if (!v) continue;
      const liste = p.variables.map((nom) => (nom in v ? v[nom] : null));
      while (liste.length && liste[liste.length - 1] === null) liste.pop();
      if (liste.length) valeurs[p.nom] = liste;
    }
    return { ligne: l.ligne, contexte: l.contexte, valeurs, ...(l.affichage ? { affichage: l.affichage } : {}) };
  });
  // Le tableau n'accepte que les noms trouvés dans le code : la trace doit pouvoir être remplie au complet.
  const absents = nomsNonOfferts(code, { portees, etapes });
  if (absents.length) throw new Error(`l'étudiant·e ne pourrait pas choisir ${absents.join(", ")} dans le tableau. Écris ce programme autrement.`);
  return { portees, etapes };
}

/** Forme comparable : sans les explications d'étapes, les cases barrées en fin de liste ni les affichages vides. */
function forme(c: CorrigeTrace): string {
  return JSON.stringify([
    c.portees.map((p) => [p.nom, p.variables]),
    c.etapes.map((e) => [e.ligne, e.contexte, c.portees.map((p) => p.variables.map((_, i) => e.valeurs[p.nom]?.[i] ?? null)), e.affichage ?? ""]),
  ]);
}

/** Vrai si les deux corrigés notent la même chose : on garde alors celui qui est enregistré (et ses explications). */
export const memeSolution = (a: CorrigeTrace, b: CorrigeTrace): boolean => forme(a) === forme(b);

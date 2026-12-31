import { construireTrace } from "../ExecutionPasAPas/trace";
import type { TraceExercice } from "./types";

/**
 * Les corrigés des évaluations et les traces du cours n'ont pas toujours une explication par étape : on produit alors celles de l'exécution
 * pas à pas des exemples du cours (condition vraie ou fausse, tour de boucle, appel…), à partir de la solution.
 */
export function avecExplications(trace: TraceExercice, code: string): TraceExercice {
  if (trace.etapes.every((e) => e.explication)) return trace;
  const { etapes } = construireTrace(
    {
      portees: trace.portees,
      lignes: trace.etapes.map((e) => ({
        ligne: e.ligne,
        contexte: e.contexte,
        affichage: e.affichage ?? "",
        valeurs: Object.fromEntries(
          trace.portees.map((p) => [
            p.nom,
            Object.fromEntries(p.variables.flatMap((v, i) => (e.valeurs[p.nom]?.[i] != null ? [[v, e.valeurs[p.nom][i] as string]] : []))),
          ]),
        ),
      })),
      sortie: "",
      erreur: null,
      entreeManquante: null,
      limiteAtteinte: false,
    },
    code,
  );
  return { ...trace, etapes: trace.etapes.map((e, i) => ({ ...e, explication: e.explication ?? etapes[i].explication })) };
}

import type { TraceExercice } from "./types";

/** Trace d'une rencontre, modifiée dans l'éditeur des traces (../EditeurTraces). */
export interface TraceCours extends TraceExercice {
  /** Texte montré au-dessus de la trace (markdown). */
  introduction?: string;
  /** Notions de la carte des notions où la trace sert d'indice (`id` dans ../Notions/notionsCours.ts). */
  notionsCarte?: string[];
  /** Placée ailleurs dans la page du cours (`<TracesDuCours id="…">`), donc hors de la liste des activités à faire à la maison. */
  page?: true;
  /** Plus montrée. Jamais effacée : le travail des étudiant·es est rangé sous son `id`. */
  retiree?: true;
}

/** Contenu d'un document tracesCours/{rXX}; `traces` : dans l'ordre d'affichage. */
export interface TracesRencontre {
  id: string;
  traces: TraceCours[];
}

export function tracesDepuis(json: string, id: string): TracesRencontre {
  const r = JSON.parse(json) as TracesRencontre;
  const valide =
    r?.id === id &&
    Array.isArray(r.traces) &&
    r.traces.every((t) => typeof t?.id === "string" && typeof t.titre === "string" && typeof t.code === "string" && Array.isArray(t.portees) && Array.isArray(t.etapes));
  if (!valide) throw new Error(`Traces « ${id} » enregistrées illisibles.`);
  return r;
}

export const tracesActives = (r: TracesRencontre): TraceCours[] => r.traces.filter((t) => !t.retiree);

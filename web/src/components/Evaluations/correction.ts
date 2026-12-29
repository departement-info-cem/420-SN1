/**
 * Correction automatique d'une soumission — faite dans le navigateur de l'enseignant·e, après déchiffrement (les
 * étudiant·es n'ont jamais les réponses pendant l'évaluation). Réutilise telles quelles les logiques du site :
 *  - question à réponse simple : estCorrecte de ValidationConnaissances;
 *  - trace : corriger de TraceInteractive (note sur 2, ramenée aux points de l'élément);
 *  - code à écrire : aucune note automatique (correction manuelle).
 * La note donnée à la main par l'enseignant·e remplace toujours la note automatique.
 */
import { estCorrecte } from "../ValidationConnaissances/correction";
import { corriger, lignesUtiles } from "../TraceInteractive/correction";
import type { TraceExercice } from "../TraceInteractive/types";
import type {
  CorrectionElement,
  CorrigeCode,
  CorrigeQuestion,
  CorrigeTrace,
  Corrige,
  Element,
  ElementTrace,
  Reponse,
  Reponses,
} from "./types";
import { corrigeVu, elementVu } from "./types";

export interface NoteElement {
  id: string;
  type: Element["type"];
  max: number;
  /** Note automatique (null : code à écrire, ou corrigé absent). */
  auto: number | null;
  /** Note retenue : la note manuelle si elle existe, sinon la note automatique (null : à corriger). */
  retenue: number | null;
  ajustee: boolean;
  /** Question : la réponse est-elle exacte ? */
  exacte?: boolean;
}

export interface Bilan {
  elements: NoteElement[];
  total: number;
  max: number;
  /** Points des éléments qui ont une note (sans ceux qui restent à corriger). */
  maxNote: number;
  /** Éléments sans note retenue (codes à écrire pas encore corrigés). */
  aCorriger: number;
  ajustees: number;
}

const arrondir = (n: number) => Math.round(n * 100) / 100;

/** Trace de l'évaluation au format de TraceInteractive (contenu + corrigé). */
export function traceExercice(element: ElementTrace, corrige: CorrigeTrace): TraceExercice {
  return {
    id: element.id,
    titre: element.titre ?? element.id,
    code: element.code,
    portees: corrige.portees,
    etapes: corrige.etapes,
    penalites: element.penalites,
  };
}

/** Note automatique d'un élément (null quand elle n'existe pas). */
export function noteAuto(
  element: Element,
  corrige: Corrige["elements"][string] | undefined,
  reponse: Reponse | undefined,
  variante = 0,
): { note: number | null; exacte?: boolean } {
  if (!corrige || element.type === "code") return { note: null };
  if (element.type === "question") {
    const c = corrigeVu((corrige as CorrigeQuestion), variante) as CorrigeQuestion | undefined;
    if (!c) return { note: null };
    const exacte = reponse?.type === "question" && estCorrecte(reponse.texte, { reponse: c.reponse, acceptees: c.acceptees, explication: c.explication ?? "" });
    return { note: exacte ? element.points : 0, exacte };
  }
  const c = corrigeVu(corrige as CorrigeTrace, variante) as CorrigeTrace;
  if (!Array.isArray(c.etapes) || !Array.isArray(c.portees)) return { note: null };
  if (reponse?.type !== "trace") return { note: 0 };
  const resultat = corriger(traceExercice(elementVu(element, variante) as ElementTrace, c), reponse.portees, lignesUtiles(reponse.lignes));
  return { note: arrondir((resultat.total / 2) * element.points) };
}

/** Bilan d'une soumission : notes automatiques, ajustements de l'enseignant·e et total. */
export function bilan(
  elements: Element[],
  corrige: Corrige["elements"],
  reponses: Reponses,
  correction: Record<string, CorrectionElement> = {},
  variante = 0,
): Bilan {
  const notes = elements.map<NoteElement>((e) => {
    const { note, exacte } = noteAuto(e, corrige[e.id], reponses[e.id], variante);
    const manuelle = correction[e.id]?.points;
    const ajustee = manuelle !== null && manuelle !== undefined;
    // « Ajustée » : une note automatique existait et l'enseignant·e l'a remplacée (pas un code corrigé à la main).
    return { id: e.id, type: e.type, max: e.points, auto: note, retenue: ajustee ? manuelle : note, ajustee: ajustee && note !== null && manuelle !== note, exacte };
  });
  return {
    elements: notes,
    total: arrondir(notes.reduce((s, n) => s + (n.retenue ?? 0), 0)),
    max: arrondir(notes.reduce((s, n) => s + n.max, 0)),
    maxNote: arrondir(notes.reduce((s, n) => s + (n.retenue === null ? 0 : n.max), 0)),
    aCorriger: notes.filter((n) => n.retenue === null).length,
    ajustees: notes.filter((n) => n.ajustee).length,
  };
}

/**
 * Notes par élément pour l'export : « q1 : 2/2, q2 : 1.75/2 ». Point décimal, car la virgule sépare les éléments;
 * « ? » pour un code pas encore corrigé.
 */
export function detailNotes(b: Bilan): string {
  return b.elements.map((n) => `${n.id} : ${n.retenue === null ? "?" : arrondir(n.retenue)}/${arrondir(n.max)}`).join(", ");
}

/** « 12,5 » (virgule décimale, au plus deux décimales). */
export function formaterNote(n: number | null): string {
  if (n === null) return "?";
  return arrondir(n).toLocaleString("fr-CA", { maximumFractionDigits: 2 });
}

/** Lit un nombre saisi (« 2,5 », « 2.5 ») ; null si vide; NaN si invalide. */
export function lireNote(texte: string): number | null {
  const t = texte.trim().replace(",", ".");
  if (t === "") return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}

export type { CorrigeCode };

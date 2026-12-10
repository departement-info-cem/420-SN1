/**
 * Lecture défensive d'un document progression/{uid}/exercices/{id} : le serveur l'écrit, mais le site ne
 * lui fait pas aveuglément confiance (forme inattendue, ancien format) et ignore ce qui n'est pas conforme.
 * Sans dépendance au navigateur ni à Firebase : testé par calculs.test.mjs.
 */
import type { EtatNotion, ExerciceDoc, RemarqueEtat, VerdictNotion } from "./types";

const STATUTS_VALIDES = ["parfait", "a-ameliorer", "erreur"] as const;
const ETATS_VALIDES: EtatNotion[] = ["acquise", "a-revoir", "non-demontree"];
const REMARQUES_VALIDES: RemarqueEtat[] = ["aucune", "en-attente", "validee"];

/** Texte affiché dans la page : borné, pour qu'un document démesuré ne ralentisse pas l'affichage. */
const MAX_TEXTE = 20000;

function texte(valeur: unknown, max = MAX_TEXTE): string | undefined {
  return typeof valeur === "string" && valeur.length <= max ? valeur : undefined;
}

function millis(valeur: unknown): number {
  const v = valeur as { toMillis?: () => number } | null | undefined;
  return typeof v?.toMillis === "function" ? v.toMillis() : typeof valeur === "number" ? valeur : 0;
}

function verdict(brut: unknown): VerdictNotion | null {
  const b = brut as Record<string, unknown> | null;
  if (!b || typeof b.id !== "string" || !ETATS_VALIDES.includes(b.etat as EtatNotion)) return null;
  const justification = texte(b.justification, 600);
  return { id: b.id, etat: b.etat as EtatNotion, ...(justification ? { justification } : {}) };
}

/** null : document absent ou non conforme (l'exercice est alors affiché comme non commencé). */
export function normaliserExercice(donnees: unknown): ExerciceDoc | null {
  const d = donnees as Record<string, unknown> | null;
  if (!d || typeof d !== "object") return null;
  const statut = STATUTS_VALIDES.find((s) => s === d.statut);
  if (!statut || typeof d.rencontre !== "number") return null;

  const remarqueEtat = REMARQUES_VALIDES.includes(d.remarqueEtat as RemarqueEtat) ? (d.remarqueEtat as RemarqueEtat) : "aucune";
  // Jamais de texte non validé : même si le serveur en écrivait par erreur, il ne serait pas affiché.
  const remarque = remarqueEtat === "validee" ? texte(d.remarque, 2000) : undefined;
  // Même règle pour les justifications des notions : elles sont du texte rédigé par l'IAG, relu par l'enseignant.
  const notions = (Array.isArray(d.notions) ? d.notions : [])
    .map(verdict)
    .filter((v): v is VerdictNotion => v !== null)
    .map(({ justification, ...v }) => (remarqueEtat === "validee" && justification ? { ...v, justification } : v));

  return {
    rencontre: d.rencontre,
    statut,
    statutLe: millis(d.statutLe),
    notions,
    remarqueEtat,
    ...(remarque ? { remarque } : {}),
    ...(texte(d.codeEtudiant) ? { codeEtudiant: texte(d.codeEtudiant) } : {}),
    ...(texte(d.solutionPossible) ? { solutionPossible: texte(d.solutionPossible) } : {}),
  };
}

/**
 * Notes personnelles de l'aide-mémoire, enregistrées à part de la feuille (notesAideMemoire/{uid}) : firestore.rules peut
 * ainsi refuser de les modifier pendant la période d'examen, sans bloquer le reste (épingler, classer, masquer).
 * Fonctions pures, testées dans notes.test.mjs.
 *
 * Avant cette séparation, les notes étaient dans la feuille (aideMemoires/{uid}) : ce sont les notes « héritées ». Elles
 * sont déplacées à la première ouverture de la page, hors période d'examen.
 */
import { NOTE_MAX } from "../../data/aideMemoire";
import type { AideMemoire } from "./stockage";

/** Référence du bloc → texte de la note. */
export type Notes = Record<string, string>;

/** Garder synchronisé avec firestore.rules. */
export const NB_NOTES_MAX = 1000;

/** Valide le champ « notes » lu dans Firestore. */
export function normaliserNotes(donnees: unknown): Notes {
  if (!donnees || typeof donnees !== "object") return {};
  return Object.fromEntries(
    Object.entries(donnees)
      .filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== "")
      .slice(0, NB_NOTES_MAX)
      .map(([ref, note]) => [ref, note.slice(0, NOTE_MAX)]),
  );
}

/** Notes contenues dans la feuille. */
export function notesDe(a: AideMemoire): Notes {
  return Object.fromEntries(a.sections.flatMap((s) => s.elements).filter((e) => e.note !== "").map((e) => [e.ref, e.note]));
}

/** La feuille avec ces notes, et aucune autre. */
export function avecNotes(a: AideMemoire, notes: Notes): AideMemoire {
  return {
    ...a,
    sections: a.sections.map((s) => ({
      ...s,
      elements: s.elements.map((e) => {
        const note = Object.hasOwn(notes, e.ref) ? notes[e.ref] : "";
        return note === e.note ? e : { ...e, note };
      }),
    })),
  };
}

/** Notes après une modification de la feuille : la note d'un bloc retiré est supprimée avec lui. */
export function notesApres(notes: Notes, avant: AideMemoire, apres: AideMemoire): Notes {
  const resultat = { ...notes };
  for (const s of avant.sections) for (const e of s.elements) delete resultat[e.ref];
  return { ...resultat, ...notesDe(apres) };
}

export const memesNotes = (a: Notes, b: Notes): boolean => {
  const cles = Object.keys(a);
  return cles.length === Object.keys(b).length && cles.every((c) => a[c] === b[c]);
};

/**
 * Notes à afficher. Pendant un blocage, les notes héritées ne comptent que si la feuille n'a pas été écrite depuis (majLe
 * est l'heure du serveur) : on ne contourne donc pas le blocage en écrivant une note dans la feuille.
 */
export function notesAffichees(p: { serveur: Notes | null; heritees: Notes; feuilleMajLe: number; bloqueDepuis: number | null }): Notes {
  if (p.bloqueDepuis === null) return { ...p.heritees, ...(p.serveur ?? {}) };
  if (p.serveur) return p.serveur;
  return p.feuilleMajLe < p.bloqueDepuis ? p.heritees : {};
}

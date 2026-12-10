/**
 * Calculs purs sur les exercices (aucune dépendance au navigateur ni à Firebase) : testés par calculs.test.mjs.
 */
import type { ExerciceCatalogue, ExerciceDoc, LectureNotion, Statut } from "./types";

export const STATUTS: Statut[] = ["parfait", "a-ameliorer", "erreur", "non-commence"];

export const LIBELLES: Record<Statut, string> = {
  parfait: "Parfait",
  "a-ameliorer": "À améliorer",
  erreur: "En erreur",
  "non-commence": "Non commencé",
};

export type Comptes = Record<Statut, number> & { total: number };

export type Exercices = ReadonlyMap<string, ExerciceDoc>;

export function statutDe(doc: ExerciceDoc | undefined): Statut {
  return doc ? doc.statut : "non-commence";
}

function comptesVides(): Comptes {
  return { parfait: 0, "a-ameliorer": 0, erreur: 0, "non-commence": 0, total: 0 };
}

/** Nombre d'exercices de chaque statut parmi ceux du catalogue (un exercice sans document est « non commencé »). */
export function compter(catalogue: readonly ExerciceCatalogue[], exercices: Exercices): Comptes {
  const comptes = comptesVides();
  for (const exo of catalogue) {
    comptes[statutDe(exercices.get(exo.id))] += 1;
    comptes.total += 1;
  }
  return comptes;
}

/** Numéros de rencontre du catalogue, du plus petit au plus grand. */
export function rencontresDe(catalogue: readonly ExerciceCatalogue[]): number[] {
  return [...new Set(catalogue.map((e) => e.rencontre))].sort((a, b) => a - b);
}

export function exercicesDeRencontre(catalogue: readonly ExerciceCatalogue[], rencontre: number): ExerciceCatalogue[] {
  return catalogue.filter((e) => e.rencontre === rencontre);
}

export function compterParRencontre(catalogue: readonly ExerciceCatalogue[], exercices: Exercices): Record<number, Comptes> {
  const resultat: Record<number, Comptes> = {};
  for (const r of rencontresDe(catalogue)) resultat[r] = compter(exercicesDeRencontre(catalogue, r), exercices);
  return resultat;
}

/** Part d'exercices parfaits, en pourcentage entier (0 s'il n'y a aucun exercice). */
export function pourcentParfaits(comptes: Comptes): number {
  return comptes.total ? Math.round((comptes.parfait / comptes.total) * 100) : 0;
}

/**
 * Notions d'un exercice avec le verdict de l'étudiant :
 * - pas de document : « a-venir » (rien n'a encore été remis);
 * - document sans aucun verdict (analyse non faite, consentement refusé) : « a-venir »;
 * - sinon, une notion absente des verdicts est « non-demontree ».
 */
export function lectureNotions(exo: ExerciceCatalogue, doc: ExerciceDoc | undefined): LectureNotion[] {
  const verdicts = new Map((doc?.notions ?? []).map((v) => [v.id, v]));
  return exo.notions.map((n) => {
    if (!doc || verdicts.size === 0) return { id: n.id, label: n.label, etat: "a-venir" };
    const v = verdicts.get(n.id);
    return v
      ? { id: n.id, label: n.label, etat: v.etat, justification: v.justification }
      : { id: n.id, label: n.label, etat: "non-demontree" };
  });
}

/** La remarque n'est affichée qu'une fois validée par l'enseignant. */
export function remarqueVisible(doc: ExerciceDoc | undefined): string | null {
  return doc && doc.remarqueEtat === "validee" && doc.remarque ? doc.remarque : null;
}

/** Nombre de remarques en attente de validation parmi les exercices donnés (écran de l'enseignant). */
export function remarquesEnAttente(exercices: Exercices): number {
  let n = 0;
  exercices.forEach((d) => {
    if (d.remarqueEtat === "en-attente") n += 1;
  });
  return n;
}

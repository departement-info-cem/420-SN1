/**
 * Calculs du suivi d'un groupe (écrans enseignant 8 et 9). Fonctions pures, testées par calculs.test.mjs.
 */
import { compter, comptesVides, exercicesDeRencontre, rencontresDe, STATUTS, statutDe, type Comptes, type Exercices } from "./calculs";
import type { ExerciceCatalogue, Statut } from "./types";

export interface EtudiantSuivi {
  courriel: string;
  uid?: string;
  surnom?: string;
  exercices: Exercices;
  /** undefined : non lu (pas de compte ou lecture refusée); null : aucune décision; sinon le choix. */
  iag?: boolean | null;
}

/** Identifiant affiché à l'enseignant : la partie du courriel avant « @ » (les noms ne sont pas conservés). */
export function identifiant(courriel: string): string {
  return courriel.split("@")[0] ?? courriel;
}

export function libelleEtudiant(e: Pick<EtudiantSuivi, "courriel" | "surnom">): string {
  return e.surnom ? `${e.surnom} · ${identifiant(e.courriel)}` : identifiant(e.courriel);
}

export interface LigneGroupe {
  etudiant: EtudiantSuivi;
  global: Comptes;
  parRencontre: Record<number, Comptes>;
}

/** Une ligne par étudiant, triée par surnom puis identifiant. */
export function lignesGroupe(catalogue: readonly ExerciceCatalogue[], etudiants: readonly EtudiantSuivi[]): LigneGroupe[] {
  const rencontres = rencontresDe(catalogue);
  return [...etudiants]
    .sort((a, b) => libelleEtudiant(a).localeCompare(libelleEtudiant(b), "fr"))
    .map((etudiant) => {
      const parRencontre: Record<number, Comptes> = {};
      for (const r of rencontres) parRencontre[r] = compter(exercicesDeRencontre(catalogue, r), etudiant.exercices);
      return { etudiant, global: compter(catalogue, etudiant.exercices), parRencontre };
    });
}

function additionner(a: Comptes, b: Comptes): Comptes {
  const somme = comptesVides();
  for (const s of STATUTS) somme[s] = a[s] + b[s];
  somme.total = a.total + b.total;
  return somme;
}

/** Comptes de tout le groupe : par exercice-étudiant (un étudiant sans document compte « non commencé »). */
export function totalGroupe(lignes: readonly LigneGroupe[]): Comptes {
  return lignes.reduce((t, l) => additionner(t, l.global), comptesVides());
}

export function totalRencontre(lignes: readonly LigneGroupe[], rencontre: number): Comptes {
  const zero = comptesVides();
  return lignes.reduce((t, l) => additionner(t, l.parRencontre[rencontre] ?? zero), zero);
}

export interface CelluleExercice {
  statut: Statut;
  /** Remarque rédigée par l'IAG qui attend la validation de l'enseignant. */
  enAttente: boolean;
}

/** Matrice de l'écran 9 : pour chaque étudiant, l'état de chaque exercice de la rencontre. */
export function matriceRencontre(
  catalogue: readonly ExerciceCatalogue[],
  etudiants: readonly EtudiantSuivi[],
  rencontre: number,
): { exercices: ExerciceCatalogue[]; lignes: { etudiant: EtudiantSuivi; cellules: CelluleExercice[] }[] } {
  const exercices = exercicesDeRencontre(catalogue, rencontre);
  const lignes = [...etudiants]
    .sort((a, b) => libelleEtudiant(a).localeCompare(libelleEtudiant(b), "fr"))
    .map((etudiant) => ({
      etudiant,
      cellules: exercices.map((e) => {
        const doc = etudiant.exercices.get(e.id);
        return { statut: statutDe(doc), enAttente: doc?.remarqueEtat === "en-attente" };
      }),
    }));
  return { exercices, lignes };
}

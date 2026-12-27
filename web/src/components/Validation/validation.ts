/**
 * Remarques à valider (écran 13), sans React ni Firebase : testé par validation.test.mjs (npm run test:exercices).
 * La liste vient des données du suivi (aucune lecture de plus); le texte de la remarque est lu à l'ouverture.
 */
import { iagEtudiant, type EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue, ExerciceDoc, RemarqueEtat, StatutIag } from "../Exercices/types";

/** Garder synchronisé avec functions/enseignants.js (MAX_REMARQUE) et normaliser.ts. */
export const MAX_REMARQUE = 2000;

export type ActionRemarque = "publier" | "brouillon" | "ne-pas-publier";
export type EtatValidation = Exclude<RemarqueEtat, "aucune">;

export interface Brouillon {
  /** Texte de l'IAG, jamais modifié. */
  remarqueIag: string;
  /** Dernière version enregistrée par un·e enseignant·e. */
  remarqueEnseignant?: string;
  lignes: { ligne: number; type: "erreur" | "amelioration"; explication: string }[];
  /** Justification de l'IAG, par notion. */
  justifications: Map<string, string>;
}

/** Lecture défensive de progression/{uid}/brouillons/{id}. */
export function normaliserBrouillon(d: Record<string, unknown>): Brouillon {
  const liste = (v: unknown) => (Array.isArray(v) ? (v as (Record<string, unknown> | null)[]) : []);
  const justifications = new Map<string, string>();
  for (const n of liste(d.notions)) {
    if (typeof n?.id === "string" && typeof n.justification === "string") justifications.set(n.id, n.justification.slice(0, 600));
  }
  return {
    remarqueIag: typeof d.remarque === "string" ? d.remarque.slice(0, MAX_REMARQUE) : "",
    ...(typeof d.remarqueEnseignant === "string" ? { remarqueEnseignant: d.remarqueEnseignant.slice(0, MAX_REMARQUE) } : {}),
    lignes: liste(d.lignes).flatMap((l) =>
      l && Number.isInteger(l.ligne) && (l.type === "erreur" || l.type === "amelioration") && typeof l.explication === "string" && l.explication
        ? [{ ligne: l.ligne as number, type: l.type as "erreur" | "amelioration", explication: l.explication.slice(0, 600) }]
        : [],
    ),
    justifications,
  };
}

export interface Item {
  /** Une version précise du code : une nouvelle remise donne une autre clé. */
  cle: string;
  uid: string;
  etudiant: EtudiantSuivi;
  exo: ExerciceCatalogue;
  doc: ExerciceDoc & { commitSha: string };
  etat: EtatValidation;
}

/** « exercice » : les remarques d'un même exercice se suivent, pour garder la même solution en tête. */
export type Ordre = "exercice" | "recentes" | "anciennes";

export interface Filtres {
  etat: EtatValidation;
  rencontre: number | null;
  exercice: string | null;
  statut: StatutIag | null;
  ordre: Ordre;
}

/** Toutes les remarques (à valider, publiées ou non) des étudiant·es qui acceptent la rétroaction par IAG. */
export function itemsDe(etudiants: readonly EtudiantSuivi[], catalogue: readonly ExerciceCatalogue[]): Item[] {
  const parId = new Map(catalogue.map((e) => [e.id, e]));
  return etudiants.flatMap((etudiant) => {
    const uid = etudiant.uid;
    if (!uid || !iagEtudiant(etudiant)) return [];
    return [...etudiant.exercices].flatMap(([id, doc]) => {
      const exo = parId.get(id);
      if (!exo || !doc.commitSha || doc.remarqueEtat === "aucune") return [];
      return [{ cle: `${uid}/${id}/${doc.commitSha}`, uid, etudiant, exo, doc: doc as Item["doc"], etat: doc.remarqueEtat }];
    });
  });
}

/** Sans le filtre du statut : sert aussi aux nombres affichés sur chaque pastille. */
export function filtrer(items: readonly Item[], f: Omit<Filtres, "statut">): Item[] {
  const parDate = (a: Item, b: Item) => (f.ordre === "anciennes" ? 1 : -1) * (a.doc.retroactionLe - b.doc.retroactionLe) || a.cle.localeCompare(b.cle);
  const parExercice = (a: Item, b: Item) => a.exo.rencontre - b.exo.rencontre || a.exo.id.localeCompare(b.exo.id);
  return items
    .filter((i) => i.etat === f.etat && (f.rencontre === null || i.exo.rencontre === f.rencontre) && (f.exercice === null || i.exo.id === f.exercice))
    .sort((a, b) => (f.ordre === "exercice" ? parExercice(a, b) : 0) || parDate(a, b));
}

/** Remarque à ouvrir après celle-ci : la suivante, sinon la précédente; null s'il n'en reste pas. */
export function suivante(items: readonly Item[], cle: string): string | null {
  const i = items.findIndex((x) => x.cle === cle);
  if (i < 0) return items[0]?.cle ?? null;
  return (items[i + 1] ?? items[i - 1])?.cle ?? null;
}

/** « 12 min », « 3 h », « 2 j ». */
export function ilYA(ms: number, maintenant: number): string {
  if (!ms) return "";
  const min = Math.max(0, Math.floor((maintenant - ms) / 60_000));
  if (min < 60) return `${Math.max(1, min)} min`;
  return min < 48 * 60 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / (24 * 60))} j`;
}

/**
 * Calculs de la carte des notions (écran 23), sans React ni Firebase : testés par carte.test.mjs (npm run test:notions).
 *
 * Statut d'une notion pour un·e étudiant·e, à partir des exercices et des questionnaires (les traces n'ont pas de résultat
 * par notion : montrées comme indice seulement) :
 *  - À retravailler : au moins deux résultats à revoir et aucun réussi;
 *  - Fragile : au moins un résultat à revoir, dans tous les autres cas;
 *  - Maîtrisée : au moins un résultat réussi et aucun à revoir;
 *  - Pas encore vue : aucun résultat réussi ou à revoir.
 * Un exercice compte pour UN résultat par notion, même s'il travaille plusieurs notions précises regroupées sous ce nom.
 */
import { lectureNotions } from "../Exercices/calculs";
import { iagEtudiant, type EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue, ExerciceDoc, LectureNotion } from "../Exercices/types";
import type { NotionCours, NotionRegroupee } from "../../data/notions/types";

export type EtatCarte = "maitrisee" | "fragile" | "a-retravailler" | "pas-vue";
export const LIBELLES_CARTE: Record<EtatCarte, string> = {
  maitrisee: "Maîtrisée",
  fragile: "Fragile",
  "a-retravailler": "À retravailler",
  "pas-vue": "Pas encore vue",
};

export interface Sources {
  exercices: boolean;
  questionnaires: boolean;
}

/** Dernière réponse bonne ou non, par question; clé : cleQuestionnaire(uid, rencontre). */
export type Maitrises = ReadonlyMap<string, Record<string, boolean>>;
export const cleQuestionnaire = (uid: string, rencontre: number): string => `${uid}/${rencontre}`;

/** Colonne de la carte : une notion, dans une rencontre ou (toute la session) dans toutes celles qui la travaillent. */
export interface Colonne {
  id: string;
  nom: string;
  parties: { rencontre: number; notion: NotionRegroupee }[];
  /** Exercices du cours qui travaillent la notion. */
  exercices: ExerciceCatalogue[];
}

export interface ResultatExercice {
  exo: ExerciceCatalogue;
  doc?: ExerciceDoc;
  /** Absent : pas de verdict (non remis, en correction, ou sans consentement à la rétroaction IAG). */
  verdict?: "acquise" | "a-revoir" | "non-demontree";
  /** Notions précises de l'exercice regroupées sous cette colonne. */
  details: LectureNotion[];
}

export interface ResultatQuestion {
  rencontre: number;
  id: string;
  /** Absent : jamais répondue. */
  reussie?: boolean;
}

export interface Cellule {
  etat: EtatCarte;
  reussis: number;
  aRevoir: number;
  exercices: ResultatExercice[];
  questions: ResultatQuestion[];
}

export interface ColonneCalculee {
  colonne: Colonne;
  /** Étudiant·es avec au moins un résultat, et parmi eux, « Fragile » ou « À retravailler ». */
  avecResultat: number;
  enDifficulte: number;
  /** null : aucun résultat dans le groupe. */
  pourcent: number | null;
}

export interface LigneCarte {
  etudiant: EtudiantSuivi;
  /** Même ordre que les colonnes. */
  cellules: Cellule[];
  /** Notions « Fragile » ou « À retravailler ». */
  aRevoir: number;
}

export type TriCarte = "difficulte" | "nom";

/** Notion où compte une question (choisie dans l'éditeur); undefined : aucune. */
export function notionDe(notions: readonly NotionCours[], question: { notionCarte?: string }): string | undefined {
  return notions.find((n) => n.id === question.notionCarte)?.id;
}

/** Notions d'une rencontre, avec les questions de son questionnaire. Un défi combine plusieurs notions : il ne compte pas. */
export function avecQuestions(notions: readonly NotionCours[], questions: readonly { id: string; notionCarte?: string; defi?: boolean }[]): NotionRegroupee[] {
  return notions.map((n) => ({ ...n, questions: questions.filter((q) => !q.defi && q.notionCarte === n.id).map((q) => q.id) }));
}

export function colonnesDe(
  notions: Readonly<Record<number, NotionRegroupee[]>>,
  rencontres: readonly number[],
  catalogue: readonly ExerciceCatalogue[],
  sources: Sources,
): Colonne[] {
  const colonnes = new Map<string, Colonne>();
  for (const rencontre of rencontres) {
    for (const notion of notions[rencontre] ?? []) {
      const c = colonnes.get(notion.id) ?? { id: notion.id, nom: notion.nom, parties: [], exercices: [] };
      c.parties.push({ rencontre, notion });
      c.exercices.push(...catalogue.filter((e) => e.rencontre === rencontre && e.notions.some((n) => notion.exercices.includes(n.id))));
      colonnes.set(notion.id, c);
    }
  }
  // Une notion vue seulement dans les traces, ou absente des sources choisies, n'aurait jamais de statut.
  return [...colonnes.values()].filter(
    (c) => (sources.exercices && c.exercices.length > 0) || (sources.questionnaires && c.parties.some((p) => p.notion.questions.length > 0)),
  );
}

export function etatDe(reussis: number, aRevoir: number): EtatCarte {
  if (aRevoir >= 2 && reussis === 0) return "a-retravailler";
  if (aRevoir > 0) return "fragile";
  return reussis > 0 ? "maitrisee" : "pas-vue";
}

const enDifficulte = (c: Cellule): boolean => c.etat === "fragile" || c.etat === "a-retravailler";

function resultatExercice(exo: ExerciceCatalogue, doc: ExerciceDoc | undefined, ids: ReadonlySet<string>): ResultatExercice {
  const details = lectureNotions(exo, doc).filter((n) => ids.has(n.id));
  const a = (etat: LectureNotion["etat"]) => details.some((n) => n.etat === etat);
  const verdict = a("a-revoir") ? "a-revoir" : a("acquise") ? "acquise" : a("non-demontree") ? "non-demontree" : undefined;
  return { exo, ...(doc ? { doc } : {}), ...(verdict ? { verdict } : {}), details };
}

export function calculerCellule(e: EtudiantSuivi, colonne: Colonne, maitrises: Maitrises, sources: Sources): Cellule {
  const ids = new Map(colonne.parties.map((p) => [p.rencontre, new Set(p.notion.exercices)]));
  const consent = iagEtudiant(e);
  const exercices = sources.exercices
    ? colonne.exercices.map((exo) => {
        const r = resultatExercice(exo, e.exercices.get(exo.id), ids.get(exo.rencontre) ?? new Set());
        // Sans consentement (ou consentement retiré), aucun verdict de l'IAG n'est montré ni compté.
        return consent ? r : { exo: r.exo, ...(r.doc ? { doc: r.doc } : {}), details: [] };
      })
    : [];
  const questions = sources.questionnaires
    ? colonne.parties.flatMap(({ rencontre, notion }) => {
        const m = e.uid ? maitrises.get(cleQuestionnaire(e.uid, rencontre)) : undefined;
        return notion.questions.map((id) => ({ rencontre, id, ...(typeof m?.[id] === "boolean" ? { reussie: m[id] } : {}) }));
      })
    : [];
  const reussis = exercices.filter((r) => r.verdict === "acquise").length + questions.filter((q) => q.reussie === true).length;
  const aRevoir = exercices.filter((r) => r.verdict === "a-revoir").length + questions.filter((q) => q.reussie === false).length;
  return { etat: etatDe(reussis, aRevoir), reussis, aRevoir, exercices, questions };
}

export type ComptesCarte = Record<EtatCarte, number> & { total: number };

/** Statuts de toutes les notions de ces étudiant·es : la barre de couleur d'un groupe. */
export function compterEtats(etudiants: readonly EtudiantSuivi[], colonnes: readonly Colonne[], maitrises: Maitrises, sources: Sources): ComptesCarte {
  const comptes: ComptesCarte = { maitrisee: 0, fragile: 0, "a-retravailler": 0, "pas-vue": 0, total: 0 };
  for (const e of etudiants) {
    for (const c of colonnes) {
      comptes[calculerCellule(e, c, maitrises, sources).etat] += 1;
      comptes.total += 1;
    }
  }
  return comptes;
}

/**
 * La carte : colonnes de la plus difficile à la plus facile (celles sans résultat à la fin), lignes selon le tri.
 * `compter` : étudiant·es inclus dans les pourcentages (les comptes de test en sont exclus par défaut).
 */
export function calculerCarte(
  etudiants: readonly EtudiantSuivi[],
  colonnes: readonly Colonne[],
  maitrises: Maitrises,
  sources: Sources,
  tri: TriCarte,
  nomDe: (e: EtudiantSuivi) => string,
  compter: (e: EtudiantSuivi) => boolean = () => true,
): { colonnes: ColonneCalculee[]; lignes: LigneCarte[] } {
  const brutes = etudiants.map((etudiant) => ({ etudiant, cellules: colonnes.map((c) => calculerCellule(etudiant, c, maitrises, sources)) }));
  const stats = colonnes.map((colonne, i) => {
    const cellules = brutes.filter((l) => compter(l.etudiant)).map((l) => l.cellules[i]);
    const avecResultat = cellules.filter((c) => c.etat !== "pas-vue").length;
    const difficiles = cellules.filter(enDifficulte).length;
    return { i, colonne, avecResultat, enDifficulte: difficiles, pourcent: avecResultat ? Math.round((100 * difficiles) / avecResultat) : null };
  });
  // Le rapport exact, pas le pourcentage arrondi; à égalité, celle qui touche le plus d'étudiant·es, puis l'ordre du cours.
  const rapport = (s: (typeof stats)[number]) => (s.avecResultat ? s.enDifficulte / s.avecResultat : -1);
  stats.sort((a, b) => rapport(b) - rapport(a) || b.enDifficulte - a.enDifficulte || a.i - b.i);
  const parNom = (a: LigneCarte, b: LigneCarte) => nomDe(a.etudiant).localeCompare(nomDe(b.etudiant), "fr", { numeric: true });
  const lignes = brutes
    .map(({ etudiant, cellules }) => ({ etudiant, cellules: stats.map((s) => cellules[s.i]), aRevoir: cellules.filter(enDifficulte).length }))
    .sort((a, b) => (tri === "difficulte" ? b.aRevoir - a.aRevoir : 0) || parNom(a, b));
  return { colonnes: stats.map(({ i: _i, ...s }) => s), lignes };
}

const pluriel = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

/** « 1 résultat à revoir et 2 résultats réussis. » */
export function raisonDe(c: Pick<Cellule, "reussis" | "aRevoir">): string {
  const parts = [
    c.aRevoir > 0 && `${pluriel(c.aRevoir, "résultat", "résultats")} à revoir`,
    c.reussis > 0 && pluriel(c.reussis, "résultat réussi", "résultats réussis"),
  ].filter(Boolean);
  if (parts.length === 0) return "aucun résultat réussi ou à revoir pour l'instant.";
  return `${parts.join(" et ")}${c.aRevoir > 0 && c.reussis === 0 ? ", aucun réussi" : ""}.`;
}

export interface Difficulte {
  cle: string;
  exo?: ExerciceCatalogue;
  question?: { rencontre: number; id: string };
  aRevoir: number;
  /** Étudiant·es avec un verdict (exercice) ou une réponse (question). */
  total: number;
}

/** Panneau d'une notion : où sont les difficultés (exercices et questions), du plus grand nombre au plus petit. */
export function difficultesDe(cellules: readonly Cellule[]): Difficulte[] {
  const parCle = new Map<string, Difficulte>();
  for (const c of cellules) {
    for (const r of c.exercices) {
      const d = parCle.get(r.exo.id) ?? { cle: r.exo.id, exo: r.exo, aRevoir: 0, total: 0 };
      if (r.verdict === "a-revoir") d.aRevoir += 1;
      if (r.verdict) d.total += 1;
      parCle.set(d.cle, d);
    }
    for (const q of c.questions) {
      const cle = `${q.rencontre}/${q.id}`;
      const d = parCle.get(cle) ?? { cle, question: { rencontre: q.rencontre, id: q.id }, aRevoir: 0, total: 0 };
      if (q.reussie === false) d.aRevoir += 1;
      if (q.reussie !== undefined) d.total += 1;
      parCle.set(cle, d);
    }
  }
  return [...parCle.values()].sort((a, b) => b.aRevoir - a.aRevoir || b.total - a.total);
}

/** Rencontre affichée par défaut : la dernière où un exercice a été remis, sinon la première. */
export function rencontreParDefaut(etudiants: readonly EtudiantSuivi[], rencontres: readonly number[]): number {
  let derniere = 0;
  for (const e of etudiants) for (const d of e.exercices.values()) if (rencontres.includes(d.rencontre)) derniere = Math.max(derniere, d.rencontre);
  return derniere || rencontres[0];
}

/**
 * Journal des actions des étudiant·es (journalisation/{auto}) : types, lecture défensive et calculs de la page
 * Consultations. Sans React ni Firebase : testé par journal.test.mjs (npm run test:exercices).
 *
 * Loi 25 : on ne note que ce qui aide à accompagner la personne. Pas de pages visitées, de durées, de connexions ni
 * d'adresse IP. Nouveau type : l'ajouter ici, dans evenementValide (firestore.rules, avec ses tests) et dans
 * src/pages/confidentialite.mdx.
 */
import { iagEtudiant, type EtudiantSuivi } from "../Exercices/groupe";
import { statutDe } from "../Exercices/calculs";
import type { ExerciceCatalogue, ExerciceDoc, Statut } from "../Exercices/types";
import type { SolutionsRencontre } from "../SolutionsGuidees/donnees";

export type ResultatPrediction = "reussie" | "ratee";

export type Evenement =
  | { type: "consultation-solution"; details: { rencontre: number; solution: string } }
  | { type: "consultation-comparaison" | "consultation-erreurs"; details: { rencontre: number; exercice: string } }
  | { type: "consultation-reponse"; details: { rencontre: number; activite: string; numero: number } }
  /** Réponse facultative à « Avais-tu bien prédit? ». Un nouvel événement remplace le précédent. */
  | { type: "prediction"; details: { rencontre: number; activite: string; numero: number; resultat: ResultatPrediction } };

/** Événement lu; `date` en ms. */
export type EvenementLu = Evenement & { date: number };
export type Journal = readonly EvenementLu[];

/** null : événement non conforme (type inconnu, détail manquant), ignoré. */
export function normaliserEvenement(donnees: unknown): EvenementLu | null {
  const d = donnees as { type?: unknown; date?: { toMillis?: () => number } | null; details?: Record<string, unknown> | null } | null;
  const x = d?.details;
  if (!d || !x || typeof x !== "object" || typeof x.rencontre !== "number" || typeof d.date?.toMillis !== "function") return null;
  const date = d.date.toMillis();
  const rencontre = x.rencontre;
  if (d.type === "consultation-solution") return typeof x.solution === "string" ? { type: d.type, date, details: { rencontre, solution: x.solution } } : null;
  if (d.type === "consultation-comparaison" || d.type === "consultation-erreurs") {
    return typeof x.exercice === "string" ? { type: d.type, date, details: { rencontre, exercice: x.exercice } } : null;
  }
  if (typeof x.activite !== "string" || typeof x.numero !== "number") return null;
  const { activite, numero } = x as { activite: string; numero: number };
  if (d.type === "consultation-reponse") return { type: d.type, date, details: { rencontre, activite, numero } };
  if (d.type === "prediction" && (x.resultat === "reussie" || x.resultat === "ratee")) {
    return { type: d.type, date, details: { rencontre, activite, numero, resultat: x.resultat } };
  }
  return null;
}

// ── Solutions guidées et exercices ──

const cleTitre = (titre: string): string => titre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9#]+/g, " ").trim();

export interface InfoSolution {
  titre: string;
  /** Exercice que la solution explique; absent : aucun exercice du même titre dans les pages du cours. */
  exercice?: string;
}

/** Solutions guidées (id → titre et exercice). Le lien se fait par le titre, le même des deux côtés (accents, émojis et ponctuation ignorés). */
export function solutionsParId(solutions: readonly SolutionsRencontre[], catalogue: readonly ExerciceCatalogue[]): Map<string, InfoSolution> {
  const parTitre = new Map(catalogue.map((e) => [cleTitre(e.titre), e.id]));
  return new Map(
    solutions
      .flatMap((r) => r.sections)
      .flatMap((s) => s.solutions)
      .map((s) => {
        const exercice = parTitre.get(cleTitre(s.titre));
        return [s.id, { titre: s.titre, ...(exercice ? { exercice } : {}) }];
      }),
  );
}

/** Solution ouverte avant ou après la première remise de l'exercice. « inconnu » : pas d'exercice lié, ou date de remise non notée. */
export type Moment = "avant" | "apres" | "inconnu";

export function momentDe(date: number, exercice: string | undefined, exercices: ReadonlyMap<string, ExerciceDoc>): Moment {
  if (!exercice) return "inconnu";
  const doc = exercices.get(exercice);
  if (!doc) return "avant"; // jamais remis
  if (!doc.premierDepotLe) return "inconnu";
  return date < doc.premierDepotLe ? "avant" : "apres";
}

// ── Une ligne par étudiant·e ──

export interface LigneJournal {
  etudiant: EtudiantSuivi;
  /** Solutions différentes, selon le moment de leur PREMIÈRE ouverture. */
  avant: number;
  apres: number;
  inconnu: number;
  /** Rétroactions de l'IAG ouvertes depuis la dernière correction, sur celles disponibles (avec consentement seulement). */
  lues: number;
  retroactions: number;
  /** Prédictions dont la personne a donné le résultat (facultatif). */
  reussies: number;
  predictions: number;
  /** Plusieurs solutions ouvertes avant d'avoir remis l'exercice : à aborder ensemble, ce n'est pas une faute. */
  aVoir: boolean;
}

/** À partir de ce nombre de solutions ouvertes avant la remise, et si c'est le cas le plus fréquent. */
export const SEUIL_A_VOIR = 3;

const AVEC_RETROACTION: readonly Statut[] = ["parfait", "a-ameliorer", "erreur"];
const cleReponse = (d: { activite: string; numero: number }): string => `${d.activite}/${d.numero}`;
const parDate = (j: Journal): EvenementLu[] => [...j].sort((a, b) => a.date - b.date);

/** Première ouverture de chaque solution (id → date). */
function premieresSolutions(journal: Journal): Map<string, number> {
  const vues = new Map<string, number>();
  for (const e of parDate(journal)) if (e.type === "consultation-solution" && !vues.has(e.details.solution)) vues.set(e.details.solution, e.date);
  return vues;
}

/** Dernier résultat donné pour chaque prédiction. */
function dernieresPredictions(journal: Journal): Map<string, ResultatPrediction> {
  const p = new Map<string, ResultatPrediction>();
  for (const e of parDate(journal)) if (e.type === "prediction") p.set(cleReponse(e.details), e.details.resultat);
  return p;
}

export function ligneJournal(etudiant: EtudiantSuivi, journal: Journal, solutions: ReadonlyMap<string, InfoSolution>, rencontre?: number): LigneJournal {
  const comptes = { avant: 0, apres: 0, inconnu: 0 };
  for (const [id, date] of premieresSolutions(journal)) comptes[momentDe(date, solutions.get(id)?.exercice, etudiant.exercices)] += 1;

  const ouvertures = new Map<string, number>();
  for (const e of journal) {
    if (e.type === "consultation-comparaison" || e.type === "consultation-erreurs") {
      ouvertures.set(e.details.exercice, Math.max(e.date, ouvertures.get(e.details.exercice) ?? 0));
    }
  }
  let lues = 0;
  let retroactions = 0;
  for (const [id, doc] of etudiant.exercices) {
    if (rencontre !== undefined && doc.rencontre !== rencontre) continue;
    if (!AVEC_RETROACTION.includes(statutDe(doc, iagEtudiant(etudiant)))) continue;
    retroactions += 1;
    if ((ouvertures.get(id) ?? -1) >= doc.retroactionLe) lues += 1;
  }

  const predictions = [...dernieresPredictions(journal).values()];
  return {
    etudiant,
    ...comptes,
    lues,
    retroactions,
    reussies: predictions.filter((r) => r === "reussie").length,
    predictions: predictions.length,
    aVoir: comptes.avant >= SEUIL_A_VOIR && comptes.avant > comptes.apres,
  };
}

/** Événements d'une rencontre; undefined : toute la session. */
export const filtrer = (journal: Journal, rencontre?: number): Journal => (rencontre === undefined ? journal : journal.filter((e) => e.details.rencontre === rencontre));

// ── Contenus du cours ──

export interface ContenuSolution {
  id: string;
  titre: string;
  /** Personnes qui l'ont ouverte, dont celles qui n'avaient pas encore remis l'exercice. */
  personnes: number;
  avant: number;
}

export interface ContenuPrediction {
  id: string;
  rencontre: number;
  activite: string;
  numero: number;
  /** Personnes qui ont ouvert la réponse. */
  personnes: number;
  /** Personnes qui ont donné leur résultat, dont celles qui s'étaient trompées. */
  avis: number;
  ratees: number;
}

/** Solutions les plus ouvertes et prédictions les plus ratées du groupe (une personne compte une fois). */
export function contenus(
  journaux: readonly { etudiant: Pick<EtudiantSuivi, "exercices">; journal: Journal }[],
  solutions: ReadonlyMap<string, InfoSolution>,
): { solutions: ContenuSolution[]; predictions: ContenuPrediction[] } {
  const s = new Map<string, ContenuSolution>();
  const p = new Map<string, ContenuPrediction>();
  for (const { etudiant, journal } of journaux) {
    for (const [id, date] of premieresSolutions(journal)) {
      const info = solutions.get(id);
      const c = s.get(id) ?? { id, titre: info?.titre ?? id, personnes: 0, avant: 0 };
      c.personnes += 1;
      if (momentDe(date, info?.exercice, etudiant.exercices) === "avant") c.avant += 1;
      s.set(id, c);
    }
    const predictions = dernieresPredictions(journal);
    const vues = new Set<string>();
    for (const e of journal) {
      if (e.type !== "consultation-reponse" && e.type !== "prediction") continue;
      const cle = cleReponse(e.details);
      if (vues.has(cle)) continue;
      vues.add(cle);
      const { rencontre, activite, numero } = e.details;
      const c = p.get(cle) ?? { id: cle, rencontre, activite, numero, personnes: 0, avis: 0, ratees: 0 };
      c.personnes += 1;
      const resultat = predictions.get(cle);
      if (resultat) c.avis += 1;
      if (resultat === "ratee") c.ratees += 1;
      p.set(cle, c);
    }
  }
  return {
    solutions: [...s.values()].sort((a, b) => b.personnes - a.personnes || a.titre.localeCompare(b.titre, "fr")),
    predictions: [...p.values()].filter((c) => c.ratees > 0).sort((a, b) => b.ratees - a.ratees || b.personnes - a.personnes || a.id.localeCompare(b.id)),
  };
}

/** « r09-texte-predire », 3 → « R9 · texte, question 3 ». */
export function nomPrediction(c: { activite: string; numero: number }): string {
  const nom = c.activite.replace(/^r\d+-/, "").replace(/-(predire|deviner|jouer)$/, "").replace(/-/g, " ");
  return `R${Number(c.activite.slice(1, 3))} · ${nom}, question ${c.numero}`;
}

// ── Chronologie d'une personne ──

export interface Etape {
  cle: string;
  date: number;
  texte: string;
  /** « depot » : première remise, qui situe les ouvertures. */
  genre: Evenement["type"] | "depot";
  moment?: Moment;
  resultat?: ResultatPrediction;
}

/** Du plus récent au plus ancien. `exercices` : pour situer les ouvertures par rapport aux premières remises. */
export function chronologie(
  journal: Journal,
  exercices: ReadonlyMap<string, ExerciceDoc>,
  solutions: ReadonlyMap<string, InfoSolution>,
  catalogue: readonly ExerciceCatalogue[],
  rencontre?: number,
): Etape[] {
  const titres = new Map(catalogue.map((e) => [e.id, e.titre]));
  const etapes = filtrer(journal, rencontre).map((e, i): Etape => {
    const commun = { cle: `${e.type}/${e.date}/${i}`, date: e.date, genre: e.type };
    switch (e.type) {
      case "consultation-solution": {
        const s = solutions.get(e.details.solution);
        return { ...commun, texte: `Solution guidée : ${s?.titre ?? e.details.solution}`, moment: momentDe(e.date, s?.exercice, exercices) };
      }
      case "consultation-comparaison":
        return { ...commun, texte: `Comparaison avec la solution possible : ${titres.get(e.details.exercice) ?? e.details.exercice}` };
      case "consultation-erreurs":
        return { ...commun, texte: `« Voir mes erreurs » : ${titres.get(e.details.exercice) ?? e.details.exercice}` };
      case "consultation-reponse":
        return { ...commun, texte: `Réponse ouverte : ${nomPrediction(e.details)}` };
      default:
        return { ...commun, texte: `Prédiction : ${nomPrediction(e.details)}`, resultat: e.details.resultat };
    }
  });
  for (const [id, doc] of exercices) {
    if (!doc.premierDepotLe || (rencontre !== undefined && doc.rencontre !== rencontre)) continue;
    etapes.push({ cle: `depot/${id}`, date: doc.premierDepotLe, genre: "depot", texte: `Première remise : ${titres.get(id) ?? id}` });
  }
  return etapes.sort((a, b) => b.date - a.date);
}

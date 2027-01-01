/**
 * Blocage des notes de l'aide-mémoire pendant la période d'examen : une mesure commune à tous les groupes de tou·tes les
 * enseignant·es (document blocageNotes/etat). Il commence au lancement du premier examen et n'importe quel·le
 * enseignant·e le lève, pour tout le monde. Fonctions pures, testées dans blocageNotes.test.mjs.
 */
import type { ContenuEvaluation, Session } from "./types";

export interface BlocageNotes {
  actif: boolean;
  /** Examen dont le lancement a bloqué les notes. */
  evaluation: string;
  titre: string;
  depuis: number;
  par: string;
  /** Groupes dont l'examen a été lancé. */
  groupes: string[];
  leveLe: number | null;
  levePar: string | null;
}

export type EtatGroupe = "a-venir" | "en-cours" | "termine";
export interface SuiviGroupe {
  groupe: string;
  enseignants: string[];
  etat: EtatGroupe;
}

const JOUR = 24 * 60 * 60 * 1000;

/** Intra ou final noté : ni un contrôle, ni un examen formatif. */
export const estExamen = (c: Pick<ContenuEvaluation, "categorie" | "nature">): boolean => c.categorie !== "controle" && c.nature === "sommative";

/** Un rattrapage ne bloque rien : il a lieu après la période d'examen, ou pendant que les notes sont déjà bloquées. */
export const concerneLesNotes = (c: Pick<ContenuEvaluation, "categorie" | "nature">, rattrapage: boolean): boolean => estExamen(c) && !rattrapage;

/**
 * Groupes à noter quand le blocage (re)commence. Levé trop tôt puis repris pour le même examen : les groupes déjà passés
 * restent notés. Un mois plus tard, c'est une autre session.
 */
export function groupesAuBlocage(ancien: BlocageNotes | null, evaluation: string, vises: string[], maintenant: number): string[] {
  const reprise = ancien?.evaluation === evaluation && maintenant - ancien.depuis < 30 * JOUR;
  return [...new Set([...(reprise ? ancien.groupes : []), ...vises])].sort();
}

/** État de chaque groupe de tou·tes les enseignant·es. */
export function suiviGroupes(enseignants: { identifiant: string; groupes: string[] }[], sessions: Session[], b: BlocageNotes): SuiviGroupe[] {
  const parGroupe = new Map<string, string[]>();
  for (const e of enseignants) for (const g of e.groupes) parGroupe.set(g, [...(parGroupe.get(g) ?? []), e.identifiant]);
  for (const g of b.groupes) if (!parGroupe.has(g)) parGroupe.set(g, []);
  return [...parGroupe]
    .sort(([a], [c]) => a.localeCompare(c, "fr", { numeric: true }))
    .map(([groupe, qui]) => ({
      groupe,
      enseignants: qui.sort(),
      etat: !b.groupes.includes(groupe) ? "a-venir" : sessions.some((s) => s.groupes.includes(groupe)) ? "en-cours" : "termine",
    }));
}

export const groupesRestants = (suivi: SuiviGroupe[]): string[] => suivi.filter((g) => g.etat !== "termine").map((g) => g.groupe);

/** L'encadré n'apparaît que pendant le blocage, puis une journée après sa levée (pour avertir les collègues). */
export const encadreVisible = (b: BlocageNotes | null, maintenant: number): b is BlocageNotes =>
  !!b && (b.actif || (b.leveLe !== null && maintenant - b.leveLe < JOUR));

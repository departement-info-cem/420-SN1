import type { Questionnaire } from "../ValidationConnaissances/types";
import { versionEnregistree } from "../ValidationConnaissances/version";
import type { TraceExercice } from "../TraceInteractive/types";

/** Rencontres qui ont un questionnaire, dans l'ordre (contenu : Firestore, questionnaires/{rXX}). */
export const RENCONTRES_QUESTIONNAIRE: readonly number[] = [2, 3, 4, 5, 9, 10, 11];
/** Traces des rencontres : chargées à l'ouverture d'un panneau (noms des traces). */
const TRACES: Record<number, () => Promise<{ default: TraceExercice[] }>> = {
  1: () => import("@site/src/data/traces/r01"),
  2: () => import("@site/src/data/traces/r02"),
  3: () => import("@site/src/data/traces/r03"),
  4: () => import("@site/src/data/traces/r04"),
  5: () => import("@site/src/data/traces/r05"),
};

/** Identifiant du questionnaire d'une rencontre (progression/{uid}/questionnaires/{id}). */
export const idQuestionnaire = (rencontre: number): string => `r${String(rencontre).padStart(2, "0")}`;
export const aUnQuestionnaire = (rencontre: number): boolean => RENCONTRES_QUESTIONNAIRE.includes(rencontre);

/** Questionnaire posé aux étudiant·es, gardé 10 minutes; null : la rencontre n'en a pas. */
export async function questionnaireDe(rencontre: number): Promise<Questionnaire | null> {
  return aUnQuestionnaire(rencontre) ? (await versionEnregistree(idQuestionnaire(rencontre))).questionnaire : null;
}

export interface InfoQuestion {
  /** Notion écrite dans la question. */
  nom: string;
  /** Section du cours à relire (« ?onglet=… » : page de la rencontre). */
  lien?: string;
}

/** Questions des questionnaires; clé : « rencontre/id ». */
export async function questionsDe(rencontres: readonly number[]): Promise<Map<string, InfoQuestion>> {
  const questions = new Map<string, InfoQuestion>();
  await Promise.all(
    rencontres.filter(aUnQuestionnaire).map(async (r) => {
      for (const q of (await questionnaireDe(r))?.questions ?? []) questions.set(`${r}/${q.id}`, { nom: q.notion, ...(q.lien ? { lien: q.lien } : {}) });
    }),
  );
  return questions;
}

/** Notion écrite dans chaque question; clé : « rencontre/id ». */
export async function nomsQuestions(rencontres: readonly number[]): Promise<Map<string, string>> {
  return new Map([...(await questionsDe(rencontres))].map(([cle, q]) => [cle, q.nom]));
}

export async function tracesDe(rencontre: number): Promise<TraceExercice[]> {
  return TRACES[rencontre] ? (await TRACES[rencontre]()).default : [];
}

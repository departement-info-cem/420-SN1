import type { Questionnaire } from "../ValidationConnaissances/types";
import type { TraceExercice } from "../TraceInteractive/types";

/** Questionnaires et traces des rencontres : chargés à l'ouverture d'un panneau (noms des questions et des traces). */
const QUESTIONNAIRES: Record<number, () => Promise<{ default: Questionnaire }>> = {
  2: () => import("@site/src/data/validations/r02"),
  3: () => import("@site/src/data/validations/r03"),
  4: () => import("@site/src/data/validations/r04"),
  5: () => import("@site/src/data/validations/r05"),
  9: () => import("@site/src/data/validations/r09"),
  10: () => import("@site/src/data/validations/r10"),
  11: () => import("@site/src/data/validations/r11"),
};
const TRACES: Record<number, () => Promise<{ default: TraceExercice[] }>> = {
  1: () => import("@site/src/data/traces/r01"),
  2: () => import("@site/src/data/traces/r02"),
  3: () => import("@site/src/data/traces/r03"),
  4: () => import("@site/src/data/traces/r04"),
  5: () => import("@site/src/data/traces/r05"),
};

/** Identifiant du questionnaire d'une rencontre (progression/{uid}/questionnaires/{id}). */
export const idQuestionnaire = (rencontre: number): string => `r${String(rencontre).padStart(2, "0")}`;
export const aUnQuestionnaire = (rencontre: number): boolean => rencontre in QUESTIONNAIRES;

/** Notion écrite dans chaque question; clé : « rencontre/id ». */
export async function nomsQuestions(rencontres: readonly number[]): Promise<Map<string, string>> {
  const noms = new Map<string, string>();
  await Promise.all(
    rencontres.filter(aUnQuestionnaire).map(async (r) => {
      for (const q of (await QUESTIONNAIRES[r]()).default.questions) noms.set(`${r}/${q.id}`, q.notion);
    }),
  );
  return noms;
}

export async function tracesDe(rencontre: number): Promise<TraceExercice[]> {
  return TRACES[rencontre] ? (await TRACES[rencontre]()).default : [];
}

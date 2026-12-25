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

export async function questionnaireDe(rencontre: number): Promise<Questionnaire | null> {
  return aUnQuestionnaire(rencontre) ? (await QUESTIONNAIRES[rencontre]()).default : null;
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
      for (const q of (await QUESTIONNAIRES[r]()).default.questions) questions.set(`${r}/${q.id}`, { nom: q.notion, ...(q.lien ? { lien: q.lien } : {}) });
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

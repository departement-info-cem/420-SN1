import { chargerServices } from "../Compte/CompteContext";
import { questionnaireDepuis } from "./correction";
import type { Questionnaire } from "./types";

/** Questionnaire enregistré dans Firestore (questionnaires/{rXX}) par l'éditeur : /mon-espace/auto-evaluations. */
export interface Version {
  questionnaire: Questionnaire;
  /** Heure de l'enregistrement. */
  majLe: number;
  majPar?: string;
}

const DUREE = 10 * 60 * 1000;
const memoire = new Map<string, { le: number; version: Version }>();

export function retenirVersion(version: Version): void {
  memoire.set(version.questionnaire.id, { le: Date.now(), version });
}

/**
 * `id` : ex. « r04 ». `relire` : sans la copie gardée 10 minutes en mémoire (questionnaire affiché, éditeur). Une
 * lecture impossible ou un document absent est une erreur : il n'y a pas d'autre copie dans le site.
 */
export async function versionEnregistree(id: string, relire = false): Promise<Version> {
  const connue = memoire.get(id);
  if (!relire && connue && Date.now() - connue.le < DUREE) return connue.version;
  const lu = await (await chargerServices()).lireQuestionnaireEnregistre(id);
  if (!lu) throw new Error(`Le questionnaire « ${id} » n'est pas dans la base de données.`);
  const version: Version = { questionnaire: questionnaireDepuis(lu.donnees, id), majLe: lu.majLe, majPar: lu.majPar };
  retenirVersion(version);
  return version;
}

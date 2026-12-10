/**
 * Types de l'état des exercices de programmation (progression/{uid}/exercices/{id}, voir firestore.rules).
 * Le document est écrit par le serveur seulement; le site le lit pour l'étudiant (statuts, notions, comparaison)
 * et pour les enseignants du groupe (suivi).
 */

/** « non-commence » : aucun document pour l'exercice. */
export type Statut = "parfait" | "a-ameliorer" | "erreur" | "non-commence";

/** Verdict d'un exercice sur une notion. « non-demontree » : l'exercice ne permet pas de conclure (pas un échec). */
export type EtatNotion = "acquise" | "a-revoir" | "non-demontree";

/** « validee » : un enseignant a relu la remarque, qui n'est alors (et seulement alors) dans le document. */
export type RemarqueEtat = "aucune" | "en-attente" | "validee";

export interface VerdictNotion {
  id: string;
  etat: EtatNotion;
  justification?: string;
}

export interface ExerciceDoc {
  rencontre: number;
  statut: Exclude<Statut, "non-commence">;
  /** Date du dernier changement de statut (ms), 0 si inconnue. */
  statutLe: number;
  notions: VerdictNotion[];
  remarqueEtat: RemarqueEtat;
  remarque?: string;
  codeEtudiant?: string;
  solutionPossible?: string;
}

/** Notion visée par un exercice (admonition « Notions visées » de la page du cours). */
export interface NotionCatalogue {
  id: string;
  label: string;
}

/** Exercice des pages du cours (généré au build par plugins/exercices). */
export interface ExerciceCatalogue {
  /** Nom du fichier de l'exercice sans « .py » (ex. r05_cible). */
  id: string;
  rencontre: number;
  titre: string;
  notions: NotionCatalogue[];
}

/** Notion d'un exercice vue par l'étudiant : « a-venir » tant que l'exercice n'a pas de verdict. */
export type EtatAffiche = EtatNotion | "a-venir";

export interface LectureNotion {
  id: string;
  label: string;
  etat: EtatAffiche;
  justification?: string;
}

export interface Consentement {
  retroactionIag: boolean;
  /** Date de la dernière décision (ms), 0 si inconnue. */
  decideLe: number;
}

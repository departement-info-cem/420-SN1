/**
 * Types de l'état des exercices de programmation (progression/{uid}/exercices/{id}, voir firestore.rules).
 * Le document est écrit par le serveur seulement; le site le lit pour l'étudiant (statuts, notions, comparaison)
 * et pour les enseignants du groupe (suivi).
 */

/** Statut déterminé par l'IAG (Qwen), seulement avec le consentement de l'étudiant. */
export type StatutIag = "parfait" | "a-ameliorer" | "erreur";

/**
 * État affiché d'un exercice (voir statutDe dans calculs.ts) :
 * - « non-commence » : aucun document (aucun push, ou fichier identique au gabarit);
 * - « en-correction » : avec consentement, remise reçue (marque du relais GitHub dès le push) pas encore corrigée, ou
 *   statut IAG en attente (Qwen momentanément injoignable);
 * - « remis » : remis, sans statut IAG (sans consentement : sans aucune vérification; ou rétroaction impossible);
 * - sinon le statut IAG.
 */
export type Statut = StatutIag | "en-correction" | "remis" | "non-commence";

/**
 * Résultat de l'exécution du programme (un fait, affiché à tous) : « ok » s'exécute; « saisie » s'arrête sur un input()
 * (aucune saisie fournie, ce n'est pas une erreur); « erreur » plante; « delai » dépasse le délai (boucle infinie?).
 */
export type EtatExecution = "ok" | "saisie" | "erreur" | "delai";

/** Verdict d'un exercice sur une notion. « non-demontree » : l'exercice ne permet pas de conclure (pas un échec). */
export type EtatNotion = "acquise" | "a-revoir" | "non-demontree";

/** « validee » : un enseignant a relu la remarque, qui n'est alors (et seulement alors) dans le document. */
/** « non-publiee » : écartée par un·e enseignant·e (écran 13). */
export type RemarqueEtat = "aucune" | "en-attente" | "validee" | "non-publiee";

export interface VerdictNotion {
  id: string;
  etat: EtatNotion;
  justification?: string;
  /** Verdict modifié par un·e enseignant·e : `etat` est le sien, `auto` celui de l'IAG (absent s'il n'y en avait pas). */
  revisee?: boolean;
  auto?: EtatNotion;
}

/**
 * Ligne signalée dans le code de l'étudiant (sans texte : l'explication reste dans le brouillon jusqu'à validation).
 * « execution » : trace d'erreur de Python (pour tous); « iag » : relevée par Qwen (avec consentement).
 */
export interface LigneSignalee {
  ligne: number;
  type: "erreur" | "amelioration";
  source: "execution" | "iag";
}

export interface ExerciceDoc {
  rencontre: number;
  /** Déjà corrigé au moins une fois (commitSha connu) : peut être relancé (écrans 15 et 16). */
  corrige: boolean;
  /** Version du code corrigée : une modification par un·e enseignant·e ne vaut que pour elle. */
  commitSha?: string;
  /** Absent sans consentement (exercice « remis ») ou tant que Qwen n'a pas répondu. Celui de l'enseignant·e s'il a été modifié. */
  statut?: StatutIag;
  /** Le statut a été modifié par un·e enseignant·e (écran 26) : `statutAuto` garde celui de l'IAG. */
  statutRevise?: boolean;
  statutAuto?: StatutIag;
  /** Date du dernier changement de statut (ms), 0 si inconnue. */
  statutLe: number;
  /** Date de la première remise (ms); absente si le serveur ne l'a pas notée. */
  premierDepotLe?: number;
  /** Date de la dernière correction automatisée, c.-à-d. de la remise traitée (ms), 0 si inconnue. */
  retroactionLe: number;
  /** Exécution du programme remis (absente pour les anciens documents). */
  execution?: { etat: EtatExecution; ligne?: number };
  lignes: LigneSignalee[];
  /**
   * Consentement donné, et le statut ou la rétroaction IAG est à venir : remise reçue pas encore corrigée (marque
   * « reçu » du relais), ou Qwen était injoignable.
   */
  iagEnAttente: boolean;
  notions: VerdictNotion[];
  remarqueEtat: RemarqueEtat;
  remarque?: string;
  codeEtudiant?: string;
  /** Copiée par le serveur pour « parfait » et « à améliorer » seulement. */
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
  /** Verdict modifié par un·e enseignant·e. */
  revisee?: boolean;
}

export interface Consentement {
  retroactionIag: boolean;
  /** Date de la dernière décision (ms), 0 si inconnue. */
  decideLe: number;
}

/**
 * Modèle des évaluations en classe (PLAN-EVALUATIONS.md). Gardé synchronisé avec firestore.rules (section
 * « Évaluations ») et firestore-tests/evaluations.test.mjs.
 *
 * Le contenu d'une évaluation est séparé en deux documents :
 *  - evalContenus/{id} : ce que voit l'étudiant·e (énoncés, code), SANS aucune réponse;
 *  - evalCorriges/{id} : réponses attendues, solution des traces, solution possible des codes à écrire.
 * Les dates sont des millisecondes (epoch) : services.ts convertit les horodatages Firestore.
 */
import { numeroDe } from "../Identites/numeros";

import type { LigneSaisie, PorteeSaisie } from "../TraceInteractive/correction";
import type { EtapeTrace, Portee } from "../TraceInteractive/types";

export type Categorie = "controle" | "intra" | "final";
export type Nature = "formative" | "sommative";

export const CATEGORIES: Record<Categorie, string> = { controle: "Contrôle", intra: "Intra", final: "Final" };
export const NATURES: Record<Nature, string> = { formative: "Formatif", sommative: "Sommatif" };

// ── Contenu (sans réponses) ────────────────────────────────────────────────────
interface ElementBase {
  /** Identifiant stable dans l'évaluation (lettres minuscules, chiffres, tirets). */
  id: string;
  points: number;
  /** Énoncé (markdown). */
  enonce?: string;
}

/** Ce qui change d'une version à l'autre d'une question (même notion, code différent). */
export interface VarianteQuestion {
  code?: string;
  enonce?: string;
}

/** Question à réponse simple (même logique que ValidationConnaissances). */
export interface ElementQuestion extends ElementBase {
  type: "question";
  /** Code Python affiché. */
  code?: string;
  /** Code déjà montré dans les consignes (ex. données communes) : préparé avant l'exécution pas à pas du code. */
  prealable?: string;
  /**
   * Versions de la question (ex. versions 1, 2 et 3 d'un contrôle) : remplacent code et énoncé. Chaque
   * étudiant·e reçoit la même version pour toutes les questions (versionPour), enregistrée dans sa soumission.
   */
  variantes?: VarianteQuestion[];
}

/** Trace d'exécution à compléter (même modèle et même correction que TraceInteractive). */
export interface ElementTrace extends ElementBase {
  type: "trace";
  titre?: string;
  code: string;
  penalites?: { oubliee?: number; enTrop?: number; malPlacee?: number };
  /** Versions de la trace (voir ElementQuestion.variantes) : remplacent code et énoncé; `code` est celui de la version 1. */
  variantes?: VarianteQuestion[];
}

/** Code à écrire sans PyCharm (comme TentativeExercice) : corrigé à la main par l'enseignant·e. */
export interface ElementCode extends ElementBase {
  type: "code";
  enonce: string;
  /** Code de départ déjà inscrit dans la zone de réponse (ex. les données fournies), que l'étudiant·e complète. */
  depart?: string;
}

export type Element = ElementQuestion | ElementTrace | ElementCode;

export interface ContenuEvaluation {
  titre: string;
  categorie: Categorie;
  nature: Nature;
  consignes: string;
  /** Durée prévue, en minutes (repère affiché, aucune minuterie). */
  dureeMin: number | null;
  /** Montrer les réponses attendues après la soumission (petits contrôles). */
  revelerReponses: boolean;
  elements: Element[];
  majLe?: number;
  majPar?: string;
}

// ── Corrigé ────────────────────────────────────────────────────────────────────
export interface CorrigeVariante {
  reponse: string;
  acceptees?: string[];
  explication?: string;
}
export interface CorrigeQuestion extends CorrigeVariante {
  /** Réponses de chaque version, dans l'ordre de ElementQuestion.variantes. */
  variantes?: CorrigeVariante[];
}
export interface CorrigeTrace {
  portees: Portee[];
  etapes: EtapeTrace[];
  explication?: string;
  /** Une solution par version de la trace; les champs ci-dessus sont ceux de la version 1. */
  variantes?: { portees: Portee[]; etapes: EtapeTrace[]; explication?: string }[];
}
export interface CorrigeCode {
  solution?: string;
  /** Grille ou notes de correction (pour l'enseignant·e seulement). */
  grille?: string;
}
export type CorrigeElement = CorrigeQuestion | CorrigeTrace | CorrigeCode;

export interface Corrige {
  elements: Record<string, CorrigeElement>;
}

// ── Séance ─────────────────────────────────────────────────────────────────────
export interface Session {
  id: string;
  evaluation: string;
  /** Courriel de l'enseignant·e qui a lancé la séance (sa clé chiffre les soumissions). */
  par: string;
  /** Groupes visés; vide : rattrapage, avec le code seulement. */
  groupes: string[];
  /** Adresse du site du local (nom d'hôte) d'où la séance a été lancée. */
  hote: string;
  statut: "active" | "cloture";
  lanceLe: number;
  clotureLe?: number;
}

export type EtatMachine = "attente-code" | "en-cours" | "soumis";

export interface Machine {
  id: string;
  session: string;
  identifiant: string;
  etat: EtatMachine;
  repondus: number;
  total: number;
  vuLe: number;
  exclue: boolean;
}

// ── Réponses et soumissions ────────────────────────────────────────────────────
export interface ReponseQuestion {
  type: "question";
  texte: string;
}
export interface ReponseTrace {
  type: "trace";
  portees: PorteeSaisie[];
  lignes: LigneSaisie[];
}
export interface ReponseCode {
  type: "code";
  code: string;
}
export type Reponse = ReponseQuestion | ReponseTrace | ReponseCode;
export type Reponses = Record<string, Reponse>;

/** Correction d'un élément par l'enseignant·e (après déchiffrement). */
export interface CorrectionElement {
  /** Points donnés à la main : remplace la note automatique (null : note automatique). */
  points: number | null;
  commentaire?: string;
}

/** Contenu chiffré d'une soumission (champ « donnees »). */
export interface DonneesSoumission {
  version: 1;
  evaluation: string;
  soumisLe: number;
  /** « etudiant » : soumise par l'étudiant·e; « cloture » : soumise automatiquement à la clôture. */
  mode: "etudiant" | "cloture";
  /** Contenu tel qu'au moment de l'évaluation (lisible même si l'évaluation change ensuite). */
  snapshot: ContenuEvaluation;
  /** Version reçue (0 = version 1), pour les questions qui ont des variantes. */
  variante?: number;
  reponses: Reponses;
  correction?: Record<string, CorrectionElement>;
  corrigeLe?: number;
  corrigePar?: string;
}

/** Document evalSoumissions/{evaluation}__{uid} (en clair, sauf « donnees »). */
export interface Soumission {
  id: string;
  evaluation: string;
  session: string;
  uid: string;
  identifiant: string;
  groupe: string;
  par: string;
  donnees: string;
  soumisLe: number;
  majLe: number;
}

/** Identifiant d'une évaluation (garder synchronisé avec idValide de firestore.rules). */
export const ID_EVALUATION = /^[a-z0-9-]{1,40}$/;

/** N° étudiant (identités déchiffrées avec la clé de l'enseignant·e), sinon le début du pseudonyme. */
export function matriculeDe(identifiant: string): string {
  return numeroDe(identifiant);
}

/** Un élément a-t-il une réponse ? (progression, éléments sans réponse avant la soumission) */
export function estRepondu(element: Element, reponse: Reponse | undefined): boolean {
  if (!reponse) return false;
  if (reponse.type === "question") return reponse.texte.trim() !== "";
  if (reponse.type === "code") return reponse.code.trim() !== "" && (element.type !== "code" || reponse.code.trim() !== (element.depart ?? "").trim());
  return reponse.lignes.some((l) => l.ligne.trim() !== "" || l.affichage.trim() !== "" || Object.values(l.valeurs).some((v) => v.trim() !== ""));
}

/** Nombre de versions de l'évaluation (la plus grande liste de variantes; 1 sans variantes). */
export function nombreVersions(elements: Element[]): number {
  return Math.max(1, ...elements.map((e) => (e.type === "code" ? 0 : e.variantes?.length ?? 0)));
}

/**
 * Version d'un·e étudiant·e pour une évaluation : tirée de son compte, donc stable (même version après un
 * rechargement ou sur une autre machine) et répartie au hasard dans la classe.
 */
export function versionPour(uid: string, evaluation: string, nombre: number): number {
  let h = 2166136261;
  for (const c of `${evaluation}:${uid}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) % Math.max(1, nombre);
}

/** La question telle que la voit l'étudiant·e qui a cette version. */
export function questionVue(e: ElementQuestion, variante = 0): ElementQuestion {
  const v = e.variantes?.length ? e.variantes[variante % e.variantes.length] : undefined;
  return v ? { ...e, code: v.code ?? e.code, enonce: v.enonce ?? e.enonce } : e;
}

/** Le corrigé de la version de l'étudiant·e. */
export function corrigeVu<T>(c: { variantes?: T[] } | undefined, variante = 0): T | undefined {
  if (!c) return undefined;
  return c.variantes?.length ? c.variantes[variante % c.variantes.length] : (c as T);
}

/** La trace telle que la voit l'étudiant·e qui a cette version. */
function traceVue(e: ElementTrace, variante: number): ElementTrace {
  const v = e.variantes?.length ? e.variantes[variante % e.variantes.length] : undefined;
  return v ? { ...e, code: v.code ?? e.code, enonce: v.enonce ?? e.enonce } : e;
}

/** L'élément tel que le voit l'étudiant·e (les questions et les traces peuvent avoir des versions). */
export function elementVu(e: Element, variante = 0): Element {
  return e.type === "question" ? questionVue(e, variante) : e.type === "trace" ? traceVue(e, variante) : e;
}

export function totalPoints(elements: Element[]): number {
  return elements.reduce((s, e) => s + (Number.isFinite(e.points) ? e.points : 0), 0);
}

const ORDRE_CATEGORIES: Record<Categorie, number> = { controle: 0, intra: 1, final: 2 };

/**
 * Ordre des listes d'évaluations (Lancer et Éditeur) : contrôles, puis intra et final; à l'intérieur, ce que
 * l'enseignant·e n'a jamais lancé d'abord (`comptes` : soumissions par évaluation), puis par identifiant.
 */
export function trierEvaluations<T extends { id: string; contenu: { categorie: Categorie } }>(liste: T[], comptes: Map<string, number>): T[] {
  const lancee = (id: string) => Number((comptes.get(id) ?? 0) > 0);
  return [...liste].sort(
    (a, b) =>
      ORDRE_CATEGORIES[a.contenu.categorie] - ORDRE_CATEGORIES[b.contenu.categorie] || lancee(a.id) - lancee(b.id) || a.id.localeCompare(b.id, "fr", { numeric: true }),
  );
}

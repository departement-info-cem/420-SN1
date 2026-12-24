/**
 * Ce que le navigateur garde pour les évaluations (localStorage, NON chiffré) :
 *  - l'identifiant de la machine (une valeur aléatoire par navigateur);
 *  - la sauvegarde automatique des réponses, par évaluation et par compte : si la page se ferme par accident,
 *    l'étudiant·e retape le code et retrouve ses réponses. Effacée dès la soumission (postes partagés du local);
 *  - (sessionStorage) la sortie du mode évaluation pour une séance (soumis ou machine exclue) et la séance rejointe avec
 *    son code.
 */
import type { Reponses } from "./types";

const CLE_MACHINE = "sn1-eval-machine";
const prefixeReponses = "sn1-eval-reponses:";

/** Charge les services Firestore des évaluations à la demande (navigateur seulement). */
export const chargerEvaluations = () => import("./services");

function stockage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function idMachine(): string {
  const s = stockage();
  let id = s?.getItem(CLE_MACHINE) ?? "";
  if (!/^[A-Za-z0-9]{8,32}$/.test(id)) {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    id = [...crypto.getRandomValues(new Uint8Array(16))].map((o) => alphabet[o % alphabet.length]).join("");
    s?.setItem(CLE_MACHINE, id);
  }
  return id;
}

export interface SauvegardeLocale {
  reponses: Reponses;
  majLe: number;
}

const cle = (evaluation: string, uid: string) => `${prefixeReponses}${evaluation}:${uid}`;

export function lireReponses(evaluation: string, uid: string): SauvegardeLocale | null {
  try {
    const brut = stockage()?.getItem(cle(evaluation, uid));
    if (!brut) return null;
    const d = JSON.parse(brut) as SauvegardeLocale;
    return d && typeof d.reponses === "object" && typeof d.majLe === "number" ? d : null;
  } catch {
    return null;
  }
}

export function ecrireReponses(evaluation: string, uid: string, reponses: Reponses): number {
  const majLe = Date.now();
  try {
    stockage()?.setItem(cle(evaluation, uid), JSON.stringify({ reponses, majLe }));
  } catch {
    // Stockage plein ou interdit : l'évaluation continue, sans filet.
  }
  return majLe;
}

export function effacerReponses(evaluation: string, uid: string): void {
  stockage()?.removeItem(cle(evaluation, uid));
}

// ── Sortie du mode évaluation (onglet courant) ─────────────────────────────────
export type Sortie = "soumis" | "exclue";
const cleSortie = (session: string) => `sn1-eval-sortie:${session}`;

export function lireSortie(session: string): Sortie | null {
  try {
    return (window.sessionStorage.getItem(cleSortie(session)) as Sortie | null) ?? null;
  } catch {
    return null;
  }
}

// ── Séance rejointe avec son code (onglet courant), par compte ─────────────────
// Elle prime sur celle du groupe : une autre séance lancée ensuite ne fait pas quitter celle en cours.
const cleSeance = (uid: string) => `sn1-eval-seance:${uid}`;

export function lireSeanceChoisie(uid: string | undefined): string | null {
  if (!uid) return null;
  try {
    return window.sessionStorage.getItem(cleSeance(uid));
  } catch {
    return null;
  }
}

export function noterSeanceChoisie(uid: string, session: string): void {
  try {
    window.sessionStorage.setItem(cleSeance(uid), session);
  } catch {
    // ignoré
  }
}

export function noterSortie(session: string, sortie: Sortie): void {
  try {
    window.sessionStorage.setItem(cleSortie(session), sortie);
  } catch {
    // ignoré
  }
  window.dispatchEvent(new Event("sn1-eval-sortie"));
}

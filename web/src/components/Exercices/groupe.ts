/**
 * Calculs du suivi d'un groupe (écrans enseignant 8 et 9). Fonctions pures, testées par calculs.test.mjs.
 */
import { CHIFFRE, numeroDe } from "../Identites/numeros";
import {
  compter,
  comptesVides,
  exercicesDeRencontre,
  nouvelleVersionEnCorrection,
  pourcentParfaits,
  rencontresDe,
  STATUTS,
  statutDe,
  type Comptes,
  type Exercices,
} from "./calculs";
import type { ExerciceCatalogue, ExerciceDoc, Statut } from "./types";

export interface EtudiantSuivi {
  identifiant: string;
  groupe?: string;
  uid?: string;
  surnom?: string;
  /** Saisis par l'enseignant·e (écrans 10 et 11) : remplis à l'affichage seulement, une fois la clé saisie. */
  nom?: string;
  prenom?: string;
  /** Champ chiffré de l'autorisation (../Identites/chiffrement.ts). */
  identite?: unknown;
  /** Nom GitHub : chiffré (« github »), et en clair à l'affichage seulement, une fois la clé saisie. */
  github?: unknown;
  loginGithub?: string;
  /** Dépôt GitHub (index suiviGroupes, dès le premier exercice corrigé) : chiffré, puis organisation/nom à l'affichage. */
  depotChiffre?: string;
  depot?: string;
  /** « Étudiant·e 7 » : désigne la personne dans son groupe sans la clé (avecReperes). */
  repere?: string;
  exercices: Exercices;
  /** undefined : non lu (pas de compte, aucun statut IAG, ou lecture refusée); null : aucune décision; sinon le choix. */
  iag?: boolean | null;
}

/** Mêmes règles que pour l'étudiant (iagAutoriseDe) : un statut IAG n'est montré qu'avec son consentement. */
export function iagEtudiant(e: Pick<EtudiantSuivi, "iag">): boolean {
  return e.iag === undefined || e.iag === true;
}

/**
 * Le statut et les notions de cet exercice peuvent-ils être modifiés (écran 26)? Seulement s'il a été corrigé, avec le
 * consentement à la rétroaction IAG. Consentement non lu (undefined) : le code conservé en est le signe (il ne l'est pas
 * sans consentement). La fonction modifierEvaluation refait la vérification.
 */
export function peutModifierEvaluation(e: Pick<EtudiantSuivi, "iag">, doc: ExerciceDoc | undefined): boolean {
  return !!doc?.commitSha && (e.iag === true || (e.iag === undefined && !!doc.codeEtudiant));
}

/** Compte de test (faux étudiant) : son adresse est un alias test-… (functions/enseignants.js, creerCompteTest). */
export function estCompteTest(e: Pick<EtudiantSuivi, "identifiant">): boolean {
  return e.identifiant.startsWith("test-");
}

/**
 * Nom d'un·e étudiant·e dans les pages enseignantes : « Nom, Prénom » ou le numéro quand ils sont déchiffrés, sinon le repère. Jamais
 * le surnom. Les tableaux du suivi et de la carte des notions montrent « 🔒 chiffré » au-dessus du repère (estChiffre).
 */
export function libelleSuivi(e: Pick<EtudiantSuivi, "identifiant" | "nom" | "prenom" | "repere">): string {
  if (e.nom && e.prenom) return `${e.nom}, ${e.prenom}`;
  return estChiffre(e) ? e.repere ?? "Étudiant·e" : numeroDe(e.identifiant);
}

/** Ni nom ni numéro lisibles : il faut la clé. */
export function estChiffre(e: Pick<EtudiantSuivi, "identifiant" | "nom" | "prenom">): boolean {
  return !(e.nom && e.prenom) && numeroDe(e.identifiant) === CHIFFRE;
}

/** Ordre des noms de libelleSuivi (« Étudiant·e 2 » avant « Étudiant·e 10 »). */
export function comparerNom(a: EtudiantSuivi, b: EtudiantSuivi): number {
  return libelleSuivi(a).localeCompare(libelleSuivi(b), "fr", { numeric: true });
}

/**
 * Numérote les étudiant·es d'UN groupe, dans l'ordre des pseudonymes : le même numéro sur toutes les pages et tous les
 * postes, quel que soit le tri. Les comptes de test ne prennent pas de numéro. Un ajout ou un retrait peut décaler la suite.
 */
export function avecReperes<T extends EtudiantSuivi>(groupe: readonly T[]): T[] {
  const ordre = groupe.filter((e) => !estCompteTest(e)).map((e) => e.identifiant).sort();
  const rangs = new Map(ordre.map((id, i) => [id, i + 1]));
  return groupe.map((e) => (rangs.has(e.identifiant) ? { ...e, repere: `Étudiant·e ${rangs.get(e.identifiant)}` } : e));
}

/** Plusieurs groupes dans la même liste : le numéro du groupe s'ajoute au repère. */
export function reperesAvecGroupe<T extends EtudiantSuivi>(etudiants: readonly T[]): T[] {
  return etudiants.map((e) => (e.repere && e.groupe ? { ...e, repere: `${e.repere} · ${e.groupe}` } : e));
}

/** « org/exercices-camb-dev » → « exercices-camb-dev ». */
export function depotCourt(depot: string | undefined): string | undefined {
  return depot ? depot.split("/").pop() : undefined;
}

/** Page GitHub de « org/depot »; rien si la valeur n'a pas cette forme. */
export function urlDepot(depot: string | undefined): string | undefined {
  return depot && /^[\w.-]+\/[\w.-]+$/.test(depot) ? `https://github.com/${depot}` : undefined;
}

/** Nom court d'un exercice pour un en-tête de colonne : « r05_liste_aleatoire_boucle » → « liste aleatoire boucle ». */
export function nomCourtExercice(id: string): string {
  return id.replace(/^r\d+_/, "").replace(/_/g, " ");
}

/** Texte sans accents ni majuscules, pour la recherche. */
function sansAccents(texte: string): string {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** L'étudiant correspond-il à la recherche (nom, repère, surnom, identifiant, courriel ou dépôt GitHub)? */
export function correspond(e: EtudiantSuivi, recherche: string): boolean {
  const r = sansAccents(recherche.trim());
  if (!r) return true;
  return [e.nom, e.prenom, e.nom && e.prenom ? `${e.nom}, ${e.prenom}` : undefined, e.repere, e.surnom, numeroDe(e.identifiant), e.identifiant, e.depot, e.loginGithub].some(
    (t) => t && sansAccents(t).includes(r),
  );
}

export interface LigneGroupe {
  etudiant: EtudiantSuivi;
  global: Comptes;
  parRencontre: Record<number, Comptes>;
}

export type Tri = "nom" | "parfaits" | "erreurs";

/** Une ligne par étudiant. Tri : nom; % parfaits (les plus en difficulté d'abord); nombre d'erreurs (le plus d'abord). */
export function lignesGroupe(catalogue: readonly ExerciceCatalogue[], etudiants: readonly EtudiantSuivi[], tri: Tri = "nom"): LigneGroupe[] {
  const rencontres = rencontresDe(catalogue);
  const lignes = etudiants.map((etudiant) => {
    const iag = iagEtudiant(etudiant);
    const parRencontre: Record<number, Comptes> = {};
    for (const r of rencontres) parRencontre[r] = compter(exercicesDeRencontre(catalogue, r), etudiant.exercices, iag);
    return { etudiant, global: compter(catalogue, etudiant.exercices, iag), parRencontre };
  });
  return lignes.sort((a, b) => {
    if (tri === "parfaits") return pourcentParfaits(a.global) - pourcentParfaits(b.global) || comparerNom(a.etudiant, b.etudiant);
    if (tri === "erreurs") return b.global.erreur - a.global.erreur || comparerNom(a.etudiant, b.etudiant);
    return comparerNom(a.etudiant, b.etudiant);
  });
}

function additionner(a: Comptes, b: Comptes): Comptes {
  const somme = comptesVides();
  for (const s of STATUTS) somme[s] = a[s] + b[s];
  somme.total = a.total + b.total;
  return somme;
}

/** Comptes de tout le groupe : par exercice-étudiant (un étudiant sans document compte « non commencé »). */
export function totalGroupe(lignes: readonly LigneGroupe[]): Comptes {
  return lignes.reduce((t, l) => additionner(t, l.global), comptesVides());
}

export function totalRencontre(lignes: readonly LigneGroupe[], rencontre: number): Comptes {
  const zero = comptesVides();
  return lignes.reduce((t, l) => additionner(t, l.parRencontre[rencontre] ?? zero), zero);
}

/** Comptes d'un ensemble d'étudiants sur tout le catalogue (cartes des groupes de l'écran 8). */
export function comptesEtudiants(catalogue: readonly ExerciceCatalogue[], etudiants: readonly EtudiantSuivi[]): Comptes {
  return etudiants.reduce((t, e) => additionner(t, compter(catalogue, e.exercices, iagEtudiant(e))), comptesVides());
}

export interface CelluleExercice {
  statut: Statut;
  /** Remarque rédigée par l'IAG qui attend la validation de l'enseignant. */
  enAttente: boolean;
  /** Exercice déjà corrigé dont une nouvelle version attend sa correction (l'ancien statut reste affiché). */
  nouvelleVersion: boolean;
  doc?: ExerciceDoc;
}

export interface LigneMatrice {
  etudiant: EtudiantSuivi;
  cellules: CelluleExercice[];
  comptes: Comptes;
}

/** Matrice de l'écran 9 : pour chaque étudiant, l'état de chaque exercice de la rencontre, et ses comptes. */
export function matriceRencontre(
  catalogue: readonly ExerciceCatalogue[],
  etudiants: readonly EtudiantSuivi[],
  rencontre: number,
): { exercices: ExerciceCatalogue[]; lignes: LigneMatrice[] } {
  const exercices = exercicesDeRencontre(catalogue, rencontre);
  const lignes = [...etudiants].sort(comparerNom).map((etudiant) => {
    const iag = iagEtudiant(etudiant);
    return {
      etudiant,
      cellules: exercices.map((e) => {
        const doc = etudiant.exercices.get(e.id);
        return {
          statut: statutDe(doc, iag),
          enAttente: iag && doc?.remarqueEtat === "en-attente",
          nouvelleVersion: nouvelleVersionEnCorrection(doc, iag),
          ...(doc ? { doc } : {}),
        };
      }),
      comptes: compter(exercices, etudiant.exercices, iag),
    };
  });
  return { exercices, lignes };
}

/** % de « parfait » du groupe pour chaque exercice de la matrice (ligne du bas de l'écran 9). */
export function pourcentsParExercice(lignes: readonly LigneMatrice[], nbExercices: number): number[] {
  return Array.from({ length: nbExercices }, (_, i) => {
    const parfaits = lignes.filter((l) => l.cellules[i]?.statut === "parfait").length;
    return lignes.length ? Math.round((parfaits / lignes.length) * 100) : 0;
  });
}

/** Sous ce seuil, l'exercice est signalé « à revoir » pour le groupe (maquette de l'écran 9). */
export const SEUIL_A_REVOIR = 50;

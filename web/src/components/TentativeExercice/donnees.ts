/**
 * Sauvegarde d'une tentative d'exercice « comme à l'examen » (voir README.md).
 * Enregistrée dans Firebase : progression/{uid}/tentatives/{id}, champ `donnees` = JSON de cette sauvegarde.
 *
 * Chaque version est un essai « comme à l'examen » : écrite sans exécution, soumise (figée), puis exécutée.
 * versions[0] est la tentative initiale.
 */
import { nettoyerCollage } from "../ExecutionPasAPas/collage";

export { nettoyerCollage, nettoyerFrappe } from "../ExecutionPasAPas/collage";

/** Taille maximale d'un texte (le document entier est limité à 100 000 caractères par firestore.rules). */
export const TAILLE_MAX = 20000;
/** Taille maximale du JSON enregistré : marge sous la limite de 100 000 caractères de firestore.rules. */
export const TAILLE_MAX_SAUVEGARDE = 95000;

export interface Version {
  texte: string;
  /** Date de soumission (ms depuis 1970). */
  le: number;
}

export interface Sauvegarde {
  version: 2;
  /** Versions soumises (figées), de la plus ancienne à la plus récente. versions[0] = tentative initiale. */
  versions: Version[];
  /**
   * Version en cours d'écriture (enregistrée automatiquement), ou null si aucune n'est ouverte.
   * Avant la première soumission, c'est le brouillon de la tentative initiale (jamais null).
   */
  brouillon: string | null;
}

export function sauvegardeVide(depart = ""): Sauvegarde {
  return { version: 2, versions: [], brouillon: depart };
}

function lireVersion(v: unknown): Version | null {
  if (!v || typeof v !== "object") return null;
  const { texte, le } = v as Record<string, unknown>;
  if (typeof texte !== "string" || typeof le !== "number" || !Number.isFinite(le)) return null;
  return { texte: texte.slice(0, TAILLE_MAX), le };
}

/**
 * JSON enregistré (ou null) → sauvegarde. Tolère un contenu invalide (sauvegarde vide).
 * Lit aussi l'ancien format (version 1 : soumise + corrigee modifiable) : la tentative soumise devient la
 * version 1 et l'ancienne « version corrigée » devient la version en cours (à soumettre).
 */
export function lireSauvegarde(brut: string | null, depart = ""): Sauvegarde {
  if (!brut) return sauvegardeVide(depart);
  try {
    const d = JSON.parse(brut) as Record<string, unknown>;
    if (!d || typeof d !== "object") return sauvegardeVide(depart);
    if (d.version === 1) {
      const soumise = lireVersion(d.soumise);
      if (!soumise) return { version: 2, versions: [], brouillon: typeof d.brouillon === "string" ? d.brouillon.slice(0, TAILLE_MAX) : depart };
      const corrigee = lireVersion(d.corrigee);
      return { version: 2, versions: [soumise], brouillon: corrigee ? corrigee.texte : null };
    }
    if (d.version !== 2) return sauvegardeVide(depart);
    const versions = Array.isArray(d.versions) ? d.versions.map(lireVersion).filter((v): v is Version => v !== null) : [];
    const brouillon = typeof d.brouillon === "string" ? d.brouillon.slice(0, TAILLE_MAX) : null;
    // Avant la première soumission, il y a toujours une boîte de saisie.
    return { version: 2, versions, brouillon: versions.length === 0 ? (brouillon ?? depart) : brouillon };
  } catch {
    return sauvegardeVide(depart);
  }
}

/** Soumet la version en cours : elle est figée à la fin de la liste et la boîte de saisie se ferme. */
export function soumettre(s: Sauvegarde, le: number): Sauvegarde {
  if (s.brouillon === null) return s;
  return { ...s, versions: [...s.versions, { texte: normaliserTexte(s.brouillon), le }], brouillon: null };
}

/** Vrai si la sauvegarde, une fois la version en cours soumise, tient encore dans un document Firestore. */
export function peutSoumettre(s: Sauvegarde): boolean {
  return JSON.stringify(soumettre(s, Date.now())).length <= TAILLE_MAX_SAUVEGARDE;
}

/** Texte tel qu'il sera exécuté ou copié : nettoyé (voir nettoyerCollage), lignes vides finales retirées. */
export function normaliserTexte(texte: string): string {
  return nettoyerCollage(texte).replace(/\s+$/, "");
}

/**
 * Code écrit dans une page .mdx (prop `code` ou `depart`) : l'indentation de la page est retirée
 * (indentation commune à toutes les lignes), ainsi que les lignes vides du début et de la fin.
 */
export function desindenter(texte: string): string {
  const lignes = texte.replace(/\r\n?/g, "\n").split("\n");
  while (lignes.length && lignes[0].trim() === "") lignes.shift();
  while (lignes.length && lignes[lignes.length - 1].trim() === "") lignes.pop();
  const retrait = Math.min(...lignes.filter((l) => l.trim() !== "").map((l) => l.match(/^ */)![0].length));
  return lignes.map((l) => l.slice(Number.isFinite(retrait) ? retrait : 0)).join("\n");
}

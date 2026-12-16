/**
 * Sauvegarde d'une tentative d'exercice « comme à l'examen » (voir README.md).
 * Enregistrée dans Firebase : progression/{uid}/tentatives/{id}, champ `donnees` = JSON de cette sauvegarde.
 */

/** Taille maximale d'un texte (le document entier est limité à 100 000 caractères par firestore.rules). */
export const TAILLE_MAX = 20000;

export interface Version {
  texte: string;
  /** Date (ms depuis 1970). */
  le: number;
}

export interface Sauvegarde {
  version: 1;
  /** Texte en cours d'écriture, avant la soumission. */
  brouillon: string;
  /** Tentative soumise : figée, c'est ce que l'enseignant·e regarde en premier. */
  soumise: Version | null;
  /** Version corrigée après la soumission (copie modifiable de la tentative), ou null. */
  corrigee: Version | null;
}

export function sauvegardeVide(depart = ""): Sauvegarde {
  return { version: 1, brouillon: depart, soumise: null, corrigee: null };
}

function lireVersion(v: unknown): Version | null {
  if (!v || typeof v !== "object") return null;
  const { texte, le } = v as Record<string, unknown>;
  if (typeof texte !== "string" || typeof le !== "number" || !Number.isFinite(le)) return null;
  return { texte: texte.slice(0, TAILLE_MAX), le };
}

/** JSON enregistré (ou null) → sauvegarde. Tolère un contenu invalide (sauvegarde vide). */
export function lireSauvegarde(brut: string | null, depart = ""): Sauvegarde {
  if (!brut) return sauvegardeVide(depart);
  try {
    const d = JSON.parse(brut) as Record<string, unknown>;
    if (!d || d.version !== 1) return sauvegardeVide(depart);
    const soumise = lireVersion(d.soumise);
    return {
      version: 1,
      brouillon: typeof d.brouillon === "string" ? d.brouillon.slice(0, TAILLE_MAX) : depart,
      soumise,
      // Une version corrigée sans tentative soumise n'a pas de sens.
      corrigee: soumise ? lireVersion(d.corrigee) : null,
    };
  } catch {
    return sauvegardeVide(depart);
  }
}

/** Texte tel qu'il sera exécuté ou copié : fins de ligne Windows normalisées, lignes vides finales retirées. */
export function normaliserTexte(texte: string): string {
  return texte.replace(/\r\n?/g, "\n").replace(/\s+$/, "");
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

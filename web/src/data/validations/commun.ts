/**
 * Éléments partagés par les questionnaires d'auto-validation (src/data/validations/rXX.ts).
 * Ce fichier n'est pas un questionnaire : le script de vérification l'ignore.
 */

/** Joint des lignes de markdown (évite d'écrire des \n). */
export const l = (...lignes: string[]): string => lignes.join("\n");

/** Consignes des questionnaires où l'on écrit ce que le code affiche dans la console. */
export const CONSIGNES_SORTIE = l(
  "- Répondez **sans** PyCharm ni le site du cours : c'est ainsi que se déroulera le questionnaire en classe.",
  "- Pour chaque numéro, écrivez **exactement** ce que le code affiche dans la console.",
  "- Toutes les réponses tiennent sur **une seule ligne**.",
  '- Les espaces comptent : `print(x, end=" ")` remplace le saut de ligne par **une espace**.',
  "- Les espaces à la toute fin de votre réponse sont ignorées.",
);

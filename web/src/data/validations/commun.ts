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
  "- **Changez de ligne** au même endroit que le code : chaque `print` commence une nouvelle ligne.",
  "- Les espaces **à l'intérieur** d'une ligne comptent.",
  "- Les espaces au début et à la fin de chaque ligne sont ignorées.",
);

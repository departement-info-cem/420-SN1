/** Rencontres qui ont des notions, dans l'ordre. */
export const RENCONTRES: readonly number[] = [1, 2, 3, 4, 5, 9, 10, 11];
export { SESSION } from "../MesGroupes/choix";
/** Sujets des rencontres (mêmes que les titres des questionnaires). */
export const TITRES: Record<number, string> = {
  1: "Variables, types et affichage",
  2: "Scripts, listes et f-strings",
  3: "Fonctions, portée, tuples et set",
  4: "Conditions, while et raise",
  5: "For, zip, dict et try/except",
  9: "Fichiers et graphiques",
  10: "NumPy et simulation",
  11: "Pandas",
};

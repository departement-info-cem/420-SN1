import { NOTIONS } from "../../data/notions";

/** Rencontres qui ont des notions, dans l'ordre. */
export const RENCONTRES = Object.keys(NOTIONS)
  .map(Number)
  .sort((a, b) => a - b);
/** Valeur du paramètre « rencontre » pour toutes les rencontres. */
export const SESSION = "session";
/** Sujets des rencontres (mêmes que les titres des questionnaires, src/data/validations). */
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

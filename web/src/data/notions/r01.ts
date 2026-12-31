import type { NotionCours } from "./types";

/** Rencontre 1 : 10 notions d'exercices, en 5 notions. */
const notions: NotionCours[] = [
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: ["operateurs-arithmetiques", "priorite-des-operations", "division-entiere-vs-decimale", "reste-d-une-division", "round"],
  },
  {
    id: "types",
    nom: "Types et conversions",
    exercices: ["conversion-de-types-str", "float"],
  },
  {
    id: "chaines",
    nom: "Chaînes de caractères",
    exercices: ["concatenation-de-chaines"],
  },
  {
    id: "variables",
    nom: "Variables et affectation",
    exercices: ["variables"],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["print-avec-plusieurs-valeurs"],
  },
];

export default notions;

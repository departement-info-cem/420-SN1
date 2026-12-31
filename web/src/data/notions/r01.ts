import type { NotionCours } from "./types";

/** Rencontre 1 : 10 notions d'exercices et 8 notions de traces, en 5 notions. */
const notions: NotionCours[] = [
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: ["operateurs-arithmetiques", "priorite-des-operations", "division-entiere-vs-decimale", "reste-d-une-division", "round"],
    traces: ["Opérateurs arithmétiques"],
  },
  {
    id: "types",
    nom: "Types et conversions",
    exercices: ["conversion-de-types-str", "float"],
    traces: [],
  },
  {
    id: "chaines",
    nom: "Chaînes de caractères",
    exercices: ["concatenation-de-chaines"],
    traces: [],
  },
  {
    id: "variables",
    nom: "Variables et affectation",
    exercices: ["variables"],
    traces: ["Variables", "Réaffectation", "Ordre d'exécution", "Échange de valeurs", "Variable temporaire", "Opérateur d'assignation ="],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["print-avec-plusieurs-valeurs"],
    traces: ["f-string"],
  },
];

export default notions;

import type { NotionRegroupee } from "./types";

/** Rencontre 1 : 10 notions d'exercices, 0 questions et 8 notions de traces, en 5 notions. */
const notions: NotionRegroupee[] = [
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: ["operateurs-arithmetiques", "priorite-des-operations", "division-entiere-vs-decimale", "reste-d-une-division", "round"],
    questions: [],
    traces: ["Opérateurs arithmétiques"],
  },
  {
    id: "types",
    nom: "Types et conversions",
    exercices: ["conversion-de-types-str", "float"],
    questions: [],
    traces: [],
  },
  {
    id: "chaines",
    nom: "Chaînes de caractères",
    exercices: ["concatenation-de-chaines"],
    questions: [],
    traces: [],
  },
  {
    id: "variables",
    nom: "Variables et affectation",
    exercices: ["variables"],
    questions: [],
    traces: ["Variables", "Réaffectation", "Ordre d'exécution", "Échange de valeurs", "Variable temporaire", "Opérateur d'assignation ="],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["print-avec-plusieurs-valeurs"],
    questions: [],
    traces: ["f-string"],
  },
];

export default notions;

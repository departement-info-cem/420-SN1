import type { NotionRegroupee } from "./types";

/** Rencontre 2 : 25 notions d'exercices, 15 questions et 8 notions de traces, en 13 notions. */
const notions: NotionRegroupee[] = [
  {
    id: "variables",
    nom: "Variables et affectation",
    exercices: ["variables", "calculs-et-affectation", "variables-intermediaires"],
    questions: ["trace-script", "reaffectation-fstring"],
    traces: ["Variables", "Réaffectation", "Ordre d'exécution", "Commentaires"],
  },
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: [
      "operateurs-arithmetiques",
      "round",
      "puissances-de-10",
      "division-entiere-et-modulo",
      "module-math-racine-carree",
      "module-random",
      "module-random-nombre-entier-aleatoire-entre-deux-bornes",
    ],
    questions: ["operateurs-arithmetiques", "pow-round", "module-math"],
    traces: ["math.sqrt", "Opérateurs / et **"],
  },
  {
    id: "types",
    nom: "Types et conversions",
    exercices: ["types-numeriques"],
    questions: ["conversion-int"],
    traces: [],
  },
  {
    id: "chaines",
    nom: "Chaînes de caractères",
    exercices: [],
    questions: ["concatenation-len", "methodes-chaine"],
    traces: [],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings"],
    questions: ["fstring-expression"],
    traces: ["f-string", "Affichage"],
  },
  {
    id: "index-liste",
    nom: "Liste : accéder par index",
    exercices: ["acces-par-index"],
    questions: ["indices-liste", "indice-variable"],
    traces: [],
  },
  {
    id: "listes",
    nom: "Liste : créer et modifier",
    exercices: ["listes", "liste-vide", "append"],
    questions: ["append-remove-len", "concatenation-sorted"],
    traces: [],
  },
  {
    id: "agregation-liste",
    nom: "sum(), len(), min() et max()",
    exercices: ["sum", "len"],
    questions: ["moyenne-sum-len"],
    traces: [],
  },
  {
    id: "accumulateur",
    nom: "Compteur et accumulateur",
    exercices: ["accumulation-dans-une-variable"],
    questions: [],
    traces: [],
  },
  {
    id: "listes-imbriquees",
    nom: "Listes imbriquées",
    exercices: ["listes-imbriquees-liste-de-listes", "acces-par-double-index"],
    questions: ["listes-imbriquees"],
    traces: [],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["listes-paralleles"],
    questions: [],
    traces: [],
  },
  {
    id: "documentation",
    nom: "Lire la documentation",
    exercices: ["lecture-de-documentation", "acces-a-la-documentation"],
    questions: [],
    traces: [],
  },
  {
    id: "debogueur",
    nom: "Débogueur",
    exercices: ["execution-en-mode-debogage-debogueur"],
    questions: [],
    traces: [],
  },
];

export default notions;

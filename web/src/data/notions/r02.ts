import type { NotionCours } from "./types";

/** Rencontre 2 : 25 notions d'exercices et 8 notions de traces, en 13 notions. */
const notions: NotionCours[] = [
  {
    id: "variables",
    nom: "Variables et affectation",
    exercices: ["variables", "calculs-et-affectation", "variables-intermediaires"],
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
    traces: ["math.sqrt", "Opérateurs / et **"],
  },
  {
    id: "types",
    nom: "Types et conversions",
    exercices: ["types-numeriques"],
    traces: [],
  },
  {
    id: "chaines",
    nom: "Chaînes de caractères",
    exercices: [],
    traces: [],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings"],
    traces: ["f-string", "Affichage"],
  },
  {
    id: "index-liste",
    nom: "Liste : accéder par index",
    exercices: ["acces-par-index"],
    traces: [],
  },
  {
    id: "listes",
    nom: "Liste : créer et modifier",
    exercices: ["listes", "liste-vide", "append"],
    traces: [],
  },
  {
    id: "agregation-liste",
    nom: "sum(), len(), min() et max()",
    exercices: ["sum", "len"],
    traces: [],
  },
  {
    id: "accumulateur",
    nom: "Compteur et accumulateur",
    exercices: ["accumulation-dans-une-variable"],
    traces: [],
  },
  {
    id: "listes-imbriquees",
    nom: "Listes imbriquées",
    exercices: ["listes-imbriquees-liste-de-listes", "acces-par-double-index"],
    traces: [],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["listes-paralleles"],
    traces: [],
  },
  {
    id: "documentation",
    nom: "Lire la documentation",
    exercices: ["lecture-de-documentation", "acces-a-la-documentation"],
    traces: [],
  },
  {
    id: "debogueur",
    nom: "Débogueur",
    exercices: ["execution-en-mode-debogage-debogueur"],
    traces: [],
  },
];

export default notions;

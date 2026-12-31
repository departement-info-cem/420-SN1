import type { NotionCours } from "./types";

/** Rencontre 2 : 25 notions d'exercices, en 13 notions. */
const notions: NotionCours[] = [
  {
    id: "variables",
    nom: "Variables et affectation",
    exercices: ["variables", "calculs-et-affectation", "variables-intermediaires"],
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
  },
  {
    id: "types",
    nom: "Types et conversions",
    exercices: ["types-numeriques"],
  },
  {
    id: "chaines",
    nom: "Chaînes de caractères",
    exercices: [],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings"],
  },
  {
    id: "index-liste",
    nom: "Liste : accéder par index",
    exercices: ["acces-par-index"],
  },
  {
    id: "listes",
    nom: "Liste : créer et modifier",
    exercices: ["listes", "liste-vide", "append"],
  },
  {
    id: "agregation-liste",
    nom: "sum(), len(), min() et max()",
    exercices: ["sum", "len"],
  },
  {
    id: "accumulateur",
    nom: "Compteur et accumulateur",
    exercices: ["accumulation-dans-une-variable"],
  },
  {
    id: "listes-imbriquees",
    nom: "Listes imbriquées",
    exercices: ["listes-imbriquees-liste-de-listes", "acces-par-double-index"],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["listes-paralleles"],
  },
  {
    id: "documentation",
    nom: "Lire la documentation",
    exercices: ["lecture-de-documentation", "acces-a-la-documentation"],
  },
  {
    id: "debogueur",
    nom: "Débogueur",
    exercices: ["execution-en-mode-debogage-debogueur"],
  },
];

export default notions;

import type { NotionRegroupee } from "./types";

/** Rencontre 10 : 16 notions d'exercices, 15 questions et 0 notions de traces, en 8 notions. */
const notions: NotionRegroupee[] = [
  {
    id: "np-tableaux",
    nom: "Créer et manipuler un tableau",
    exercices: ["creation-de-tableaux-numpy", "shape", "dtype", "restructuration", "combinaison-de-tableaux"],
    questions: ["np-array-size", "np-arange"],
    traces: [],
  },
  {
    id: "np-vectorise",
    nom: "Calcul vectorisé",
    exercices: [
      "operateurs-arithmetiques-vectorises",
      "operateurs-arithmetiques",
      "fonctions-mathematiques-vectorisees",
      "numpy-vs-boucles-python",
    ],
    questions: ["np-vectorise", "np-abs-floor-ceil"],
    traces: [],
  },
  {
    id: "np-statistiques",
    nom: "Statistiques avec NumPy",
    exercices: ["fonctions-d-agregation"],
    questions: ["np-statistiques"],
    traces: [],
  },
  {
    id: "np-masques",
    nom: "Masques et filtrage",
    exercices: ["masques-booleens", "filtrage-direct"],
    questions: ["np-masque-et", "np-masque-ou", "np-bornes-masque", "np-somme-masque"],
    traces: [],
  },
  {
    id: "np-where",
    nom: "Remplacer avec np.where",
    exercices: ["transformation-conditionnelle"],
    questions: ["np-where", "np-where-moyenne"],
    traces: [],
  },
  {
    id: "np-bornes",
    nom: "Borner des valeurs",
    exercices: ["encadrement-de-valeurs"],
    questions: ["np-clip", "np-maximum-deux-tableaux", "np-maximum-minimum-bornes"],
    traces: [],
  },
  {
    id: "np-any-all",
    nom: "np.any et np.all",
    exercices: ["verification-de-conditions-globales"],
    questions: ["np-any-all"],
    traces: [],
  },
  {
    id: "np-aleatoire",
    nom: "Tableaux aléatoires",
    exercices: ["generation-aleatoire"],
    questions: [],
    traces: [],
  },
];

export default notions;

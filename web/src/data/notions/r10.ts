import type { NotionCours } from "./types";

/** Rencontre 10 : 16 notions d'exercices et 0 notions de traces, en 8 notions. */
const notions: NotionCours[] = [
  {
    id: "np-tableaux",
    nom: "Créer et manipuler un tableau",
    exercices: ["creation-de-tableaux-numpy", "shape", "dtype", "restructuration", "combinaison-de-tableaux"],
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
    traces: [],
  },
  {
    id: "np-statistiques",
    nom: "Statistiques avec NumPy",
    exercices: ["fonctions-d-agregation"],
    traces: [],
  },
  {
    id: "np-masques",
    nom: "Masques et filtrage",
    exercices: ["masques-booleens", "filtrage-direct"],
    traces: [],
  },
  {
    id: "np-where",
    nom: "Remplacer avec np.where",
    exercices: ["transformation-conditionnelle"],
    traces: [],
  },
  {
    id: "np-bornes",
    nom: "Borner des valeurs",
    exercices: ["encadrement-de-valeurs"],
    traces: [],
  },
  {
    id: "np-any-all",
    nom: "np.any et np.all",
    exercices: ["verification-de-conditions-globales"],
    traces: [],
  },
  {
    id: "np-aleatoire",
    nom: "Tableaux aléatoires",
    exercices: ["generation-aleatoire"],
    traces: [],
  },
];

export default notions;

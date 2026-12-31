import type { NotionCours } from "./types";

/** Rencontre 10 : 16 notions d'exercices, en 8 notions. */
const notions: NotionCours[] = [
  {
    id: "np-tableaux",
    nom: "Créer et manipuler un tableau",
    exercices: ["creation-de-tableaux-numpy", "shape", "dtype", "restructuration", "combinaison-de-tableaux"],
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
  },
  {
    id: "np-statistiques",
    nom: "Statistiques avec NumPy",
    exercices: ["fonctions-d-agregation"],
  },
  {
    id: "np-masques",
    nom: "Masques et filtrage",
    exercices: ["masques-booleens", "filtrage-direct"],
  },
  {
    id: "np-where",
    nom: "Remplacer avec np.where",
    exercices: ["transformation-conditionnelle"],
  },
  {
    id: "np-bornes",
    nom: "Borner des valeurs",
    exercices: ["encadrement-de-valeurs"],
  },
  {
    id: "np-any-all",
    nom: "np.any et np.all",
    exercices: ["verification-de-conditions-globales"],
  },
  {
    id: "np-aleatoire",
    nom: "Tableaux aléatoires",
    exercices: ["generation-aleatoire"],
  },
];

export default notions;

import type { NotionCours } from "./types";

/** Rencontre 9 : 49 notions d'exercices, en 18 notions. */
const notions: NotionCours[] = [
  {
    id: "parcours-liste",
    nom: "Parcourir ou remplir une liste",
    exercices: ["listes", "boucle-for-in", "append", "construction-de-nouvelles-listes"],
  },
  {
    id: "longueur-liste",
    nom: "Longueur et liste vide",
    exercices: ["fonction-len", "len", "test-de-liste-vide"],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["listes-paralleles", "zip", "zip-avec-des-listes-de-longueurs-differentes", "deballage"],
  },
  {
    id: "enumerate",
    nom: "enumerate()",
    exercices: ["enumerate-avec-start-1", "combinaison-enumerate-zip"],
  },
  {
    id: "comprehension-liste",
    nom: "Compréhension de liste",
    exercices: ["comprehension-de-liste", "comprehension-de-liste-pour-extraire-des-donnees", "filtrage-if", "transformation-expression"],
  },
  {
    id: "listes-imbriquees",
    nom: "Listes imbriquées",
    exercices: ["liste-de-tuples", "listes-a-2-dimensions-listes-imbriquees", "acces-par-index-multiple-ou-deballage"],
  },
  {
    id: "dictionnaire",
    nom: "Dictionnaire : lire et modifier",
    exercices: ["dictionnaires", "acces-par-cle"],
  },
  {
    id: "parcours-dictionnaire",
    nom: "Parcourir un dictionnaire",
    exercices: ["items", "parcours-avec-items"],
  },
  {
    id: "collections-imbriquees",
    nom: "Dictionnaires et listes imbriqués",
    exercices: ["dictionnaires-imbriques", "dictionnaire-imbrique"],
  },
  {
    id: "moyennes",
    nom: "Calcul de moyennes",
    exercices: ["calcul-de-moyenne", "calcul-de-moyennes-sur-des-listes", "calcul-de-moyennes-par-index"],
  },
  {
    id: "graphiques",
    nom: "Graphiques : courbes, barres, points",
    exercices: [
      "matplotlib-plt-plot",
      "matplotlib-courbes-multiples",
      "multiples-appels-a-plot",
      "matplotlib-plt-bar",
      "matplotlib-plt-bar-et-couleurs-des-barres",
      "nuage-de-points-avec-matplotlib",
    ],
  },
  {
    id: "presentation-graphiques",
    nom: "Graphiques : présentation",
    exercices: [
      "titre-et-etiquettes-d-axes",
      "label-et-plt-legend",
      "couleurs-des-barres",
      "matplotlib-grille",
      "taille-de-la-figure",
      "sauvegarde",
    ],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings", "alignement-avec-f-strings", "formatage-de-pourcentage"],
  },
  {
    id: "if-elif-else",
    nom: "Conditions (if / elif / else)",
    exercices: [],
  },
  {
    id: "boucle-while",
    nom: "Boucle while",
    exercices: ["boucle-while"],
  },
  {
    id: "ensembles",
    nom: "Ensembles (set)",
    exercices: ["ensembles-accumulation", "operateur-in"],
  },
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: ["module-random"],
  },
  {
    id: "fonctions",
    nom: "Fonctions et DRY",
    exercices: ["code-generique"],
  },
];

export default notions;

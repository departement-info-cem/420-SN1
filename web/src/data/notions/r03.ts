import type { NotionCours } from "./types";

/** Rencontre 3 : 45 notions d'exercices, en 16 notions. */
const notions: NotionCours[] = [
  {
    id: "definir-fonction",
    nom: "Définir et appeler une fonction",
    exercices: [
      "definition-de-fonction",
      "definition-de-fonctions",
      "appel-de-fonction",
      "appels-multiples-d-une-meme-fonction",
      "docstring",
    ],
  },
  {
    id: "parametres",
    nom: "Paramètres et arguments",
    exercices: ["parametre", "parametres", "parametres-de-fonction", "definition-de-fonction-a-plusieurs-parametres"],
  },
  {
    id: "retour",
    nom: "Valeur de retour (return)",
    exercices: ["return", "retour-de-plusieurs-valeurs"],
  },
  {
    id: "composition",
    nom: "Fonctions qui s'appellent entre elles",
    exercices: ["appel-d-une-fonction-depuis-une-autre-reutilisation", "decomposition-d-un-probleme"],
  },
  {
    id: "portee",
    nom: "Portée des variables",
    exercices: ["portee-des-variables-locale-vs-globale", "variables-distinctes-de-meme-nom"],
  },
  {
    id: "refactorisation",
    nom: "Refactorisation et DRY",
    exercices: ["refactorisation", "detection-de-repetitions"],
  },
  {
    id: "modules",
    nom: "Modules et constantes",
    exercices: ["modules-creer-et-importer", "modules-completer-et-importer", "constantes"],
  },
  {
    id: "tuples",
    nom: "Tuples et déballage",
    exercices: ["tuple", "deballage"],
  },
  {
    id: "ensembles",
    nom: "Ensembles (set)",
    exercices: [
      "ensembles-set",
      "union",
      "intersection",
      "difference",
      "unicite-des-elements",
      "add",
      "len",
      "operateur-in",
      "conversion-de-types-et-tri-avec-sorted",
    ],
  },
  {
    id: "index-liste",
    nom: "Liste : accéder par index",
    exercices: ["acces-par-index"],
  },
  {
    id: "listes",
    nom: "Liste : créer et modifier",
    exercices: ["listes"],
  },
  {
    id: "agregation-liste",
    nom: "sum(), len(), min() et max()",
    exercices: ["min", "max", "sum-len-pour-aller-plus-loin"],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["listes-paralleles"],
  },
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: ["operateurs-arithmetiques", "round", "round-format-a-2-decimales", "notation-scientifique-en-python-e"],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings"],
  },
  {
    id: "documentation",
    nom: "Lire la documentation",
    exercices: ["lecture-de-documentation", "module-time-monotonicns", "mesure-du-temps-d-execution"],
  },
];

export default notions;

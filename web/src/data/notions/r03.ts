import type { NotionCours } from "./types";

/** Rencontre 3 : 45 notions d'exercices et 7 notions de traces, en 16 notions. */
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
    traces: ["Appel de fonction", "Ordre d'exécution"],
  },
  {
    id: "parametres",
    nom: "Paramètres et arguments",
    exercices: ["parametre", "parametres", "parametres-de-fonction", "definition-de-fonction-a-plusieurs-parametres"],
    traces: ["Paramètres", "Ordre des arguments"],
  },
  {
    id: "retour",
    nom: "Valeur de retour (return)",
    exercices: ["return", "retour-de-plusieurs-valeurs"],
    traces: ["return"],
  },
  {
    id: "composition",
    nom: "Fonctions qui s'appellent entre elles",
    exercices: ["appel-d-une-fonction-depuis-une-autre-reutilisation", "decomposition-d-un-probleme"],
    traces: ["Appels imbriqués"],
  },
  {
    id: "portee",
    nom: "Portée des variables",
    exercices: ["portee-des-variables-locale-vs-globale", "variables-distinctes-de-meme-nom"],
    traces: ["Portée locale"],
  },
  {
    id: "refactorisation",
    nom: "Refactorisation et DRY",
    exercices: ["refactorisation", "detection-de-repetitions"],
    traces: [],
  },
  {
    id: "modules",
    nom: "Modules et constantes",
    exercices: ["modules-creer-et-importer", "modules-completer-et-importer", "constantes"],
    traces: [],
  },
  {
    id: "tuples",
    nom: "Tuples et déballage",
    exercices: ["tuple", "deballage"],
    traces: [],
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
    traces: [],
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
    exercices: ["listes"],
    traces: [],
  },
  {
    id: "agregation-liste",
    nom: "sum(), len(), min() et max()",
    exercices: ["min", "max", "sum-len-pour-aller-plus-loin"],
    traces: [],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["listes-paralleles"],
    traces: [],
  },
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: ["operateurs-arithmetiques", "round", "round-format-a-2-decimales", "notation-scientifique-en-python-e"],
    traces: [],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings"],
    traces: [],
  },
  {
    id: "documentation",
    nom: "Lire la documentation",
    exercices: ["lecture-de-documentation", "module-time-monotonicns", "mesure-du-temps-d-execution"],
    traces: [],
  },
];

export default notions;

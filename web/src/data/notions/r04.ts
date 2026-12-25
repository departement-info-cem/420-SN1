import type { NotionRegroupee } from "./types";

/** Rencontre 4 : 29 notions d'exercices, 11 questions et 13 notions de traces, en 12 notions. */
const notions: NotionRegroupee[] = [
  {
    id: "booleens",
    nom: "Comparaisons, and et or",
    exercices: [],
    questions: ["expressions-booleennes", "if-vrai-superieur-egal"],
    traces: ["and / or", "Comparaisons", "Parenthèses"],
  },
  {
    id: "if-elif-else",
    nom: "Conditions (if / elif / else)",
    exercices: ["structures-conditionnelles", "structures-conditionnelles-if-elif-else", "structures-conditionnelles-paliers"],
    questions: ["if-faux", "if-else", "elif-premiere-vraie", "if-ou-elif"],
    traces: ["if", "if / elif"],
  },
  {
    id: "conditions-imbriquees",
    nom: "Conditions imbriquées",
    exercices: ["conditions-imbriquees"],
    questions: ["conditions-imbriquees"],
    traces: ["Conditions imbriquées"],
  },
  {
    id: "boucle-while",
    nom: "Boucle while",
    exercices: ["boucle-while", "boucle-while-avec-condition-d-arret-non-triviale", "condition-d-arret"],
    questions: ["while-boucle", "while-jamais"],
    traces: ["while", "Condition d'arrêt", "Algorithme d'Euclide"],
  },
  {
    id: "accumulateur",
    nom: "Compteur et accumulateur",
    exercices: ["variable-accumulatrice-compteur-de-tours"],
    questions: ["affectation-composee"],
    traces: ["+="],
  },
  {
    id: "exceptions",
    nom: "Exceptions (raise, try / except)",
    exercices: ["validation-de-parametres-avec-conditions", "levee-d-exceptions-raise-valueerror-zerodivisionerror"],
    questions: [],
    traces: [],
  },
  {
    id: "fonctions",
    nom: "Fonctions et DRY",
    exercices: [
      "definition-de-fonction",
      "definition-de-fonctions",
      "parametre",
      "parametres",
      "parametre-avec-valeur-par-defaut",
      "return",
      "retour-de-plusieurs-valeurs-et-deballage-facultatif",
      "appel-de-fonction",
      "appel-d-une-fonction-depuis-une-autre",
      "refactorisation-principe-dry",
    ],
    questions: ["fonction-if-return"],
    traces: [],
  },
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: ["operateurs-arithmetiques", "operateur-modulo", "module-random"],
    questions: [],
    traces: ["%", "% et //"],
  },
  {
    id: "types",
    nom: "Types et conversions",
    exercices: ["input", "int"],
    questions: [],
    traces: [],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings", "format-a-1-decimale"],
    questions: [],
    traces: [],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["listes-paralleles", "acces-par-index"],
    questions: [],
    traces: [],
  },
  {
    id: "variables",
    nom: "Variables et affectation",
    exercices: [],
    questions: [],
    traces: ["Affectation multiple"],
  },
];

export default notions;

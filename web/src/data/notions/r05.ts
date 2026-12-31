import type { NotionCours } from "./types";

/** Rencontre 5 : 54 notions d'exercices et 12 notions de traces, en 16 notions. */
const notions: NotionCours[] = [
  {
    id: "boucle-for",
    nom: "Boucle for et range()",
    exercices: ["boucle-for", "boucle-for-avec-range", "boucle-for-while", "boucles-for-while", "range"],
    traces: ["range()"],
  },
  {
    id: "choix-boucle",
    nom: "Choix de la boucle",
    exercices: ["choix-d-une-boucle-while-for-sur-un-range-sur-une-liste-avec", "justification"],
    traces: [],
  },
  {
    id: "parcours-liste",
    nom: "Parcourir ou remplir une liste",
    exercices: ["parcours-d-une-liste", "boucle-for-sur-une-liste", "construction-d-une-liste-avec-append-dans-une-boucle"],
    traces: [],
  },
  {
    id: "listes-paralleles",
    nom: "Listes parallèles et zip()",
    exercices: ["parcours-de-listes-paralleles-par-index-puis-avec-zip", "boucle-for-sur-des-listes-paralleles", "deballage"],
    traces: [],
  },
  {
    id: "accumulateur",
    nom: "Compteur et accumulateur",
    exercices: [
      "accumulateur-de-comptage",
      "variable-accumulatrice",
      "variables-accumulatrices-compteur-somme",
      "calcul-de-min-max-sans-fonction-predefinie",
    ],
    traces: ["+="],
  },
  {
    id: "condition",
    nom: "Condition dans une boucle",
    exercices: ["for-if", "if-else", "structure-conditionnelle", "structures-conditionnelles"],
    traces: ["if"],
  },
  {
    id: "boucles-imbriquees",
    nom: "Boucles imbriquées",
    exercices: ["boucles-imbriquees-for"],
    traces: ["for imbriqués"],
  },
  {
    id: "while-break",
    nom: "while, break et continue",
    exercices: [],
    traces: ["while", "break", "continue"],
  },
  {
    id: "exceptions",
    nom: "Exceptions (raise, try / except)",
    exercices: [
      "try-except",
      "plusieurs-blocs-except",
      "recuperation-du-message-d-erreur-as-e",
      "reutilisation-d-une-fonction-qui-leve-des-exceptions",
    ],
    traces: [],
  },
  {
    id: "dictionnaire",
    nom: "Dictionnaire : lire et modifier",
    exercices: ["dictionnaires-dict", "acces-par-cle", "modification-d-une-valeur", "ajout-d-une-nouvelle-cle", "operateur-in", "fonction-len"],
    traces: [],
  },
  {
    id: "parcours-dictionnaire",
    nom: "Parcourir un dictionnaire",
    exercices: [],
    traces: [],
  },
  {
    id: "collections-imbriquees",
    nom: "Dictionnaires et listes imbriqués",
    exercices: ["liste-comme-valeur"],
    traces: [],
  },
  {
    id: "fonctions",
    nom: "Fonctions et DRY",
    exercices: [
      "definition-de-fonction",
      "parametre-avec-valeur-par-defaut",
      "return",
      "reutilisation-et-appel-d-une-fonction-dans-une-boucle",
      "refactorisation-dry",
      "identification-de-repetitions",
      "generalisation",
      "generalisation-d-un-motif",
    ],
    traces: ["Appel de fonction", "Ordre des arguments", "return", "Variable locale"],
  },
  {
    id: "calculs",
    nom: "Calculs, arrondis et random",
    exercices: [
      "operateurs-arithmetiques-et-logiques",
      "operateurs-arithmetiques-puissances-de-10",
      "operateur-de-puissance",
      "modulo",
      "precision-des-flottants",
      "round",
      "conversion-str-float",
      "module-random",
    ],
    traces: ["%"],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-string", "end-dans-print", "affichage-sans-saut-de-ligne-end"],
    traces: [],
  },
  {
    id: "debogueur",
    nom: "Débogueur",
    exercices: ["debogueur-compter-les-iterations-observer-une-variable", "debogueur-evaluate-expression-point-d-arret"],
    traces: [],
  },
];

export default notions;

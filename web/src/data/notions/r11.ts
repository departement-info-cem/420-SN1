import type { NotionCours } from "./types";

/** Rencontre 11 : 30 notions d'exercices et 0 notions de traces, en 12 notions. */
const notions: NotionCours[] = [
  {
    id: "pd-dataframe",
    nom: "Charger ou créer un DataFrame",
    exercices: ["pandas", "chargement-csv-readcsv", "creation-d-un-dataframe-depuis-un-dictionnaire"],
    traces: [],
  },
  {
    id: "pd-filtre",
    nom: "Filtrer les lignes",
    exercices: [
      "filtrage-booleen-avec-deux-conditions",
      "filtrage-par-texte-str-contains",
      "filtre-sur-une-plage-de-valeurs",
      "filtrage-avant-un-calcul",
      "filtre-pour-separer-deux-groupes",
    ],
    traces: [],
  },
  {
    id: "pd-tri",
    nom: "Trier et afficher les premières",
    exercices: ["tri-sortvalues-et-head", "parcours-pour-afficher", "combinaison-filtre-tri-head-parcours"],
    traces: [],
  },
  {
    id: "pd-colonnes",
    nom: "Choisir et créer des colonnes",
    exercices: ["filtre-puis-selection-de-colonnes", "creation-de-nouvelle-colonne", "creation-de-colonne-calculee"],
    traces: [],
  },
  {
    id: "pd-statistiques",
    nom: "Compter et calculer",
    exercices: ["comptage-avec-len", "statistiques-mean", "statistique-apres-un-filtre-mean", "valuecounts"],
    traces: [],
  },
  {
    id: "pd-uniques",
    nom: "Valeurs distinctes",
    exercices: [
      "valeurs-distinctes-avec-nunique",
      "boucle-sur-les-valeurs-uniques-unique-avec-un-filtre",
      "filtre-dans-une-boucle-et-comptage-avec-len",
    ],
    traces: [],
  },
  {
    id: "pd-nettoyage",
    nom: "Nettoyer les données",
    exercices: ["valeurs-manquantes-dropna-subset", "fillna-avec-la-mediane", "suppression-de-doublons-dropduplicates"],
    traces: [],
  },
  {
    id: "graphiques",
    nom: "Graphiques : courbes, barres, points",
    exercices: ["visualisation-deux-nuages-de-points-avec-legende-boxplot-par"],
    traces: [],
  },
  {
    id: "boucle-while",
    nom: "Boucle while",
    exercices: ["boucle-while-avec-une-condition-d-arret"],
    traces: [],
  },
  {
    id: "parcours-liste",
    nom: "Parcourir ou remplir une liste",
    exercices: ["parcours-d-une-liste-par-indice", "accumulation-dans-une-liste"],
    traces: [],
  },
  {
    id: "accumulateur",
    nom: "Compteur et accumulateur",
    exercices: ["calcul-de-somme"],
    traces: [],
  },
  {
    id: "affichage",
    nom: "Affichage (print, f-string)",
    exercices: ["f-strings"],
    traces: [],
  },
];

export default notions;

/**
 * Format des questionnaires d'auto-validation des connaissances.
 *
 * Un questionnaire contient des questions ; chaque question évalue UNE notion
 * précise et possède plusieurs variantes (code différent, même notion évaluée).
 * La première fois, la première variante de chaque question est posée ; ensuite, une variante est tirée au hasard.
 */

export interface Variante {
  /** Code Python affiché à l'étudiant·e (optionnel). */
  code?: string;
  /** Remplace l'énoncé de la question pour cette variante seulement (markdown). */
  enonce?: string;
  /** Réponse attendue (exactement ce qu'affiche la console). */
  reponse: string;
  /** Autres réponses acceptées comme bonnes (rarement nécessaire). */
  acceptees?: string[];
  /** Les majuscules et minuscules comptent (questions sur upper(), capitalize()…). */
  casse?: boolean;
  /** Explication (markdown) de la bonne réponse, montrée une fois le questionnaire corrigé. */
  explication: string;
  /**
   * Retirée dans l'éditeur : plus jamais tirée, mais elle garde sa place dans la liste. Les tentatives enregistrées
   * désignent une variante par son numéro : l'effacer décalerait les suivantes.
   */
  retiree?: boolean;
}

export interface QuestionValidation {
  /** Identifiant stable (sert à mémoriser les variantes déjà vues). Ne pas le changer. */
  id: string;
  /** Notion évaluée, en quelques mots (ex. « Indices négatifs d'une liste »). */
  notion: string;
  /**
   * Notion de la carte des notions où compte la question (`id` dans ../Notions/notionsCours.ts), choisie dans l'éditeur.
   * Obligatoire, sauf pour un défi.
   */
  notionCarte?: string;
  /** Lien vers la matière à revoir (ex. "?onglet=liste" ou "/aidememoire/operateurs"). */
  lien?: string;
  /** Énoncé par défaut (markdown). Par défaut : « Qu'affiche ce code dans la console ? » */
  enonce?: string;
  /** Pourquoi cette question est posée : ce qu'elle vérifie et le piège classique (markdown). */
  justification: string;
  /**
   * Question « Défi » qui combine plusieurs notions (indiquées dans `notion`, ex.
   * « Listes + int() + f-string »). Les défis sont placés à la fin du questionnaire
   * complet, comptent dans le score, mais pas dans la maîtrise d'une notion ni dans
   * l'entraînement ciblé.
   */
  defi?: boolean;
  /** Une variante par version du questionnaire (voir `Questionnaire.versions`). */
  parVersion?: boolean;
  /**
   * Nombre de variantes différentes de cette question posées dans une même tentative
   * (défaut : 1). Elles sont réparties dans le questionnaire plutôt que consécutives.
   * Prévoir idéalement au moins 2 × `nombre` variantes pour que les tentatives varient.
   */
  nombre?: number;
  /** Retirée dans l'éditeur : plus posée, mais une tentative en cours qui la contient reste valide. */
  retiree?: boolean;
  /** Au moins `nombre` variantes ; idéalement 3 ou plus. */
  variantes: Variante[];
}

/** Tableau de données affiché au-dessus de chaque question (ex. le contenu d'un DataFrame). */
export interface TableauDonnees {
  /** Expression Python qui produit le DataFrame (ex. "obtenir_dataframe()"), utilisée par la vérification. */
  expression: string;
  colonnes: string[];
  /** Une liste par ligne, avec les valeurs telles que Pandas les affiche ("20.0", "NaN"…). */
  lignes: string[][];
}

export interface Preambule {
  titre: string;
  code: string;
  /**
   * Facultatif : le contenu des données, affiché en tableau (toujours visible), le code étant
   * alors replié sous le tableau. Le script de vérification confirme qu'il correspond au code.
   */
  tableau?: TableauDonnees;
}

export interface Questionnaire {
  /** Identifiant unique et stable (sert de clé de sauvegarde dans le navigateur). */
  id: string;
  titre: string;
  /** Consignes affichées avant de commencer (markdown, liste à puces conseillée). */
  consignes?: string;
  /** Pourcentage à partir duquel on considère la matière maîtrisée (défaut : 90). */
  seuilReussite?: number;
  /**
   * Durée annoncée sur l'accueil (ex. « 20 minutes + »). Par défaut : estimée à partir du nombre de
   * questions (« environ N min »).
   */
  duree?: string;
  /**
   * Code commun à toutes les questions (ex. une fonction qui crée les données utilisées partout).
   * Affiché replié au-dessus du code de chaque question, et exécuté avant le code de chaque
   * variante par le script de vérification.
   */
  preambule?: Preambule;
  /**
   * Versions du questionnaire, à la place de `preambule` : chacune a ses données. La variante n° i de
   * chaque question (marquée `parVersion`) porte sur les données de la version n° i, et une tentative
   * utilise la même version de la première à la dernière question.
   */
  versions?: Preambule[];
  questions: QuestionValidation[];
}

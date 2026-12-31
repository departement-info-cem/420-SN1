/**
 * Format d'un exercice de trace d'exécution interactive.
 *
 * La solution (`portees`, `etapes`) est calculée à partir du code par l'éditeur (/mon-espace/traces, ou celui des évaluations).
 * Les champs propres aux traces du cours sont dans cours.ts.
 */

export interface Portee {
  /** « globale » ou le nom d'une fonction. */
  nom: string;
  /** Variables de cette portée (globales, locales et paramètres), dans l'ordre des colonnes. */
  variables: string[];
}

export interface EtapeTrace {
  /** Numéro de la ligne exécutée. */
  ligne: number;
  /** « globale » ou le nom de la fonction en cours d'exécution. */
  contexte: string;
  /**
   * Valeurs APRÈS l'exécution de la ligne, par portée, dans l'ordre de `Portee.variables`.
   * `null` (ou valeur absente) : la variable n'existe pas encore ou n'est pas accessible
   * (cellule barrée). Une portée omise : toutes ses variables sont barrées.
   * Les chaînes s'écrivent comme Python les représente : "'bonjour'".
   */
  valeurs: Record<string, (string | null)[]>;
  /** Exactement ce qui est affiché par cette ligne, sans guillemets (sinon rien). */
  affichage?: string;
  /** Explication pédagogique de l'étape (markdown), montrée pendant l'exécution pas à pas. Absente : explication automatique (explications.ts). */
  explication?: string;
}

export interface TraceExercice {
  /** Identifiant unique et stable (clé de sauvegarde dans le navigateur). Ne pas le changer. */
  id: string;
  titre: string;
  /** Code Python, écrit collé à la marge (le premier et le dernier saut de ligne sont ignorés). */
  code: string;
  /** Colonnes « Portées et variables » du tableau, dans l'ordre. */
  portees: Portee[];
  /** Solution : une étape par ligne du tableau de trace. */
  etapes: EtapeTrace[];
  /**
   * Après l'appel d'une fonction seule sur sa ligne (ex. `mystere(5)`), noter la ligne de l'appel
   * une deuxième fois au retour, comme le débogueur (défaut : non, comme l'exemple de la recette).
   * Sert seulement au calcul de la solution, qui est dans `etapes`.
   */
  retourApresAppelSeul?: boolean;
  /** Notions visées (affichées sous forme d'étiquettes). */
  notions?: string[];
  /**
   * Seuil (en %) du point « Contexte, variables et affichage » (défaut : 50).
   * Le pourcentage d'informations exactes est ramené linéairement entre ce seuil (0 point) et 100 % (1 point) :
   * avec 50, 75 % donnent 0,5 point et 50 % ou moins, 0 point.
   * Plus petit = plus indulgent (0 : proportion brute); plus grand = plus sévère.
   */
  seuil?: number;
  /**
   * Points retirés (sur 1) à la colonne « # ligne », par erreur (défauts : 0,2 / 0,2 / 0,3).
   * Les lignes `def` (et `class`, décorateurs) notées par l'étudiant·e sont acceptées sans pénalité.
   */
  penalites?: {
    /** Ligne exécutée absente de la trace. */
    oubliee?: number;
    /** Ligne de la trace qui ne correspond à aucune étape de l'exécution. */
    enTrop?: number;
    /** Ligne au mauvais endroit ou avec le mauvais numéro. */
    malPlacee?: number;
  };
}

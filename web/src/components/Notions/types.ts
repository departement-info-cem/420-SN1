/**
 * Notion d'une rencontre et noms utilisés par les exercices (écran 23, « Carte des notions »), gérés dans /mon-espace/notions
 * (../GestionNotions). Les questions (`notionCarte`) et les traces (`notionsCarte`) portent leur notion.
 *
 * Une notion revue dans une autre rencontre garde le même `id` (« Toute la session » les additionne).
 * Plusieurs notions d'un même exercice peuvent aller dans la même notion regroupée : l'exercice y compte pour UN seul
 * résultat (à revoir si l'une d'elles l'est), sinon un seul exercice raté donnerait « À retravailler ».
 */
export interface NotionCours {
  /** Identifiant stable. Ne pas le changer. */
  id: string;
  /** Nom affiché dans la carte (court). */
  nom: string;
  /** Identifiants de notions des exercices (nom sans accents, en minuscules, mots séparés par des tirets). */
  exercices: string[];
}

/** Avec les questions du questionnaire qui comptent dans la notion : lues dans Firestore (useNotions.ts). */
export interface NotionRegroupee extends NotionCours {
  /** Identifiants (`id`) des questions. */
  questions: string[];
}

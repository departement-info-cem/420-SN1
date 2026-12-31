/**
 * Correspondance entre les notions d'une rencontre et les noms utilisés par les trois sources (écran 23, « Carte des
 * notions »). Les traces et les exercices ne changent pas : seul ce regroupement est ajouté. Les questions, elles,
 * portent leur notion (`notionCarte`), choisie dans l'éditeur des auto-évaluations.
 *
 * Aucune donnée d'étudiant ici : le fichier est dans le dépôt, avec le contenu du cours.
 * Une notion revue dans une autre rencontre garde le même `id` (« Toute la session » les additionne).
 * Plusieurs notions d'un même exercice peuvent aller dans la même notion regroupée : l'exercice y compte pour UN seul
 * résultat (à revoir si l'une d'elles l'est), sinon un seul exercice raté donnerait « À retravailler ».
 * Vérification : npm run test:notions (nom oublié, inconnu ou placé dans deux notions).
 */
export interface NotionCours {
  /** Identifiant stable. Ne pas le changer. */
  id: string;
  /** Nom affiché dans la carte (court). */
  nom: string;
  /** Identifiants de notions des exercices (nom sans accents, en minuscules, mots séparés par des tirets). */
  exercices: string[];
  /** Noms de notions des traces : indice seulement, hors du statut. */
  traces: string[];
}

/** Avec les questions du questionnaire qui comptent dans la notion : lues dans Firestore (Notions/useNotions.ts). */
export interface NotionRegroupee extends NotionCours {
  /** Identifiants (`id`) des questions. */
  questions: string[];
}

/**
 * Outils de l'espace étudiant : une seule liste pour le menu de l'avatar (Compte/MenuCompte.tsx) et les onglets de l'espace
 * (OngletsEtudiant.tsx), afin que les noms et l'ordre restent les mêmes partout.
 */
export type CleOutil = "accueil" | "notions" | "aide" | "solutions" | "confidentialite";

export interface Outil {
  cle: CleOutil;
  nom: string;
  /** Nom dans les onglets, s'il est différent (on y est déjà dans « Mon espace »). */
  onglet?: string;
  vers: string;
  icone: string;
}

/** Toute la session : le nombre affiché à côté de « Mes notions » est celui de cette page. */
export const LIEN_NOTIONS = "/mon-espace/mes-notions?rencontre=session";

export const OUTILS: Outil[] = [
  { cle: "accueil", nom: "Mon espace", onglet: "Accueil", vers: "/mon-espace", icone: "M4 11l8-7 8 7v9h-5v-6H9v6H4z" },
  { cle: "notions", nom: "Mes notions", vers: LIEN_NOTIONS, icone: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M15.5 8.500l-2 5-5 2 2-5z" },
  { cle: "solutions", nom: "Solutions guidées", vers: "/mon-espace/solutions", icone: "M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.7.700-1 1.500-1 2H9c0-.5-.3-1.300-1-2z" },
  { cle: "aide", nom: "Mon aide-mémoire", vers: "/aidememoire/mon-aide-memoire", icone: "M9 3h6l-1 6 4 4H6l4-4zM12 13v8" },
];
/** Ouvre le formulaire du profil (lu par Compte/CarteProfil.tsx). */
export const LIEN_PROFIL = "/mon-espace?profil=modifier";
/**
 * Consentement IAG, journal et copie de ses données (../Confidentialite) : dernier onglet, et dans le menu de l'avatar avec le profil
 * plutôt que dans OUTILS, car on s'en sert rarement.
 */
export const CONFIDENTIALITE: Outil = {
  cle: "confidentialite",
  nom: "Confidentialité",
  vers: "/mon-espace/confidentialite",
  icone: "M12 3l8 3v6c0 4.500-3.200 7.500-8 9c-4.800-1.500-8-4.500-8-9V6zM9 12l2 2 4-4",
};
/** Ce que le site note sur la personne connectée (../Journal/MonJournal.tsx) : ouverte par « Confidentialité » et les avis « journal du cours ». */
export const LIEN_JOURNAL = "/mon-espace/journal";
export const NOM_IAG = "Consentement IAG";

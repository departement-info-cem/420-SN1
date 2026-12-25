/**
 * Outils de l'espace enseignant : une seule liste pour le menu latéral (CoquilleEnseignant.tsx) et le menu de l'avatar
 * (Compte/MenuCompte.tsx), afin que les noms restent les mêmes partout.
 */
export type CleOutilEnseignant = "accueil" | "notions" | "suivi" | "validation" | "regles" | "evaluations" | "avis" | "solutions" | "etudiants" | "cle" | "administration";

export interface OutilEnseignant {
  cle: CleOutilEnseignant;
  nom: string;
  vers: string;
  icone: string;
  /** Administrateurs seulement. */
  admin?: boolean;
}

const outil = (cle: CleOutilEnseignant, nom: string, vers: string, icone: string): OutilEnseignant => ({ cle, nom, vers, icone });

export const ACCUEIL = outil("accueil", "Aperçu", "/mon-espace", "M4 11l8-7 8 7v9h-5v-6H9v6H4z");
export const VALIDATION = outil("validation", "Rétroactions à valider", "/mon-espace/remarques-a-valider", "M4 5h16v11H9l-5 4zM8.500 10.500l2.500 2.500 4.500-4.500");
export const NOTIONS = outil("notions", "Carte des notions", "/mon-espace/carte-notions", "M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16");
export const SUIVI = outil("suivi", "Suivi des exercices", "/mon-espace/suivi-exercices", "M4 20h16M7 16v-5M12 16V5M17 16v-8");
export const EVALUATIONS = outil("evaluations", "Évaluations", "/mon-espace/evaluations", "M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3");
export const CLE = outil("cle", "Ma clé", "/mon-espace/cle", "M8 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8M11 12l8-8M16 7l3 3");

/** Menu latéral, par tâche. */
export const SECTIONS: { titre?: string; outils: OutilEnseignant[] }[] = [
  { outils: [ACCUEIL] },
  { titre: "Suivre", outils: [NOTIONS, SUIVI] },
  { titre: "Corriger", outils: [VALIDATION, outil("regles", "Règles de correction", "/mon-espace/regles-correction", "M5 6h14M5 12h14M5 18h9")] },
  { titre: "Évaluer", outils: [EVALUATIONS] },
  {
    titre: "Améliorer le cours",
    outils: [
      outil("avis", "Avis sur les pages", "/mon-espace/retroactions", "M12 4l2.400 5 5.600.7-4 3.900 1 5.400-5-2.700L7 19l1-5.400-4-3.900 5.600-.7z"),
      outil("solutions", "Solutions guidées", "/mon-espace/solutions", "M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.7.700-1 1.500-1 2H9c0-.5-.3-1.300-1-2z"),
    ],
  },
  {
    titre: "Gérer",
    outils: [
      outil("etudiants", "Gestion des étudiants", "/mon-espace/gestion-etudiants", "M9 5a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0-7M2.500 20c0-3.500 2.800-5.500 6.500-5.500s6.500 2 6.500 5.500M16 5.500a3.200 3.200 0 0 1 0 6M18 14.800c2.200.700 3.500 2.500 3.500 5.200"),
      CLE,
      { ...outil("administration", "Administration", "/mon-espace/administration", "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"), admin: true },
    ],
  },
];

/** Menu de l'avatar : les outils de tous les jours; les autres sont dans le menu latéral. */
export const MENU: OutilEnseignant[] = [{ ...ACCUEIL, nom: "Mon espace" }, VALIDATION, NOTIONS, SUIVI, EVALUATIONS];

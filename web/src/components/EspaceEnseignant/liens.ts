/**
 * Outils de l'espace enseignant : une seule liste pour le menu latéral (CoquilleEnseignant.tsx) et le menu de l'avatar
 * (Compte/MenuCompte.tsx), afin que les noms restent les mêmes partout.
 */
export type CleOutilEnseignant = "accueil" | "notions" | "suivi" | "journaux" | "validation" | "regles" | "evaluations" | "avis" | "autoevaluations" | "traces" | "gestion-notions" | "solutions" | "etudiants" | "cle" | "administration";

export interface OutilEnseignant {
  cle: CleOutilEnseignant;
  nom: string;
  vers: string;
  icone: string;
  /** Onglet de la page (?onglet=), quand plusieurs outils partagent la même. */
  onglet?: string;
}

const outil = (cle: CleOutilEnseignant, nom: string, vers: string, icone: string): OutilEnseignant => ({ cle, nom, vers, icone });

export const ACCUEIL = outil("accueil", "Aperçu", "/mon-espace", "M4 11l8-7 8 7v9h-5v-6H9v6H4z");
export const VALIDATION = outil("validation", "Rétroactions à valider", "/mon-espace/remarques-a-valider", "M4 5h16v11H9l-5 4zM8.500 10.500l2.500 2.500 4.500-4.500");
export const NOTIONS = outil("notions", "Carte des notions", "/mon-espace/carte-notions", "M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16");
export const SUIVI = outil("suivi", "Suivi des activités", "/mon-espace/suivi-exercices", "M4 20h16M7 16v-5M12 16V5M17 16v-8");
export const EVALUATIONS = outil("evaluations", "Évaluations", "/mon-espace/evaluations", "M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3");
export const CLE = outil("cle", "Ma clé", "/mon-espace/cle", "M8 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8M11 12l8-8M16 7l3 3");

const GENS = "M9 5a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0-7M2.500 20c0-3.500 2.800-5.500 6.500-5.500s6.500 2 6.500 5.500M16 5.500a3.200 3.200 0 0 1 0 6M18 14.800c2.200.700 3.500 2.500 3.500 5.200";

export interface SectionEnseignant {
  cle: string;
  titre: string;
  outils: OutilEnseignant[];
  /** Rarement utilisée : fermée après chaque connexion, tant que l'enseignant·e ne l'a pas ouverte. */
  fermee?: boolean;
  /** Administrateurs seulement. */
  admin?: boolean;
}

/** Outils d'une même page, un par onglet (?onglet=). Le premier est celui que la page affiche sans onglet demandé. */
const onglets = (cle: CleOutilEnseignant, vers: string, liste: [onglet: string, nom: string, icone: string][]): OutilEnseignant[] =>
  liste.map(([onglet, nom, icone]) => ({ ...outil(cle, nom, `${vers}?onglet=${onglet}`, icone), onglet }));

/** Menu latéral à deux niveaux, sous « Aperçu ». */
export const SECTIONS: SectionEnseignant[] = [
  {
    cle: "groupes",
    titre: "Mes groupes",
    outils: [
      SUIVI,
      NOTIONS,
      outil("etudiants", "Étudiant·es", "/mon-espace/gestion-etudiants", GENS),
      outil("journaux", "Journaux", "/mon-espace/journaux", "M2.500 12s3.500-6.500 9.500-6.500 9.500 6.500 9.500 6.500-3.500 6.500-9.500 6.500S2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6"),
    ],
  },
  { cle: "correction", titre: "Correction", outils: [VALIDATION, outil("regles", "Règles de correction", "/mon-espace/regles-correction", "M5 6h14M5 12h14M5 18h9")] },
  {
    cle: "evaluations",
    titre: "Évaluations",
    outils: onglets("evaluations", EVALUATIONS.vers, [
      ["seance", "Lancer une évaluation", "M4 5h16v11H4zM9 20h6M12 16v4"],
      ["editeur", "Éditeur", "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"],
      ["resultats", "Résultats", "M6 3h9l4 4v14H6zM9 13.500l2.200 2.200 4.300-4.700"],
    ]),
  },
  {
    cle: "contenu",
    titre: "Contenu du cours",
    fermee: true,
    outils: [
      outil("traces", "Traces", "/mon-espace/traces", "M4 5h16v14H4zM4 10h16M9 5v14M12.500 14.500h4"),
      outil("autoevaluations", "Auto-évaluations", "/mon-espace/auto-evaluations", "M4 5l1.500 1.500L8 4M4 12l1.500 1.500L8 11M4 19l1.500 1.500L8 18M11.500 6H20M11.500 13H20M11.500 20H20"),
      outil("gestion-notions", "Notions", "/mon-espace/notions", "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"),
      outil("avis", "Avis sur les pages", "/mon-espace/retroactions", "M12 4l2.400 5 5.600.7-4 3.900 1 5.400-5-2.700L7 19l1-5.400-4-3.900 5.600-.7z"),
      outil("solutions", "Solutions guidées", "/mon-espace/solutions", "M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.7.700-1 1.500-1 2H9c0-.5-.3-1.300-1-2z"),
    ],
  },
  {
    cle: "administration",
    titre: "Administration",
    admin: true,
    fermee: true,
    outils: onglets("administration", "/mon-espace/administration", [
      ["enseignants", "Enseignants", "M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"],
      ["groupes", "Groupes", "M4 10h16v10H4zM6 7h12M8 4h8"],
      ["serveurs", "Serveurs de correction", "M4 5h16v6H4zM4 13h16v6H4zM8 8v.3M8 16v.3M12 8h4M12 16h4"],
      ["erreurs", "Erreurs récentes", "M12 4l9 16H3zM12 10v4M12 17v.3"],
    ]),
  },
];

/** Outil de la page affichée. Onglet absent ou inconnu : le premier, comme dans la page. Aucun pour « Ma clé », hors du menu. */
export function outilActif(cle: CleOutilEnseignant, search: string): OutilEnseignant | undefined {
  const onglet = new URLSearchParams(search).get("onglet");
  const outils = [ACCUEIL, ...SECTIONS.flatMap((s) => s.outils)].filter((o) => o.cle === cle);
  return outils.find((o) => o.onglet === onglet) ?? outils[0];
}

/**
 * La section de la page affichée est ouverte, sauf si on vient de la fermer sur cette page (fermeeSur : son adresse);
 * les autres suivent le dernier choix.
 */
export const sectionOuverte = (s: SectionEnseignant, choix: Record<string, boolean>, courant?: OutilEnseignant, fermeeSur?: string): boolean =>
  courant && s.outils.includes(courant) ? fermeeSur !== courant.vers : (choix[s.cle] ?? !s.fermee);

/** Sections ouvertes ou fermées par l'enseignant·e, gardées dans ce navigateur. */
export const MEMOIRE_MENU = "sn1-menu-enseignant";

/** Nouvelle connexion : les sections rarement utilisées redeviennent fermées; les autres gardent le dernier choix. */
export const choixApresConnexion = (choix: Record<string, boolean>): Record<string, boolean> =>
  Object.fromEntries(Object.entries(choix).filter(([cle]) => !SECTIONS.some((s) => s.cle === cle && s.fermee)));

export function refermerSectionsRares(): void {
  try {
    const brut = window.localStorage.getItem(MEMOIRE_MENU);
    if (brut) window.localStorage.setItem(MEMOIRE_MENU, JSON.stringify(choixApresConnexion(JSON.parse(brut) ?? {})));
  } catch {
    // Stockage refusé ou illisible : le menu s'ouvre avec ses réglages de départ.
  }
}

/** Menu de l'avatar : les outils de tous les jours; les autres sont dans le menu latéral. */
export const MENU: OutilEnseignant[] = [{ ...ACCUEIL, nom: "Mon espace" }, VALIDATION, SUIVI, NOTIONS, EVALUATIONS];

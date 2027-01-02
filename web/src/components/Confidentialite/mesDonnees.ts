/**
 * Fichier « Télécharger mes données » (loi 25, accès à ses renseignements) : met en forme les documents lus par
 * services.lireMesDonnees. Sans React ni Firebase : testé par mesDonnees.test.mjs.
 */
type Doc = Record<string, unknown>;

/** Documents bruts de Firestore; null : le document n'existe pas. */
export interface DocumentsBruts {
  groupe: string | null;
  profil: Doc | null;
  questionnaires: Record<string, Doc>;
  traces: Record<string, Doc>;
  tentatives: Record<string, Doc>;
  exercices: Record<string, Doc>;
  aideMemoire: Doc | null;
  notesAideMemoire: Doc | null;
  consentement: Doc | null;
  historiqueConsentement: Doc[];
  journal: Doc[];
  avis: Doc[];
  evaluation: Doc | null;
}

/** Gardé par le site, mais absent du fichier : même liste que dans la page (PageConfidentialite.tsx). */
export const NON_INCLUS = [
  "Ton nom, ton matricule et ton nom GitHub, qui sont chiffrés",
  "Tes copies d'évaluation, chiffrées elles aussi",
  "Les remarques pas encore publiées et les notes internes sur tes avis",
];

/** Dates de Firestore (Timestamp), et nombres en ms des champs « …Le », en texte ISO. */
function lisible(valeur: unknown, cle = ""): unknown {
  if (Array.isArray(valeur)) return valeur.map((v) => lisible(v));
  if (valeur && typeof valeur === "object") {
    const date = valeur as { toMillis?: () => number };
    if (typeof date.toMillis === "function") return new Date(date.toMillis()).toISOString();
    return Object.fromEntries(Object.entries(valeur).map(([c, v]) => [c, lisible(v, c)]));
  }
  if (typeof valeur === "number" && cle.endsWith("Le") && valeur > 1e12 && valeur < 1e14) return new Date(valeur).toISOString();
  return valeur;
}

function sans(d: Doc | null, ...champs: string[]): unknown {
  return d && lisible(Object.fromEntries(Object.entries(d).filter(([c]) => !champs.includes(c))));
}

/** Le travail est enregistré en JSON dans un champ texte : ouvert ici, ou laissé tel quel s'il est illisible. */
function travail(docs: Record<string, Doc>): Doc {
  return Object.fromEntries(
    Object.entries(docs).map(([id, d]) => {
      let donnees = d.donnees;
      try {
        if (typeof donnees === "string") donnees = JSON.parse(donnees);
      } catch {
        /* texte d'origine */
      }
      return [id, sans({ ...d, donnees }, "identifiant")];
    }),
  );
}

function parDate(docs: Doc[], champ: string): Doc[] {
  const ms = (d: Doc) => (d[champ] as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
  return [...docs].sort((a, b) => ms(a) - ms(b));
}

export function composerMesDonnees(b: DocumentsBruts, identifiant: string, maintenant: Date): Doc {
  return {
    site: "420-SN1",
    telechargeLe: maintenant.toISOString(),
    // Le code qui remplace le nom dans la base de données.
    codeDansLaBase: identifiant,
    groupe: b.groupe,
    profil: sans(b.profil, "identifiant"),
    questionnaires: travail(b.questionnaires),
    traces: travail(b.traces),
    tentatives: travail(b.tentatives),
    // La solution possible appartient au cours, et l'ouvrir est noté dans le journal : elle n'est pas dans le fichier.
    exercices: Object.fromEntries(Object.entries(b.exercices).map(([id, d]) => [id, sans(d, "solutionPossible")])),
    aideMemoire: sans(b.aideMemoire, "identifiant"),
    notesAideMemoire: sans(b.notesAideMemoire, "identifiant"),
    consentementIag: { actuel: sans(b.consentement, "identifiant"), historique: parDate(b.historiqueConsentement, "le").map((d) => sans(d, "identifiant")) },
    journal: parDate(b.journal, "date").map((d) => sans(d, "identifiant", "uid")),
    avis: parDate(b.avis, "submittedAt").map((d) => sans(d, "identifiant", "uid", "note")),
    // Sans le code de la séance ni l'adresse de l'enseignant·e.
    derniereEvaluationRejointe: sans(b.evaluation, "identifiant", "par", "code", "machine", "session"),
    nonInclus: NON_INCLUS,
  };
}

/**
 * « Mes notions » (écran 27), sans React ni Firebase : testé par mesNotions.test.mjs (npm run test:notions).
 * Mêmes calculs que la carte des enseignant·es (carte.ts); seuls les mots et l'ordre changent.
 */
import { nouvelleVersionEnCorrection } from "../Exercices/calculs";
import type { EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue } from "../Exercices/types";
import type { NotionRegroupee } from "./types";
import { calculerCellule, colonnesDe, type Cellule, type EtatCarte, type Maitrises } from "./carte";

/** Des mots qui invitent à pratiquer : une notion « réussie » peut ne l'être qu'une seule fois. */
export const LIBELLES_ETUDIANT: Record<EtatCarte, string> = {
  maitrisee: "Réussie jusqu'ici",
  fragile: "À consolider",
  "a-retravailler": "À retravailler",
  "pas-vue": "Pas encore vue",
};

export interface Resultat {
  cle: string;
  reussi: boolean;
  source: "ia" | "enseignant" | "questionnaire";
  exo?: ExerciceCatalogue;
  question?: { rencontre: number; id: string };
  /** Exercice à revoir : ce qui est à revoir précisément. Absent si c'est seulement le nom de la notion. */
  precisions?: string[];
  /** Une remise plus récente attend sa correction : le résultat peut changer. */
  nouvelleVersion?: boolean;
}

export interface MaNotion {
  id: string;
  nom: string;
  cellule: Cellule;
  /** Ce qui compte dans le statut, les résultats à revoir d'abord. */
  resultats: Resultat[];
}

export interface MesNotions {
  /** De la plus difficile à la moins difficile. */
  aRevoir: MaNotion[];
  reussies: MaNotion[];
  pasVues: MaNotion[];
  /** Travaillées seulement dans les exercices : aucun résultat possible sans consentement à la vérification par l'IA. */
  sansResultatPossible: { id: string; nom: string }[];
}

function resultatsDe(cellule: Cellule, nom: string): Resultat[] {
  const exercices = cellule.exercices.flatMap((r): Resultat[] => {
    if (r.verdict !== "acquise" && r.verdict !== "a-revoir") return [];
    const precisions = r.details.filter((n) => n.etat === "a-revoir").map((n) => n.label);
    const utiles = precisions.length > 1 || precisions[0] !== nom;
    return [
      {
        cle: r.exo.id,
        reussi: r.verdict === "acquise",
        source: r.details.some((n) => n.revisee && n.etat === r.verdict) ? "enseignant" : "ia",
        exo: r.exo,
        ...(precisions.length > 0 && utiles ? { precisions } : {}),
        ...(nouvelleVersionEnCorrection(r.doc) ? { nouvelleVersion: true } : {}),
      },
    ];
  });
  const questions = cellule.questions.flatMap((q): Resultat[] =>
    q.reussie === undefined ? [] : [{ cle: `${q.rencontre}/${q.id}`, reussi: q.reussie, source: "questionnaire", question: { rencontre: q.rencontre, id: q.id } }],
  );
  return [...exercices, ...questions].sort((a, b) => Number(a.reussi) - Number(b.reussi));
}

export function mesNotions(
  moi: EtudiantSuivi,
  notions: Readonly<Record<number, NotionRegroupee[]>>,
  rencontres: readonly number[],
  catalogue: readonly ExerciceCatalogue[],
  maitrises: Maitrises,
  iag: boolean,
): MesNotions {
  const sources = { exercices: iag, questionnaires: true };
  const colonnes = colonnesDe(notions, rencontres, catalogue, sources);
  const presentes = new Set(colonnes.map((c) => c.id));
  const toutes = iag ? [] : colonnesDe(notions, rencontres, catalogue, { exercices: true, questionnaires: true });
  const liste = colonnes.map((c): MaNotion => {
    const cellule = calculerCellule(moi, c, maitrises, sources);
    return { id: c.id, nom: c.nom, cellule, resultats: resultatsDe(cellule, c.nom) };
  });
  const de = (...etats: EtatCarte[]) => liste.filter((n) => etats.includes(n.cellule.etat));
  return {
    aRevoir: de("a-retravailler", "fragile").sort(
      (a, b) =>
        Number(b.cellule.etat === "a-retravailler") - Number(a.cellule.etat === "a-retravailler") ||
        b.cellule.aRevoir - a.cellule.aRevoir ||
        a.cellule.reussis - b.cellule.reussis,
    ),
    reussies: de("maitrisee").sort((a, b) => b.cellule.reussis - a.cellule.reussis),
    pasVues: de("pas-vue"),
    sansResultatPossible: toutes.filter((c) => !presentes.has(c.id)).map(({ id, nom }) => ({ id, nom })),
  };
}

/** Page du cours où reprendre un exercice ou un questionnaire (ancres : ../Exercices/AncreActivite.tsx). */
export const lienExercice = (exo: Pick<ExerciceCatalogue, "id" | "rencontre">): string => `/cours/rencontre${exo.rencontre}#exercice-${exo.id}`;
export const lienQuestionnaire = (rencontre: number): string => `/cours/rencontre${rencontre}#questionnaire-r${String(rencontre).padStart(2, "0")}`;
/** Lien d'une question vers la matière : « ?onglet=… » vaut pour la page de sa rencontre. */
export const lienMatiere = (rencontre: number, lien: string): string => (lien.startsWith("?") ? `/cours/rencontre${rencontre}${lien}` : lien);

/** Au plus trois actions : l'exercice et le questionnaire à reprendre, puis la section du cours. */
export function actionsDe(n: MaNotion, questions: ReadonlyMap<string, { lien?: string }>): { texte: string; vers: string }[] {
  const rates = n.resultats.filter((r) => !r.reussi);
  const exo = rates.find((r) => r.exo)?.exo;
  const question = rates.find((r) => r.question)?.question;
  const matiere = [...(question ? [question] : []), ...n.cellule.questions]
    .map((q) => ({ q, lien: questions.get(`${q.rencontre}/${q.id}`)?.lien }))
    .find((x) => x.lien);
  return [
    ...(exo ? [{ texte: "Reprendre l'exercice", vers: lienExercice(exo) }] : []),
    ...(question ? [{ texte: "Refaire le questionnaire", vers: lienQuestionnaire(question.rencontre) }] : []),
    ...(matiere?.lien ? [{ texte: "Relire la section du cours", vers: lienMatiere(matiere.q.rencontre, matiere.lien) }] : []),
  ];
}

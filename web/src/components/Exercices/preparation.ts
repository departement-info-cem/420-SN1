import { lignesUtiles, lireSauvegarde as lireTrace } from "../TraceInteractive/correction";
import { lireSauvegarde as lireQuestionnaire } from "../ValidationConnaissances/correction";
import type { Questionnaire } from "../ValidationConnaissances/types";

/** Résultat atteint à partir de ce pourcentage : questionnaires sans seuil, et toutes les traces. */
export const SEUIL_PREPARATION = 90;
/** Une trace est notée sur 2 (TraceInteractive/correction.ts). */
const POINTS_TRACE = 2;

export interface Essai {
  date: number;
  /** « 17 / 18 » (questionnaire) ou « 95 % » (trace). */
  resultat: string;
  /** Reprise des questions ratées ou entraînement ciblé : ne change pas le résultat affiché. */
  partiel?: boolean;
}

/** Travail fait à la maison (questionnaire ou trace) par une personne. */
export interface ResultatPreparation {
  /** « fait » : au moins une tentative complète soumise. */
  etat: "fait" | "commence" | "pas-fait";
  /** Dernière tentative complète (%), arrondi. */
  pourcent?: number;
  /** Le résultat atteint le seuil. */
  atteint?: boolean;
  seuil: number;
  /** Du plus récent au plus ancien. */
  essais: Essai[];
  /** Tentative pas encore soumise. `debut` : absent si la date est inconnue. */
  enCours?: { debut?: number; avancement: string };
  /** Questionnaire : notions des questions dont la dernière réponse était mauvaise. */
  aRevoir: string[];
  bonnes?: number;
  total?: number;
  /** Il y a des réponses à montrer : seule la dernière tentative les garde. */
  consultable: boolean;
  /** Trace : indices consultés à la dernière tentative soumise. */
  indices?: number;
}

/** null : pas encore lu; « echec » : la lecture a échoué. */
export type Lecture = ResultatPreparation | "echec" | null;

export const estLue = (l: Lecture): l is ResultatPreparation => l !== null && l !== "echec";

/** Un résultat sous le seuil n'est jamais arrondi au seuil. */
function noter(brut: number, seuil: number): Pick<ResultatPreparation, "pourcent" | "atteint" | "seuil"> {
  const atteint = brut >= seuil;
  return { pourcent: atteint ? Math.round(brut) : Math.min(Math.round(brut), Math.ceil(seuil) - 1), atteint, seuil };
}

const accorder = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

export function resultatQuestionnaire(q: Questionnaire, donnees: string | null): ResultatPreparation {
  const s = lireQuestionnaire(q, donnees);
  const seuil = q.seuilReussite ?? SEUIL_PREPARATION;
  const derniere = s.historique.filter((h) => !h.partielle && h.total > 0).at(-1);
  const t = s.tentative && !s.tentative.fin ? s.tentative : null;
  const repondues = s.tentative?.reponses.filter((r) => r?.trim()).length ?? 0;
  return {
    etat: derniere ? "fait" : t || s.historique.length ? "commence" : "pas-fait",
    ...(derniere ? { ...noter((100 * derniere.bonnes) / derniere.total, seuil), bonnes: derniere.bonnes, total: derniere.total } : { seuil }),
    essais: s.historique.map((h) => ({ date: h.date, resultat: `${h.bonnes} / ${h.total}`, ...(h.partielle ? { partiel: true } : {}) })).reverse(),
    ...(t ? { enCours: { debut: t.debut, avancement: `${accorder(repondues, "réponse", "réponses")} sur ${t.items.length}` } } : {}),
    aRevoir: q.questions.filter((x) => s.maitrise[x.id] === false).map((x) => x.notion),
    consultable: !!s.tentative?.fin || repondues > 0,
  };
}

export function resultatTrace(donnees: string | null): ResultatPreparation {
  const s = lireTrace(donnees);
  const enPourcent = (total: number) => (100 * total) / POINTS_TRACE;
  const derniere = s.historique.at(-1);
  const remplies = lignesUtiles(s.lignes).length;
  const lignes = s.corrigee ? 0 : remplies;
  return {
    etat: derniere ? "fait" : lignes ? "commence" : "pas-fait",
    ...(derniere ? { ...noter(enPourcent(derniere.total), SEUIL_PREPARATION), indices: derniere.indices } : { seuil: SEUIL_PREPARATION }),
    essais: s.historique.map((h) => ({ date: h.date, resultat: `${noter(enPourcent(h.total), SEUIL_PREPARATION).pourcent} %` })).reverse(),
    ...(lignes ? { enCours: { debut: s.debut, avancement: accorder(lignes, "ligne remplie", "lignes remplies") } } : {}),
    aRevoir: [],
    consultable: remplies > 0,
  };
}

/** Part (%) des personnes qui ont fait ce travail; null : lecture en cours ou aucun résultat lu. */
export function faitsPourcent(lectures: readonly Lecture[]): number | null {
  if (lectures.includes(null)) return null;
  const lues = lectures.filter(estLue);
  return lues.length ? Math.round((100 * lues.filter((l) => l.etat === "fait").length) / lues.length) : null;
}

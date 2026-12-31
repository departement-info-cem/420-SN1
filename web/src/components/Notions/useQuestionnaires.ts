import { useMemo } from "react";
import type { EtudiantSuivi } from "../Exercices/groupe";
import { cleQuestionnaire, type Maitrises } from "./carte";
import { aUnQuestionnaire, idQuestionnaire } from "./sources";
import { useProgressions } from "./useProgressions";

/** Au-delà, une écoute de tous les questionnaires de la personne, au lieu d'une par rencontre : une centaine d'écoutes au plus. */
const RENCONTRES_SEPAREES = 2;

export function lireMaitrise(donnees: string | null): Record<string, boolean> {
  try {
    const m = donnees ? (JSON.parse(donnees) as { maitrise?: unknown }).maitrise : null;
    return m && typeof m === "object" ? (m as Record<string, boolean>) : {};
  } catch {
    return {}; // sauvegarde illisible : comme jamais répondu (le site de l'étudiant fait de même)
  }
}

/** Résultat (%) de la dernière tentative complète; undefined : aucune. */
export function derniereComplete(donnees: string | null): number | undefined {
  try {
    const h = donnees ? (JSON.parse(donnees) as { historique?: { bonnes: number; total: number; partielle?: boolean }[] }).historique : null;
    const t = Array.isArray(h) ? h.filter((x) => !x.partielle && x.total > 0).at(-1) : undefined;
    return t && (100 * t.bonnes) / t.total;
  } catch {
    return undefined;
  }
}

interface Lu {
  maitrise: Record<string, boolean>;
  complete?: number;
}
const luDe = (donnees: string | null): Lu => ({ maitrise: lireMaitrise(donnees), complete: derniereComplete(donnees) });

/**
 * Résultats des questionnaires de ces étudiant·es, pour ces rencontres, en temps réel. En revenant sur la page, l'écoute
 * reprend dans le cache : au-delà de RENCONTRES_SEPAREES, seuls les questionnaires changés sont facturés. Un échec
 * n'empêche pas d'afficher les autres. `reessayer` : seulement après un échec.
 */
export function useQuestionnaires(
  etudiants: readonly EtudiantSuivi[],
  rencontres: readonly number[],
  actif: boolean,
): { /** Personnes pas encore lues; null : rien n'est encore arrivé. */ attendus: ReadonlySet<string> | null; maitrises: Maitrises; tentatives: ReadonlyMap<string, number>; chargement: boolean; echecs: number; reessayer: () => void } {
  // L'écoute ne recommence que si les personnes ou les rencontres changent, pas à chaque exercice corrigé.
  const signature = useMemo(() => {
    const uids = actif ? etudiants.flatMap((e) => (e.uid ? [e.uid] : [])).sort() : [];
    const avec = rencontres.filter(aUnQuestionnaire);
    if (!avec.length) return "";
    const separees = avec.length <= RENCONTRES_SEPAREES;
    return uids.flatMap((u) => (separees ? avec.map((r) => `${u}/questionnaires/${idQuestionnaire(r)}`) : [`${u}/questionnaires`])).join(",");
  }, [etudiants, rencontres, actif]);
  const { lus, attendus, chargement, echecs, reessayer } = useProgressions(signature, luDe);

  const { maitrises, tentatives } = useMemo(() => {
    const m = new Map<string, Record<string, boolean>>();
    const t = new Map<string, number>();
    const parId = new Map(rencontres.filter(aUnQuestionnaire).map((r) => [idQuestionnaire(r), r]));
    for (const [cle, lu] of lus) {
      const [uid, , id] = cle.split("/");
      const r = parId.get(id);
      if (r === undefined) continue;
      m.set(cleQuestionnaire(uid, r), lu.maitrise);
      if (lu.complete !== undefined) t.set(cleQuestionnaire(uid, r), lu.complete);
    }
    return { maitrises: m, tentatives: t };
  }, [lus, rencontres]);

  return { attendus, maitrises, tentatives, chargement, echecs, reessayer };
}

import { useCallback, useEffect, useState } from "react";
import { NOTIONS } from "../../data/notions";
import type { NotionRegroupee } from "../../data/notions/types";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { avecQuestions } from "./carte";
import { aUnQuestionnaire, questionnaireDe } from "./sources";

type Notions = Readonly<Record<number, NotionRegroupee[]>>;
const notionsAvec = (questions: ReadonlyMap<number, Parameters<typeof avecQuestions>[1]>): Notions =>
  Object.fromEntries(Object.entries(NOTIONS).map(([r, notions]) => [r, avecQuestions(notions, questions.get(Number(r)) ?? [])]));
const SANS_QUESTIONS = notionsAvec(new Map());

/**
 * Notions du cours (src/data/notions) avec les questions de chaque questionnaire, rattachées dans l'éditeur (« Compte dans
 * la notion »). Une lecture par questionnaire, gardée 10 minutes. `echecs` : questionnaires illisibles, dont les résultats
 * manquent dans les notions : à dire à l'écran.
 */
export function useNotions(rencontres: readonly number[], actif = true): { notions: Notions; chargement: boolean; echecs: number; reessayer: () => void } {
  const [lu, setLu] = useState<{ cle: string; notions: Notions; echecs: number } | null>(null);
  const [jeton, setJeton] = useState(0);
  // Texte : la lecture ne recommence que si les rencontres changent vraiment.
  const cle = actif ? rencontres.filter(aUnQuestionnaire).join(",") : "";
  useEffect(() => {
    if (!cle) return undefined;
    let annule = false;
    let echecs = 0;
    void Promise.all(
      cle.split(",").map(Number).map(async (r) => {
        try {
          return [r, (await questionnaireDe(r))?.questions ?? []] as const;
        } catch (e) {
          if (echecs++ === 0) signalerErreur("notions.questions", e, { annonce: false });
          return [r, []] as const;
        }
      }),
    ).then((lus) => {
      if (!annule) setLu({ cle, notions: notionsAvec(new Map<number, Parameters<typeof avecQuestions>[1]>(lus)), echecs });
    });
    return () => {
      annule = true;
    };
  }, [cle, jeton]);
  const actuel = lu?.cle === cle ? lu : null;
  const reessayer = useCallback(() => {
    setLu(null);
    setJeton((j) => j + 1);
  }, []);
  return { notions: actuel?.notions ?? SANS_QUESTIONS, chargement: cle !== "" && !actuel, echecs: actuel?.echecs ?? 0, reessayer };
}

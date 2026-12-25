import { useEffect, useState } from "react";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { questionsDe, type InfoQuestion } from "./sources";

export type Questions = ReadonlyMap<string, InfoQuestion>;

/** Noms et sections du cours des questions de ces rencontres (contenu du site : aucune lecture dans Firebase). */
export function useQuestions(rencontres: readonly number[]): Questions {
  const [questions, setQuestions] = useState<Questions>(new Map());
  useEffect(() => {
    let annule = false;
    questionsDe(rencontres).then(
      (q) => !annule && setQuestions(q),
      (e) => signalerErreur("notions.questions", e, { annonce: false }),
    );
    return () => {
      annule = true;
    };
  }, [rencontres]);
  return questions;
}

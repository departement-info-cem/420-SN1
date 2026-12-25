import { useEffect, useState } from "react";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { nomsQuestions } from "./sources";

/** Noms des questions de ces rencontres (clé « rencontre/id »); vide pendant le chargement. */
export function useNomsQuestions(rencontres: readonly number[]): Map<string, string> {
  const [noms, setNoms] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    let annule = false;
    nomsQuestions(rencontres).then(
      (n) => !annule && setNoms(n),
      (e) => signalerErreur("notions.questions", e, { annonce: false }),
    );
    return () => {
      annule = true;
    };
  }, [rencontres]);
  return noms;
}

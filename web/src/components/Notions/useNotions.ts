import { useCallback, useEffect, useState } from "react";
import type { NotionRegroupee } from "./types";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { avecQuestions } from "./carte";
import { notionsEnregistrees } from "./notionsCours";
import { questionnaireDe } from "./sources";

type Notions = Readonly<Record<number, NotionRegroupee[]>>;
const AUCUNE: Notions = {};

/**
 * Notions du cours (notionsCours.ts) avec les questions de chaque questionnaire, rattachées dans la page « Notions » ou
 * dans l'éditeur (« Compte dans la notion »). Une lecture pour les notions et une par questionnaire, gardées 10 minutes.
 * `questionnaires` : faux pour ne pas lire les questions. `echecs` : lectures impossibles, dont les résultats manquent
 * dans les notions : à dire à l'écran.
 */
export function useNotions(rencontres: readonly number[], actif = true, questionnaires = true): { notions: Notions; chargement: boolean; echecs: number; reessayer: () => void } {
  const [lu, setLu] = useState<{ cle: string; notions: Notions; echecs: number } | null>(null);
  const [jeton, setJeton] = useState(0);
  // Texte : la lecture ne recommence que si les rencontres changent vraiment.
  const cle = actif ? `${questionnaires ? rencontres.join(",") : ""};` : "";
  useEffect(() => {
    if (!cle) return undefined;
    let annule = false;
    let echecs = 0;
    const lire = <T,>(lecture: Promise<T>, sinon: T): Promise<T> =>
      lecture.catch((e) => {
        if (echecs++ === 0) signalerErreur("notions.questions", e, { annonce: false });
        return sinon;
      });
    const avec = cle.split(";")[0].split(",").filter(Boolean).map(Number);
    void Promise.all([
      lire(notionsEnregistrees().then((v) => v.contenu.rencontres), {}),
      Promise.all(avec.map(async (r) => [r, (await lire(questionnaireDe(r), null))?.questions ?? []] as const)),
    ]).then(([notions, questions]) => {
      if (annule) return;
      const parRencontre = new Map(questions);
      setLu({ cle, notions: Object.fromEntries(Object.entries(notions).map(([r, n]) => [r, avecQuestions(n, parRencontre.get(Number(r)) ?? [])])), echecs });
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
  return { notions: actuel?.notions ?? AUCUNE, chargement: cle !== "" && !actuel, echecs: actuel?.echecs ?? 0, reessayer };
}

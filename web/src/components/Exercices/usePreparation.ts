import { useCallback, useEffect, useMemo, useState } from "react";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { aDesTraces, aUnQuestionnaire, idQuestionnaire, questionnaireDe, tracesDe } from "../Notions/sources";
import { useProgressions } from "../Notions/useProgressions";
import type { TraceCours } from "../TraceInteractive/cours";
import type { Questionnaire } from "../ValidationConnaissances/types";
import type { EtudiantSuivi } from "./groupe";
import { resultatQuestionnaire, resultatTrace, type Lecture } from "./preparation";

/** Questionnaire ou trace à faire à la maison : une colonne du suivi. */
export interface Travail {
  /** « questionnaires/r02 » ou « traces/{id} » : fin du chemin sous progression/{uid}. */
  cle: string;
  titre: string;
  questionnaire?: Questionnaire;
  trace?: TraceCours;
}

interface Contenu {
  rencontre: number;
  travaux: Travail[];
  echec: boolean;
}

const AUCUN: Travail[] = [];
const brut = (donnees: string | null): string | null => donnees;
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/** Questionnaire et traces d'une rencontre, avec les résultats de ces étudiant·es, en temps réel. */
export function usePreparation(
  etudiants: readonly EtudiantSuivi[],
  rencontre: number,
): { travaux: Travail[]; lecture: (e: EtudiantSuivi, t: Travail) => Lecture; /** Sauvegarde (JSON) de ce travail. */ donnees: (e: EtudiantSuivi, t: Travail) => string | null; /** « 1 auto-évaluation », « 2 traces ». */ resume: string[]; echec: boolean; reessayer: () => void } {
  const [jeton, setJeton] = useState(0);
  const [contenu, setContenu] = useState<Contenu | null>(null);
  useEffect(() => {
    let annule = false;
    // Une des deux lectures peut échouer sans cacher l'autre.
    void Promise.allSettled([questionnaireDe(rencontre), tracesDe(rencontre)]).then(([q, t]) => {
      for (const r of [q, t]) if (r.status === "rejected") signalerErreur("suivi.preparation", r.reason, { annonce: false });
      if (annule) return;
      const questionnaire = q.status === "fulfilled" ? q.value : null;
      setContenu({
        rencontre,
        travaux: [
          ...(questionnaire ? [{ cle: `questionnaires/${idQuestionnaire(rencontre)}`, titre: "Auto-évaluation", questionnaire }] : []),
          ...(t.status === "fulfilled" ? t.value.map((x) => ({ cle: `traces/${x.id}`, titre: x.titre.replace(/^Exercice\s*-\s*/, ""), trace: x })) : []),
        ],
        echec: q.status === "rejected" || t.status === "rejected",
      });
    });
    return () => {
      annule = true;
    };
  }, [rencontre, jeton]);

  // L'écoute ne recommence que si les personnes ou la rencontre changent, pas à chaque exercice corrigé.
  const signature = useMemo(() => {
    const chemins = [...(aUnQuestionnaire(rencontre) ? [`questionnaires/${idQuestionnaire(rencontre)}`] : []), ...(aDesTraces(rencontre) ? ["traces"] : [])];
    return etudiants
      .flatMap((e) => (e.uid ? [e.uid] : []))
      .sort()
      .flatMap((u) => chemins.map((c) => `${u}/${c}`))
      .join(",");
  }, [etudiants, rencontre]);
  const { lus, attendus, rates, echecs, reessayer: relire } = useProgressions(signature, brut);

  const travaux = contenu?.rencontre === rencontre ? contenu.travaux : AUCUN;
  const lecture = useMemo(() => {
    const gardees = new Map<string, Lecture>();
    const calculer = (uid: string | undefined, t: Travail): Lecture => {
      if (uid && rates.has(uid) && !lus.has(`${uid}/${t.cle}`)) return "echec";
      if (uid && (attendus === null || attendus.has(uid))) return null;
      const donnees = (uid && lus.get(`${uid}/${t.cle}`)) || null;
      return t.questionnaire ? resultatQuestionnaire(t.questionnaire, donnees) : resultatTrace(donnees);
    };
    return (e: EtudiantSuivi, t: Travail): Lecture => {
      const cle = `${e.uid ?? ""}/${t.cle}`;
      if (!gardees.has(cle)) gardees.set(cle, calculer(e.uid, t));
      return gardees.get(cle) ?? null;
    };
    // `travaux` : un contenu relu (questions modifiées) refait les calculs.
  }, [lus, attendus, rates, travaux]);

  const echecContenu = contenu?.rencontre === rencontre && contenu.echec;
  const reessayer = useCallback(() => {
    if (echecContenu) setJeton((j) => j + 1);
    if (echecs) relire();
  }, [echecContenu, echecs, relire]);
  const nbTraces = travaux.filter((t) => !t.questionnaire).length;
  return {
    travaux,
    lecture,
    donnees: (e, t) => (e.uid && lus.get(`${e.uid}/${t.cle}`)) || null,
    resume: [...(travaux.length > nbTraces ? ["1 auto-évaluation"] : []), ...(nbTraces ? [pluriel(nbTraces, "trace")] : [])],
    echec: echecContenu || echecs > 0,
    reessayer,
  };
}

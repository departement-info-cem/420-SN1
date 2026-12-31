import { useMemo } from "react";
import sidebarDocs from "../MainDocsGrid/sidebarDocs";
import { useCompte } from "../Compte/CompteContext";
import { iagAutoriseDe } from "../Exercices/calculs";
import { useExercices } from "../Exercices/ExercicesContext";
import { useMonGroupe } from "../MonGroupe";
import { dateDuJour } from "../NavigationRapide/navigationRapide";
import { cleQuestionnaire } from "../Notions/carte";
import { mesNotions, type MesNotions } from "../Notions/mesNotions";
import { RENCONTRES } from "../Notions/rencontres";
import { aUnQuestionnaire, idQuestionnaire } from "../Notions/sources";
import { useNotions } from "../Notions/useNotions";
import { lireMaitrise } from "../Notions/useQuestionnaires";
import { useSauvegardes } from "../Progression/useSauvegardes";
import { rencontresUtiles, seancesDe } from "./accueil";

/**
 * Notions de l'étudiant·e pour toute la session, comme « Mes notions » (?rencontre=session). Lectures : au plus deux documents
 * par questionnaire des rencontres commencées (résultats et questions), gardés 10 minutes (Progression/memoire.ts). null : pas encore prêt.
 */
export function useMesNotionsSession(): { notions: MesNotions | null; echecs: number; reessayer: () => void } {
  const { uid, identifiant } = useCompte();
  const { actif, catalogue, exercices, chargement, consentement } = useExercices();
  const situation = useMonGroupe();
  const iag = iagAutoriseDe(consentement);
  const pret = actif && !chargement && consentement !== undefined;
  const utiles = useMemo(
    () => rencontresUtiles(seancesDe(sidebarDocs, situation?.dates), exercices, dateDuJour()).filter(aUnQuestionnaire),
    [situation, exercices],
  );
  const cles = useMemo(() => utiles.map((r) => `questionnaires/${idQuestionnaire(r)}`), [utiles]);
  const correspondance = useNotions(utiles, pret);
  const { lues, chargement: enLecture, echecs: resultatsRates, reessayer: relireResultats } = useSauvegardes(uid, cles, pret);
  const notions = useMemo(() => {
    if (!pret || enLecture || correspondance.chargement || !uid || !identifiant) return null;
    const maitrises = new Map(
      RENCONTRES.flatMap((r) => {
        const donnees = lues.get(`questionnaires/${idQuestionnaire(r)}`);
        return donnees === undefined ? [] : [[cleQuestionnaire(uid, r), lireMaitrise(donnees)] as const];
      }),
    );
    return mesNotions({ identifiant, uid, iag, exercices }, correspondance.notions, RENCONTRES, catalogue, maitrises, iag);
  }, [pret, enLecture, uid, identifiant, iag, exercices, catalogue, lues, correspondance.chargement, correspondance.notions]);
  const reessayer = () => {
    if (correspondance.echecs) correspondance.reessayer();
    if (resultatsRates) relireResultats();
  };
  return { notions, echecs: resultatsRates + correspondance.echecs, reessayer };
}

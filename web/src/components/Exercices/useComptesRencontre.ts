import { useMemo } from "react";
import { compter, exercicesDeRencontre, iagAutoriseDe, type Comptes } from "./calculs";
import { useExercices } from "./ExercicesContext";

/**
 * Comptes des exercices d'une rencontre pour l'étudiant connecté; null si rien à montrer (autre rôle, aucun exercice,
 * erreur). Sans consentement, aucun statut IAG n'est compté (les exercices déposés sont « remis »).
 */
export function useComptesRencontre(rencontre: number | null): Comptes | null {
  const { actif, erreur, catalogue, exercices, consentement } = useExercices();
  const iag = iagAutoriseDe(consentement);
  return useMemo(() => {
    if (!actif || erreur || rencontre === null) return null;
    const deLaRencontre = exercicesDeRencontre(catalogue, rencontre);
    return deLaRencontre.length ? compter(deLaRencontre, exercices, iag) : null;
  }, [actif, erreur, rencontre, catalogue, exercices, iag]);
}

/** Numéro de rencontre d'un lien du menu (« …/cours/rencontre5 »), sinon null. */
export function rencontreDuLien(href: string | undefined): number | null {
  const m = /\/rencontre(\d+)\/?$/.exec(href ?? "");
  return m ? Number(m[1]) : null;
}

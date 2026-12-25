import { useMemo, useSyncExternalStore } from "react";
import { usePluginData } from "@docusaurus/useGlobalData";
import { suiviDe } from "../Exercices/suiviDonnees";
import type { ExerciceCatalogue } from "../Exercices/types";
import { itemsDe } from "../Validation/validation";
import { aValider } from "./apercu";

export function useCatalogue(): ExerciceCatalogue[] {
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  return useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
}

/**
 * Rétroactions à valider dans tous les groupes, d'après le suivi déjà chargé : ce compteur ne déclenche AUCUNE lecture.
 * null tant qu'un écran n'a pas chargé tous les groupes (l'accueil, le suivi, la carte ou la validation).
 */
export function useAValider(prof: string, groupes: readonly string[]): ReturnType<typeof aValider> | null {
  const suivi = useMemo(() => suiviDe(prof), [prof]);
  const etats = useSyncExternalStore(
    (r) => suivi.abonner(r),
    () => suivi.lire(),
    () => suivi.lire(),
  );
  const catalogue = useCatalogue();
  return useMemo(
    () => (groupes.length && groupes.every((g) => etats[g]?.pret) ? aValider(itemsDe(groupes.flatMap((g) => etats[g].etudiants), catalogue)) : null),
    [etats, groupes, catalogue],
  );
}

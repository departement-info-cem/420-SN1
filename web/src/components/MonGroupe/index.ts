import { useMemo } from "react";
import { useCompte } from "../Compte/CompteContext";
import { dateDuJour } from "../NavigationRapide/navigationRapide";
import sidebarDocs from "../MainDocsGrid/sidebarDocs";
import { situationDuGroupe, type SituationGroupe } from "./monGroupe";

export { formaterDateLongue, formaterDateCourte, type SituationGroupe } from "./monGroupe";

/**
 * Calendrier du groupe de l'étudiant connecté (groupe lu dans sa fiche « autorisations »).
 * null pour un visiteur, un enseignant, ou un étudiant dont le groupe ne figure dans aucun calendrier.
 * Toujours null au rendu serveur : la session n'existe que dans le navigateur.
 */
export function useMonGroupe(): SituationGroupe | null {
  const { statut, role, groupe } = useCompte();
  return useMemo(() => {
    if (statut !== "connecte" || role !== "etudiant" || !groupe) return null;
    const situation = situationDuGroupe(sidebarDocs, groupe, dateDuJour());
    return situation.enseignant ? situation : null;
  }, [statut, role, groupe]);
}

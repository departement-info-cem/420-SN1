import { useEffect, useMemo, useSyncExternalStore } from "react";
import { suiviDe, type EtatGroupe, type Suivi } from "./suiviDonnees";

/**
 * Données du suivi des groupes de l'enseignant·e (suiviDonnees.ts : cache local, puis delta). Partagé par les écrans 8
 * et 9 et par la fenêtre de relance (écrans 15 et 16) : ouvrir la fenêtre ne relit rien.
 */
export function useSuivi(
  prof: string,
  groupes: string[],
): { etats: Record<string, EtatGroupe>; toutRecharger: () => void; reessayer: () => void; suivi: Suivi } {
  const suivi = useMemo(() => suiviDe(prof), [prof]);
  const cle = groupes.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => suivi.suivre(groupes), [suivi, cle]);
  const etats = useSyncExternalStore(
    (r) => suivi.abonner(r),
    () => suivi.lire(),
    () => suivi.lire(),
  );
  return { etats, toutRecharger: () => suivi.toutRecharger(), reessayer: () => suivi.reessayer(), suivi };
}

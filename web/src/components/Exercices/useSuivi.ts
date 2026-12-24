import { useEffect, useMemo, useSyncExternalStore } from "react";
import { suiviDe, type EtatGroupe, type Suivi } from "./suiviDonnees";
import { avecIdentites, useVersionIdentites } from "../Identites/magasin";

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
  const chiffres = useSyncExternalStore(
    (r) => suivi.abonner(r),
    () => suivi.lire(),
    () => suivi.lire(),
  );
  // Noms déchiffrés ajoutés à l'affichage seulement : le suivi (et sa copie locale) ne garde que le champ chiffré.
  const version = useVersionIdentites();
  const etats = useMemo(
    () => Object.fromEntries(Object.entries(chiffres).map(([g, e]) => [g, { ...e, etudiants: avecIdentites(e.etudiants) }])),
    [chiffres, version],
  );
  return { etats, toutRecharger: () => suivi.toutRecharger(), reessayer: () => suivi.reessayer(), suivi };
}

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { avecReperes, libelleSuivi } from "./groupe";
import { suiviDe, type EtatGroupe, type Suivi } from "./suiviDonnees";
import { avecIdentites, depotConnu, noterDepots, useCleDeverrouillee, useVersionIdentites } from "../Identites/magasin";
import { chargerServices } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";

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
  // Une fois la clé saisie : noms des dépôts demandés au serveur (nomsDepots), pour ceux pas encore connus.
  const cleSaisie = useCleDeverrouillee();
  useEffect(() => {
    if (!cleSaisie) return;
    const manquants = Object.values(chiffres)
      .flatMap((e) => e.etudiants)
      .flatMap((e) => (e.depotChiffre && !depotConnu(e.depotChiffre) ? [e.depotChiffre] : []));
    if (!manquants.length) return;
    void chargerServices()
      .then((s) => s.nomsDepots([...new Set(manquants)]))
      .then(noterDepots)
      .catch((erreur) => signalerErreur("identites.depots", erreur, { annonce: false }));
  }, [chiffres, cleSaisie]);
  // Valeurs déchiffrées ajoutées à l'affichage seulement : le suivi (et sa copie locale) ne garde que le chiffré.
  const version = useVersionIdentites();
  const etats = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(chiffres).map(([g, e]) => {
          const etudiants = avecReperes(avecIdentites(e.etudiants));
          const echecs = etudiants.filter((x) => e.echecs.includes(x.identifiant)).map(libelleSuivi);
          return [g, { ...e, etudiants, echecs }];
        }),
      ),
    [chiffres, version],
  );
  return { etats, toutRecharger: () => suivi.toutRecharger(), reessayer: () => suivi.reessayer(), suivi };
}

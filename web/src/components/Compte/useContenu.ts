import { useEffect, useState } from "react";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { useCompte } from "./CompteContext";
import { CLE_SESSION } from "./config";
import type { Version } from "./contenuEnregistre";

export type EtatContenu = "chargement" | "pret" | "erreur" | "connexion" | "refuse" | "hors-ligne";

/**
 * Contenu à afficher dans une page (null tant que l'état n'est pas « pret »). Sans session, Firebase n'est pas chargé.
 * `lire` doit être stable; `source` : nom dans le journal des erreurs.
 */
export function useContenu<T>(lire: (id: string, relire: boolean) => Promise<Version<T>>, id: string, source: string): { contenu: T | null; etat: EtatContenu; reessayer: () => void } {
  const { statut, uid, horsLigne } = useCompte();
  const [lu, setLu] = useState<{ contenu: T | null; etat: EtatContenu }>({ contenu: null, etat: "chargement" });
  const [jeton, setJeton] = useState(0);

  useEffect(() => {
    const attendre = (etat: EtatContenu) => setLu({ contenu: null, etat });
    let sessionAttendue = false;
    try {
      sessionAttendue = !!window.localStorage.getItem(CLE_SESSION);
    } catch {
      // Stockage indisponible : on se fie au statut.
    }
    if (horsLigne) return attendre("hors-ligne");
    if (statut === "refuse") return attendre("refuse");
    if (statut === "anonyme" || (statut === "inactif" && !sessionAttendue)) return attendre("connexion");
    attendre("chargement");
    if (statut !== "connecte") return undefined;
    let annule = false;
    lire(id, true).then(
      (v) => !annule && setLu({ contenu: v.contenu, etat: "pret" }),
      (e) => {
        signalerErreur(source, e, { annonce: false });
        if (!annule) attendre("erreur");
      },
    );
    return () => {
      annule = true;
    };
  }, [lire, id, source, statut, uid, horsLigne, jeton]);

  return { ...lu, reessayer: () => setJeton((j) => j + 1) };
}

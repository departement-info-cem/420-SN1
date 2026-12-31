import { useEffect, useState } from "react";
import { useCompte } from "../Compte/CompteContext";
import { CLE_SESSION } from "../Compte/config";
import { signalerErreur } from "../Erreurs/signalerErreur";
import type { Questionnaire } from "./types";
import { versionEnregistree } from "./version";

export type EtatVersion = "chargement" | "pret" | "erreur" | "connexion" | "refuse" | "hors-ligne";

/** Questionnaire à afficher (null tant que l'état n'est pas « pret »). Sans session, Firebase n'est pas chargé. */
export function useVersionEnregistree(id: string): { questionnaire: Questionnaire | null; etat: EtatVersion; reessayer: () => void } {
  const { statut, uid, horsLigne } = useCompte();
  const [lu, setLu] = useState<{ questionnaire: Questionnaire | null; etat: EtatVersion }>({ questionnaire: null, etat: "chargement" });
  const [jeton, setJeton] = useState(0);

  useEffect(() => {
    const attendre = (etat: EtatVersion) => setLu({ questionnaire: null, etat });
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
    versionEnregistree(id, true).then(
      (v) => !annule && setLu({ questionnaire: v.questionnaire, etat: "pret" }),
      (e) => {
        signalerErreur("questionnaire.version", e, { annonce: false });
        if (!annule) attendre("erreur");
      },
    );
    return () => {
      annule = true;
    };
  }, [id, statut, uid, horsLigne, jeton]);

  return { ...lu, reessayer: () => setJeton((j) => j + 1) };
}

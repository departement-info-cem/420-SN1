import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { messageLisible, signalerErreur } from "../Erreurs/signalerErreur";
import { DELAI_REPONSE, etatDe, type Demande, type InstanceServeur, type Ligne } from "./etat";

export const chargerServeurs = () => import("./services");

/** Une demande de moins d'une minute (autre onglet, autre admin) sert aussi à cette page : aucune écriture de plus. */
const DEMANDE_RECENTE = 60_000;

export interface EtatServeurs {
  /** null : en lecture. */
  lignes: Ligne[] | null;
  verification: boolean;
  /** Heure de la dernière vérification terminée; 0 s'il n'y en a pas. */
  verifieLe: number;
  erreur: string | null;
  verifier: () => void;
  retirer: (ids: string[]) => Promise<void>;
  reessayer: () => void;
}

/** Instances en temps réel. L'ouverture de la page leur demande de se signaler; ensuite, seulement sur demande. */
export function useServeurs(): EtatServeurs {
  const [instances, setInstances] = useState<InstanceServeur[] | null>(null);
  const [demande, setDemande] = useState<Demande | null>(null);
  const [echue, setEchue] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const lent = useRef(0);

  const verifier = useCallback(() => {
    setEnvoi(true);
    setErreur(null);
    window.clearTimeout(lent.current);
    // Hors ligne, Firestore garde la demande sans échouer : le dire plutôt que d'annoncer des serveurs en panne.
    lent.current = window.setTimeout(() => {
      setEnvoi(false);
      setErreur("La demande n'est pas partie. Vérifie ta connexion Internet.");
    }, 10_000);
    void chargerServeurs()
      .then((s) => s.demanderVerification())
      .then(() => setErreur(null))
      .catch((e) => setErreur(signalerErreur("serveurs.verifier", e, { annonce: false }) ?? messageLisible(e)))
      .finally(() => {
        window.clearTimeout(lent.current);
        setEnvoi(false);
      });
  }, []);

  useEffect(() => {
    let actif = true;
    let premiere = true;
    const arrets: (() => void)[] = [];
    const echec = (e: unknown) => actif && setErreur(signalerErreur("serveurs.lire", e, { annonce: false }) ?? messageLisible(e));
    chargerServeurs().then((s) => {
      if (!actif) return;
      arrets.push(s.ecouterInstances(setInstances, echec));
      arrets.push(
        s.ecouterDemande((d) => {
          if (premiere && (!d || Date.now() - d.le > DEMANDE_RECENTE)) verifier();
          else setDemande((avant) => (avant?.id === d?.id ? avant : d));
          premiere = false;
        }, echec),
      );
    }, echec);
    return () => {
      actif = false;
      window.clearTimeout(lent.current);
      arrets.forEach((a) => a());
    };
  }, [verifier, essai]);

  useEffect(() => {
    setMaintenant(Date.now());
    setEchue(false);
    if (!demande) return;
    const t = window.setTimeout(() => setEchue(true), DELAI_REPONSE);
    return () => window.clearTimeout(t);
  }, [demande]);

  // « Il y a 3 min » avance même quand rien ne change.
  useEffect(() => {
    const t = window.setInterval(() => setMaintenant(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const lignes = useMemo(
    () => instances && instances.map((i) => ({ ...i, etat: etatDe(i, demande, echue, maintenant) })),
    [instances, demande, echue, maintenant],
  );
  const verification = envoi || !!lignes?.some((l) => l.etat === "verification");
  return {
    lignes,
    verification,
    verifieLe: verification ? 0 : (demande?.le ?? 0),
    erreur,
    verifier,
    retirer: async (ids) => (await chargerServeurs()).retirerInstances(ids),
    reessayer: () => {
      setErreur(null);
      setEssai((n) => n + 1);
    },
  };
}

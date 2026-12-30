import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCompte } from "../Compte/CompteContext";
import { messageLisible, signalerErreur } from "../Erreurs/signalerErreur";
import { DELAI_REPONSE, RENOUVELLEMENT, lignes, type Consignes, type Demande, type Ligne, type Serveur } from "./etat";

export const chargerServeurs = () => import("./services");

export interface EtatServeurs {
  /** null : en lecture. */
  serveurs: Ligne[] | null;
  /** Les serveurs publient chaque changement. */
  direct: boolean;
  erreur: string | null;
  activer: (machine: string, actif: boolean) => Promise<void>;
  mettreAJour: (machine: string) => Promise<void>;
  retirer: (machine: string) => Promise<void>;
  reessayer: () => void;
}

/**
 * Serveurs en temps réel. Tant que la page est visible, elle renouvelle sa demande, et les serveurs publient chaque
 * changement; cachée ou fermée, elle n'écrit plus rien et le direct s'arrête seul. Un seul renouvellement sert à tous les
 * onglets et administrateurs.
 */
export function useServeurs(): EtatServeurs {
  const { identifiant = "" } = useCompte();
  const [lus, setLus] = useState<Serveur[] | null>(null);
  const [consignes, setConsignes] = useState<Consignes>(new Map());
  const [demande, setDemande] = useState<Demande | null>(null);
  const [recueLe, setRecueLe] = useState(0);
  const [echueLe, setEchueLe] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  /** Heure locale de la dernière demande confirmée; null tant que Firestore n'a pas répondu. */
  const derniere = useRef<number | null>(null);
  const envoi = useRef(false);

  const renouveler = useCallback(() => {
    const age = derniere.current === null ? 0 : Date.now() - derniere.current;
    // Hors ligne, Firestore garde les écritures : une seule demande en attente à la fois.
    if (document.hidden || envoi.current || age < RENOUVELLEMENT) return;
    envoi.current = true;
    // Hors ligne, rien n'échoue : le dire plutôt que d'annoncer des serveurs en panne.
    const lent = window.setTimeout(() => setErreur("La connexion est perdue : la page n'est plus à jour. Vérifie ta connexion Internet."), 10_000);
    void chargerServeurs()
      .then((s) => s.demanderVerification())
      .then(() => setErreur(null))
      .catch((e) => {
        derniere.current = Date.now(); // prochain essai au prochain renouvellement
        setErreur(signalerErreur("serveurs.verifier", e, { annonce: false }) ?? messageLisible(e));
      })
      .finally(() => {
        window.clearTimeout(lent);
        envoi.current = false;
      });
  }, []);

  useEffect(() => {
    let actif = true;
    const arrets: (() => void)[] = [];
    const echec = (e: unknown) => actif && setErreur(signalerErreur("serveurs.lire", e, { annonce: false }) ?? messageLisible(e));
    chargerServeurs().then((s) => {
      if (!actif) return;
      arrets.push(
        s.ecouterServeurs(setLus, echec),
        s.ecouterConsignes(setConsignes, echec),
        s.ecouterDemande((d) => {
          // À l'ouverture, une demande récente (autre onglet, autre admin) sert aussi à cette page.
          derniere.current = derniere.current === null ? (d?.le ?? 0) : Date.now();
          setRecueLe(derniere.current);
          setDemande((avant) => (avant?.id === d?.id ? avant : d));
          renouveler();
        }, echec),
      );
    }, echec);
    const minuterie = window.setInterval(() => {
      setMaintenant(Date.now()); // « Il y a 3 min » avance même quand rien ne change
      renouveler();
    }, 5_000);
    document.addEventListener("visibilitychange", renouveler);
    return () => {
      actif = false;
      derniere.current = null;
      window.clearInterval(minuterie);
      document.removeEventListener("visibilitychange", renouveler);
      arrets.forEach((a) => a());
    };
  }, [renouveler, essai]);

  useEffect(() => {
    setMaintenant(Date.now());
    if (!demande) return;
    const t = window.setTimeout(() => setEchueLe(demande.le), DELAI_REPONSE);
    return () => window.clearTimeout(t);
  }, [demande]);

  const serveurs = useMemo(() => lus && lignes(lus, consignes, demande, echueLe, maintenant), [lus, consignes, demande, echueLe, maintenant]);
  return {
    serveurs,
    direct: !erreur && maintenant - recueLe < 2 * RENOUVELLEMENT,
    erreur,
    activer: async (machine, actif) => (await chargerServeurs()).demanderActivation(machine, actif, identifiant),
    mettreAJour: async (machine) => (await chargerServeurs()).demanderMiseAJour(machine, identifiant),
    retirer: async (machine) => (await chargerServeurs()).retirerServeur(machine),
    reessayer: () => {
      setErreur(null);
      setEssai((n) => n + 1);
    },
  };
}

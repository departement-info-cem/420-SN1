import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { usePluginData } from "@docusaurus/useGlobalData";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import type { Consentement, ExerciceCatalogue, ExerciceDoc } from "./types";

/**
 * État des exercices de la personne connectée (étudiant) : un seul abonnement Firestore pour tout le site.
 * - avec consentement à la rétroaction IAG : statut (établi par l'IAG locale), notions, remarques, comparaison;
 * - sans consentement : « Remis », sans vérification.
 * Porte aussi l'ouverture de la fenêtre de consentement (FenetreConsentement, montée dans src/theme/Root.tsx) :
 * elle s'affiche par-dessus la page courante, que l'étudiant retrouve en la fermant.
 */
export interface EtatExercices {
  catalogue: ExerciceCatalogue[];
  /** Étudiant connecté dont les exercices sont suivis. */
  actif: boolean;
  chargement: boolean;
  erreur: boolean;
  exercices: ReadonlyMap<string, ExerciceDoc>;
  /** undefined : lecture en cours; null : aucune décision enregistrée. */
  consentement: Consentement | null | undefined;
  /** Rétroaction IAG acceptée. */
  iag: boolean;
  decider: (retroactionIag: boolean) => Promise<void>;
  retirerDecision: () => Promise<void>;
  /** Ouverture de la comparaison, ou de « Voir mes erreurs » (exercice en erreur). */
  journaliserRetroaction: (type: "consultation-comparaison" | "consultation-erreurs", rencontre: number, exercice: string) => void;
  /** Fenêtre de consentement affichée par-dessus la page courante. */
  consentementOuvert: boolean;
  ouvrirConsentement: () => void;
  fermerConsentement: () => void;
}

const VIDE: ReadonlyMap<string, ExerciceDoc> = new Map();

const defaut: EtatExercices = {
  catalogue: [],
  actif: false,
  chargement: false,
  erreur: false,
  exercices: VIDE,
  consentement: undefined,
  iag: false,
  decider: async () => {},
  retirerDecision: async () => {},
  journaliserRetroaction: () => {},
  consentementOuvert: false,
  ouvrirConsentement: () => {},
  fermerConsentement: () => {},
};

const Contexte = createContext<EtatExercices>(defaut);

export function ExercicesProvider({ children }: { children: ReactNode }): JSX.Element {
  const compte = useCompte();
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);

  const actif = compte.statut === "connecte" && compte.role === "etudiant" && !!compte.uid;
  const { uid, identifiant } = compte;

  const [exercices, setExercices] = useState<ReadonlyMap<string, ExerciceDoc>>(VIDE);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [consentement, setConsentement] = useState<Consentement | null | undefined>(undefined);
  const [consentementOuvert, setConsentementOuvert] = useState(false);
  const ouvrirConsentement = useCallback(() => setConsentementOuvert(true), []);
  const fermerConsentement = useCallback(() => setConsentementOuvert(false), []);

  useEffect(() => {
    if (!actif || !uid) {
      setExercices(VIDE);
      setConsentement(undefined);
      setChargement(false);
      return;
    }
    let annule = false;
    let arreter = () => {};
    setChargement(true);
    setErreur(false);
    void chargerServices().then((services) => {
      if (annule) return;
      arreter = services.ecouterExercices(
        uid,
        (liste) => {
          if (annule) return; // Écoute arrêtée (changement de compte) : réponse de l'ancien compte.
          setExercices(liste);
          setChargement(false);
        },
        () => {
          if (annule) return; // Erreur de l'ancien compte (ex. permission-denied après un changement de compte).
          setErreur(true);
          setChargement(false);
        },
      );
      services
        .lireConsentement(uid)
        .then((c) => !annule && setConsentement(c))
        .catch(() => !annule && setConsentement(null));
    });
    return () => {
      annule = true;
      arreter();
    };
  }, [actif, uid]);

  const decider = useCallback(
    async (retroactionIag: boolean) => {
      if (!uid || !identifiant) return;
      const services = await chargerServices();
      await services.enregistrerConsentement(uid, identifiant, retroactionIag);
      setConsentement({ retroactionIag, decideLe: Date.now() });
    },
    [uid, identifiant],
  );

  const retirerDecision = useCallback(async () => {
    if (!uid) return;
    const services = await chargerServices();
    await services.supprimerConsentement(uid, identifiant);
    setConsentement(null);
  }, [uid, identifiant]);

  const journaliserRetroaction = useCallback<EtatExercices["journaliserRetroaction"]>(
    (type, rencontre, exercice) => {
      if (!uid || !identifiant) return;
      // Journalisation silencieuse : un échec ne doit jamais empêcher de consulter la rétroaction.
      void chargerServices()
        .then((s) => s.journaliser(uid, identifiant, { type, details: { rencontre, exercice } }))
        .catch(() => {});
    },
    [uid, identifiant],
  );

  const valeur = useMemo<EtatExercices>(
    () => ({
      catalogue,
      actif,
      chargement,
      erreur,
      exercices,
      consentement,
      iag: consentement?.retroactionIag === true,
      decider,
      retirerDecision,
      journaliserRetroaction,
      consentementOuvert,
      ouvrirConsentement,
      fermerConsentement,
    }),
    [
      catalogue, actif, chargement, erreur, exercices, consentement, decider, retirerDecision, journaliserRetroaction,
      consentementOuvert, ouvrirConsentement, fermerConsentement,
    ],
  );

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useExercices(): EtatExercices {
  return useContext(Contexte);
}

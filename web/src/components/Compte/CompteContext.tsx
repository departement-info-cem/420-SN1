import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { CLE_SESSION, type Autorisation, type Profil, type Role } from "./config";
import { refermerSectionsRares } from "../EspaceEnseignant/liens";
import { codeDe, declarerSession, signalerErreur } from "../Erreurs/signalerErreur";

type Services = typeof import("./services");

let promesseServices: Promise<Services> | null = null;

/** Charge le SDK Firebase à la demande (navigateur seulement). */
export function chargerServices(): Promise<Services> {
  promesseServices ??= import("./services");
  return promesseServices;
}

/**
 * - inactif : Firebase n'est pas chargé (visiteur jamais connecté, ou version hors-ligne)
 * - chargement : vérification de la session en cours
 * - anonyme : aucune session
 * - refuse : session ouverte, mais l'adresse n'est pas (ou plus) dans la collection autorisations
 * - connecte : session ouverte et autorisée
 */
export type Statut = "inactif" | "chargement" | "anonyme" | "refuse" | "connecte";

export interface EtatCompte {
  statut: Statut;
  /**
   * Statut « refuse » à cause d'une ERREUR de lecture (réseau, serveur, navigateur), et non d'une absence de la liste :
   * message lisible à afficher (Connexion) au lieu de « pas inscrit ».
   */
  erreurVerification?: string;
  uid?: string;
  identifiant?: string;
  role?: Role;
  groupe?: string;
  /** Groupes de l'enseignant (suivi des activités). */
  groupes?: string[];
  /** Administrateur (écrans 18 et 19). */
  admin?: boolean;
  /** null : l'étudiant n'a pas encore créé son profil. */
  profil?: Profil | null;
  horsLigne: boolean;
  /** Charge Firebase et vérifie la session (appelé par les pages /connexion et /mon-espace). */
  demarrer: () => void;
  /** Met à jour le profil affiché après un enregistrement. */
  majProfil: (profil: Profil | null) => void;
  deconnecter: () => Promise<void>;
  /**
   * Relit l'autorisation sur le serveur (sans le cache journalier) : appelé par les écrans de l'espace enseignant, pour
   * qu'un groupe assigné (ou un rôle d'administrateur donné) aujourd'hui soit vu sans se déconnecter.
   */
  rafraichirAutorisation: () => void;
}

const CompteContext = createContext<EtatCompte | null>(null);

export function CompteProvider({ children }: { children: ReactNode }): JSX.Element {
  const horsLigne = !!useDocusaurusContext().siteConfig.customFields?.horsLigne;
  const [etat, setEtat] = useState<Omit<EtatCompte, "horsLigne" | "demarrer" | "majProfil" | "deconnecter" | "rafraichirAutorisation">>({
    statut: "inactif",
  });
  const demarre = useRef(false);

  const demarrer = useCallback(() => {
    if (horsLigne || demarre.current) return;
    demarre.current = true;
    setEtat({ statut: "chargement" });
    void chargerServices().then((services) => {
      services.ecouterSession(async (utilisateur) => {
        if (!utilisateur) {
          window.localStorage.removeItem(CLE_SESSION);
          setEtat({ statut: "anonyme" });
          return;
        }
        // Nouvelle connexion, et non une page ouverte pendant la session.
        if (!window.localStorage.getItem(CLE_SESSION)) refermerSectionsRares();
        window.localStorage.setItem(CLE_SESSION, "1");
        const identifiant = await services.lireCourrielSession(utilisateur).catch(() => null);
        if (!identifiant) {
          // Session sans adresse du Cégep validée par la fonction de blocage : aucun accès.
          setEtat({ statut: "refuse", uid: utilisateur.uid, identifiant: utilisateur.email ?? undefined });
          return;
        }
        // Lecture de l'autorisation : une ABSENCE (null) veut dire « pas inscrit »; une ERREUR (réseau, serveur, stockage
        // du navigateur) n'est PAS une absence : on réessaie une fois (sans le cache), puis on affiche la vraie cause.
        let autorisation: Autorisation | null = null;
        let erreur: unknown = null;
        for (let essai = 0; essai < 2; essai += 1) {
          try {
            autorisation = essai === 0 ? await services.lireAutorisation(identifiant) : await services.lireAutorisationFraiche(identifiant);
            erreur = null;
            break;
          } catch (e) {
            erreur = e;
            if (essai === 0) await new Promise((r) => setTimeout(r, 1500));
          }
        }
        if (erreur) {
          // Sans session confirmée, le journal des erreurs est fermé : le détail va dans la console.
          const message = signalerErreur("compte.connexion", erreur, { annonce: false });
          setEtat({ statut: "refuse", uid: utilisateur.uid, identifiant, erreurVerification: `${message} (code : ${codeDe(erreur)})` });
          return;
        }
        if (!autorisation) {
          setEtat({ statut: "refuse", uid: utilisateur.uid, identifiant });
          return;
        }
        let profil: Profil | null = null;
        try {
          profil = await services.lireProfil(utilisateur.uid);
        } catch {
          // Profil illisible : on affiche l'avatar généré.
        }
        setEtat({
          statut: "connecte",
          uid: utilisateur.uid,
          identifiant,
          role: autorisation.role,
          groupe: autorisation.groupe,
          groupes: autorisation.groupes,
          admin: autorisation.admin === true,
          profil,
        });
      });
    });
  }, [horsLigne]);

  // Session déjà ouverte lors d'une visite précédente : on vérifie sur toutes les pages (avatar de la navbar).
  useEffect(() => {
    if (!horsLigne && window.localStorage.getItem(CLE_SESSION)) demarrer();
  }, [horsLigne, demarrer]);

  // Le journal des erreurs (signalerErreur) n'écrit que pour une session autorisée.
  useEffect(() => {
    declarerSession(etat.statut === "connecte" && etat.role ? etat.role : null);
  }, [etat.statut, etat.role]);

  const rafraichi = useRef(false);
  const rafraichirAutorisation = useCallback(() => {
    // Une fois par chargement du site : chaque ouverture d'un écran de l'espace enseignant ne relit pas l'autorisation.
    if (rafraichi.current || etat.statut !== "connecte" || !etat.identifiant) return;
    rafraichi.current = true;
    const identifiant = etat.identifiant;
    void (async () => {
      try {
        const services = await chargerServices();
        const a = await services.lireAutorisationFraiche(identifiant);
        if (!a) return; // retiré de la liste : la prochaine visite le refusera
        setEtat((p) => ({ ...p, role: a.role, groupe: a.groupe, groupes: a.groupes, admin: a.admin === true }));
      } catch (e) {
        rafraichi.current = false;
        signalerErreur("compte.autorisation", e, { annonce: false });
      }
    })();
  }, [etat.statut, etat.identifiant]);

  const majProfil = useCallback((profil: Profil | null) => {
    setEtat((precedent) => ({ ...precedent, profil }));
  }, []);

  const deconnecter = useCallback(async () => {
    const uid = etat.uid;
    const identifiant = etat.identifiant;
    const services = await chargerServices();
    await services.deconnecter();
    // On efface les copies locales de l'utilisateur qui se déconnecte (postes partagés du cégep).
    services.nettoyerFichesOrphelines(uid);
    services.effacerCopieRetroactions(uid);
    services.effacerCopieVueRetroactions();
    services.effacerCopieSuivi();
    // Le cache journalier d'autorisation survit à la déconnexion sans cela : un rôle changé
    // en plein journée resterait affiché jusqu'à demain (voir services.ts, lireAutorisation).
    services.oublierCacheAutorisation(identifiant);
    services.viderCacheFirestore();
    window.location.reload();
  }, [etat.uid, etat.identifiant]);

  const valeur = useMemo<EtatCompte>(
    () => ({ ...etat, horsLigne, demarrer, majProfil, deconnecter, rafraichirAutorisation }),
    [etat, horsLigne, demarrer, majProfil, deconnecter, rafraichirAutorisation],
  );

  return <CompteContext.Provider value={valeur}>{children}</CompteContext.Provider>;
}

export function useCompte(): EtatCompte {
  const contexte = useContext(CompteContext);
  if (!contexte) throw new Error("useCompte doit être utilisé à l'intérieur de <CompteProvider>.");
  return contexte;
}

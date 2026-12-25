import { useCallback, useEffect, useRef, useState } from "react";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import { CLE_SESSION } from "../Compte/config";
import type { TypeProgression } from "../Compte/services";
import { retenir } from "./memoire";

/**
 * Progression d'un exercice (questionnaire d'auto-validation ou trace interactive) enregistrée dans Firebase :
 * progression/{uid}/{type}/{id}, lue par l'étudiant et par les enseignants de son groupe (firestore.rules).
 *
 * - horsLigne : version hors ligne du site (examens), l'exercice fonctionne sans rien enregistrer;
 * - connexion : personne n'est connecté, l'exercice est affiché (vide) sous un voile qui invite à se connecter;
 * - refuse : session ouverte, mais l'adresse n'est pas (ou plus) inscrite au cours;
 * - chargement : lecture de la session ou de la sauvegarde en cours;
 * - pret : sauvegarde lue, les modifications sont enregistrées;
 * - erreur : la sauvegarde n'a pas pu être lue (code Firestore dans `erreur`).
 */
export type EtatProgression = "horsLigne" | "connexion" | "refuse" | "chargement" | "pret" | "erreur";
export type Enregistrement = "inactif" | "enCours" | "enregistre" | "erreur";

// Envoi regroupé : une trace se modifie à chaque frappe.
const DELAI_ENVOI = 2000;
const DELAI_NOUVEL_ESSAI = 5000;
// Erreurs qu'un nouvel essai ne corrigera pas.
const ERREURS_DEFINITIVES = ["permission-denied", "unauthenticated", "invalid-argument", "failed-precondition"];

// Anciennes sauvegardes dans le navigateur (avant Firebase) : effacées à la connexion, sans transfert.
const PREFIXES_LOCAUX = ["validation-connaissances:", "trace-interactive:"];
let anciennesEffacees = false;
function effacerAnciennesSauvegardes(): void {
  if (anciennesEffacees) return;
  anciennesEffacees = true;
  try {
    const cles: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const cle = window.localStorage.key(i);
      if (cle && PREFIXES_LOCAUX.some((p) => cle.startsWith(p))) cles.push(cle);
    }
    cles.forEach((cle) => window.localStorage.removeItem(cle));
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}

interface Options<T> {
  type: TypeProgression;
  id: string;
  /** Sauvegarde à partir du JSON enregistré (null : jamais enregistré). Doit tolérer un contenu invalide. */
  analyser: (brut: string | null) => T;
}

export interface Progression<T> {
  sauvegarde: T | null;
  mettreAJour: (modif: (s: T) => T) => void;
  etat: EtatProgression;
  erreur: string | null;
  enregistrement: Enregistrement;
}

export function useProgression<T>({ type, id, analyser }: Options<T>): Progression<T> {
  const { statut, uid, identifiant, horsLigne } = useCompte();
  const [sauvegarde, setSauvegarde] = useState<T | null>(null);
  const [etat, setEtat] = useState<EtatProgression>("chargement");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistrement, setEnregistrement] = useState<Enregistrement>("inactif");

  const analyserRef = useRef(analyser);
  analyserRef.current = analyser;
  const etatRef = useRef(etat);
  etatRef.current = etat;

  // Envoi en cours ou à venir (JSON) et dernier envoi confirmé, pour reconnaître l'écho de nos écritures.
  const aEnvoyer = useRef<string | null>(null);
  const dernierEnvoye = useRef<string | null>(null);
  const envoiEnCours = useRef(false);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cible = useRef<{ uid: string; identifiant: string } | null>(null);

  const envoyer = useCallback(() => {
    if (minuterie.current) {
      clearTimeout(minuterie.current);
      minuterie.current = null;
    }
    const json = aEnvoyer.current;
    const destination = cible.current;
    if (json === null || !destination || envoiEnCours.current) return;
    aEnvoyer.current = null;
    envoiEnCours.current = true;
    // L'espace étudiant montre tout de suite cette version, sans la relire dans Firebase.
    retenir(destination.uid, type, id, json);
    setEnregistrement("enCours");
    chargerServices()
      .then((services) => services.enregistrerProgression(destination.uid, destination.identifiant, type, id, json))
      .then(() => {
        dernierEnvoye.current = json;
        envoiEnCours.current = false;
        if (aEnvoyer.current !== null) envoyer();
        else setEnregistrement("enregistre");
      })
      .catch((e: unknown) => {
        envoiEnCours.current = false;
        aEnvoyer.current ??= json;
        setEnregistrement("erreur");
        const code = (e as { code?: string })?.code ?? "";
        if (!ERREURS_DEFINITIVES.includes(code)) minuterie.current = setTimeout(envoyer, DELAI_NOUVEL_ESSAI);
      });
  }, [type, id]);

  // État de la session → état de l'exercice
  useEffect(() => {
    if (horsLigne) {
      setSauvegarde(analyserRef.current(null));
      setEtat("horsLigne");
      return;
    }
    let sessionAttendue = false;
    try {
      sessionAttendue = !!window.localStorage.getItem(CLE_SESSION);
    } catch {
      // Stockage indisponible : on se fie au statut.
    }
    // « inactif » sans session mémorisée : personne ne s'est connecté, inutile de charger Firebase.
    if (statut === "anonyme" || (statut === "inactif" && !sessionAttendue)) {
      setSauvegarde(analyserRef.current(null));
      setEtat("connexion");
      return;
    }
    if (statut === "refuse") {
      setSauvegarde(analyserRef.current(null));
      setEtat("refuse");
      return;
    }
    if (statut !== "connecte" || !uid || !identifiant) {
      setSauvegarde(null);
      setEtat("chargement");
      return;
    }

    effacerAnciennesSauvegardes();
    cible.current = { uid, identifiant };
    setSauvegarde(null);
    setEtat("chargement");
    setErreur(null);
    let lue = false;
    let arreter: (() => void) | null = null;
    let annule = false;
    void chargerServices().then((services) => {
      if (annule) return;
      arreter = services.ecouterProgression(
        uid,
        type,
        id,
        (donnees, enAttente) => {
          // Écoute arrêtée (changement de compte, déconnexion) : la réponse concerne l'ancien compte.
          if (annule) return;
          if (!lue) {
            lue = true;
            dernierEnvoye.current = donnees;
            setSauvegarde(analyserRef.current(donnees));
            setEtat("pret");
            return;
          }
          // Modifié ailleurs (autre onglet, autre appareil) et rien n'attend d'être envoyé ici : on l'adopte.
          if (
            !enAttente &&
            donnees !== null &&
            donnees !== dernierEnvoye.current &&
            aEnvoyer.current === null &&
            !envoiEnCours.current
          ) {
            dernierEnvoye.current = donnees;
            setSauvegarde(analyserRef.current(donnees));
          }
        },
        (e) => {
          // Même garde : une erreur de l'ancien compte (permission-denied) ne doit pas s'afficher pour le nouveau.
          if (annule) return;
          setErreur((e as { code?: string })?.code ?? "inconnue");
          setEtat("erreur");
        },
      );
    });
    return () => {
      annule = true;
      arreter?.();
    };
  }, [horsLigne, statut, uid, identifiant, type, id]);

  // Onglet masqué, page quittée ou composant retiré : on envoie sans attendre.
  useEffect(() => {
    const envoyerMaintenant = () => {
      if (minuterie.current && aEnvoyer.current !== null) envoyer();
    };
    const visibilite = () => document.visibilityState === "hidden" && envoyerMaintenant();
    document.addEventListener("visibilitychange", visibilite);
    window.addEventListener("pagehide", envoyerMaintenant);
    return () => {
      document.removeEventListener("visibilitychange", visibilite);
      window.removeEventListener("pagehide", envoyerMaintenant);
      envoyerMaintenant();
    };
  }, [envoyer]);

  const mettreAJour = useCallback(
    (modif: (s: T) => T) => {
      const actuel = etatRef.current;
      // Sans session, l'exercice est sous le voile : aucune modification.
      if (actuel !== "pret" && actuel !== "horsLigne") return;
      setSauvegarde((courante) => {
        if (courante === null) return courante;
        const suivante = modif(courante);
        if (actuel === "pret") {
          aEnvoyer.current = JSON.stringify(suivante);
          if (minuterie.current) clearTimeout(minuterie.current);
          minuterie.current = setTimeout(envoyer, DELAI_ENVOI);
        }
        return suivante;
      });
    },
    [envoyer],
  );

  return { sauvegarde, mettreAJour, etat, erreur, enregistrement };
}

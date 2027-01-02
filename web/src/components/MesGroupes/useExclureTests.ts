import { useEffect, useSyncExternalStore } from "react";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";

/**
 * Comptes de test exclus des pourcentages (par défaut : oui). Le choix est enregistré avec le compte de l'enseignant·e
 * (preferences/{uid}) et vaut pour tous ses appareils. Copie dans ce navigateur, pour l'affichage immédiat : effacée à la
 * déconnexion (préfixe « sn1-suivi- »).
 */
const COPIE = "sn1-suivi-exclure-tests";

function lireCopie(): boolean | null {
  try {
    const v = window.localStorage.getItem(COPIE);
    return v === null ? null : v !== "non";
  } catch {
    return null;
  }
}

let valeur: boolean | undefined;
/** Compte dont le choix a été demandé : une seule lecture par chargement du site. */
let demande: string | undefined;
const abonnes = new Set<() => void>();

const lire = (): boolean => (valeur ??= lireCopie() ?? true);

function appliquer(v: boolean): void {
  valeur = v;
  try {
    window.localStorage.setItem(COPIE, v ? "oui" : "non");
  } catch {
    /* copie non gardée : relue à la prochaine visite */
  }
  abonnes.forEach((f) => f());
}

const enregistrer = (uid: string, v: boolean): Promise<void> =>
  chargerServices()
    .then((s) => s.enregistrerExclureTests(uid, v))
    .catch((e) => void signalerErreur("preferences.ecriture", e, { annonce: false }));

async function charger(uid: string): Promise<void> {
  const avant = lire();
  try {
    const v = await (await chargerServices()).lireExclureTests(uid);
    if (lire() !== avant) return; // changé pendant la lecture : ce choix l'emporte
    if (v !== null) appliquer(v);
    else if (lireCopie() !== null) await enregistrer(uid, avant); // choix fait avant qu'il soit enregistré avec le compte
  } catch (e) {
    signalerErreur("preferences.lecture", e, { annonce: false });
  }
}

export function useExclureTests(): [boolean, (v: boolean) => void] {
  const { uid, role } = useCompte();
  const compte = role === "enseignant" ? uid : undefined;
  useEffect(() => {
    if (!compte || demande === compte) return;
    demande = compte;
    void charger(compte);
  }, [compte]);
  const exclure = useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    lire,
    () => true,
  );
  const changer = (v: boolean) => {
    appliquer(v);
    if (compte) void enregistrer(compte, v);
  };
  return [exclure, changer];
}

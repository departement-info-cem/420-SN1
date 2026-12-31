import { useCallback, useEffect, useState } from "react";
import { chargerServices } from "../Compte/CompteContext";
import { codeDe, signalerErreur } from "../Erreurs/signalerErreur";

/** Les réponses arrivées presque ensemble sont affichées d'un coup. */
const REGROUPER = 100;
/** Lecture refusée (personne n'ayant encore rien fait) : nouvel essai après 1 min, puis de plus en plus tard. */
const ESSAI_MIN = 60 * 1000;
const ESSAI_MAX = 10 * 60 * 1000;

type TypeEcoute = "questionnaires" | "traces";

export interface Progressions<T> {
  /** Sauvegardes lues; clé : « uid/type/id ». Absente : rien d'enregistré (ou pas encore lue, voir `attendus`). */
  lus: ReadonlyMap<string, T>;
  /** Personnes pas encore lues; null : rien n'est encore arrivé. */
  attendus: ReadonlySet<string> | null;
  /** Personnes dont une lecture a échoué. */
  rates: ReadonlySet<string>;
  /** Nombre de lectures échouées. */
  echecs: number;
  chargement: boolean;
  /** Seulement après un échec. */
  reessayer: () => void;
}

interface Resultat<T> extends Pick<Progressions<T>, "lus" | "rates" | "echecs"> {
  /** Demande à laquelle ces résultats répondent. */
  signature: string;
  attendus: ReadonlySet<string>;
}

const AUCUN: ReadonlySet<string> = new Set();
const VIDE: ReadonlyMap<string, unknown> = new Map();
const uidDe = (ecoute: string): string => ecoute.split("/")[0];

/**
 * Questionnaires et traces de plusieurs personnes, en temps réel. `signature` : écoutes séparées par des virgules,
 * « uid/type/id » (un seul document) ou « uid/type » (tous : reprend dans le cache, seuls les documents changés sont
 * facturés); vide : rien à lire. `lire` (fonction constante) analyse le JSON d'une sauvegarde.
 */
export function useProgressions<T>(signature: string, lire: (donnees: string | null, type: TypeEcoute) => T): Progressions<T> {
  const [jeton, setJeton] = useState(0);
  const [resultat, setResultat] = useState<Resultat<T> | null>(null);

  useEffect(() => {
    if (!signature) return undefined;
    const ecoutes = signature.split(",");
    const lus = new Map<string, T>();
    const enAttente = new Set(ecoutes);
    const rates = new Set<string>();
    const arrets = new Map<string, () => void>();
    const refusees = new Set<string>();
    let fini = false;
    let affichage: ReturnType<typeof setTimeout> | undefined;
    let essai: ReturnType<typeof setTimeout> | undefined;
    let delai = ESSAI_MIN;

    const afficher = () => {
      affichage ??= setTimeout(() => {
        affichage = undefined;
        setResultat({ signature, lus: new Map(lus), attendus: new Set([...enAttente].map(uidDe)), rates: new Set([...rates].map(uidDe)), echecs: rates.size });
      }, REGROUPER);
    };
    const recu = (ecoute: string) => {
      enAttente.delete(ecoute);
      rates.delete(ecoute);
      afficher();
    };

    function planifier() {
      if (!essai && refusees.size && !document.hidden) essai = setTimeout(reprendre, delai);
    }
    /** Première activité d'une personne depuis l'ouverture : sa fiche existe maintenant, l'écoute est acceptée. */
    function reprendre() {
      clearTimeout(essai);
      essai = undefined;
      delai = Math.min(delai * 2, ESSAI_MAX);
      const liste = [...refusees];
      refusees.clear();
      liste.forEach(ecouter);
    }
    const visibilite = () => {
      if (document.hidden) {
        clearTimeout(essai);
        essai = undefined;
      } else {
        delai = ESSAI_MIN;
        planifier();
      }
    };

    let services: Awaited<ReturnType<typeof chargerServices>> | null = null;
    function ecouter(ecoute: string) {
      if (!services || fini) return;
      const [uid, type, id] = ecoute.split("/") as [string, TypeEcoute, string | undefined];
      const erreur = (e: unknown) => {
        if (fini) return;
        arrets.delete(ecoute);
        // Attendu : connecté·e au site, mais sans fiche de progression (rien fait) : lecture refusée par les règles.
        if (codeDe(e) === "permission-denied") {
          refusees.add(ecoute);
          recu(ecoute);
          planifier();
          return;
        }
        if (rates.size === 0) signalerErreur("notions.questionnaires", e, { annonce: false });
        enAttente.delete(ecoute);
        rates.add(ecoute);
        afficher();
      };
      const arret = id
        ? services.ecouterProgression(
            uid,
            type,
            id,
            (donnees) => {
              if (fini) return;
              lus.set(ecoute, lire(donnees, type));
              recu(ecoute);
            },
            erreur,
          )
        : services.ecouterProgressions(
            uid,
            type,
            (tous) => {
              if (fini) return;
              for (const cle of [...lus.keys()]) if (cle.startsWith(`${ecoute}/`)) lus.delete(cle);
              for (const [idDoc, donnees] of tous) lus.set(`${ecoute}/${idDoc}`, lire(donnees, type));
              recu(ecoute);
            },
            erreur,
          );
      arrets.set(ecoute, arret);
    }

    chargerServices().then(
      (s) => {
        services = s;
        ecoutes.forEach(ecouter);
      },
      (e) => {
        if (fini) return;
        signalerErreur("notions.questionnaires", e, { annonce: false });
        enAttente.clear();
        ecoutes.forEach((x) => rates.add(x));
        afficher();
      },
    );
    document.addEventListener("visibilitychange", visibilite);
    return () => {
      fini = true;
      clearTimeout(affichage);
      clearTimeout(essai);
      document.removeEventListener("visibilitychange", visibilite);
      arrets.forEach((arret) => arret());
    };
  }, [signature, jeton, lire]);

  const reessayer = useCallback(() => {
    setResultat(null);
    setJeton((j) => j + 1);
  }, []);
  const actuel = resultat?.signature === signature ? resultat : null;
  return {
    lus: actuel?.lus ?? (VIDE as ReadonlyMap<string, T>),
    attendus: signature === "" ? AUCUN : (actuel?.attendus ?? null),
    rates: actuel?.rates ?? AUCUN,
    echecs: actuel?.echecs ?? 0,
    chargement: signature !== "" && (!actuel || actuel.attendus.size > 0),
    reessayer,
  };
}

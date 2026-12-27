import { useCallback, useEffect, useMemo, useState } from "react";
import { chargerServices } from "../Compte/CompteContext";
import { codeDe, signalerErreur } from "../Erreurs/signalerErreur";
import type { EtudiantSuivi } from "../Exercices/groupe";
import { cleQuestionnaire, type Maitrises } from "./carte";
import { aUnQuestionnaire, idQuestionnaire } from "./sources";

/** Au-delà, une écoute de tous les questionnaires de la personne, au lieu d'une par rencontre : une centaine d'écoutes au plus. */
const RENCONTRES_SEPAREES = 2;
/** Les réponses arrivées presque ensemble sont affichées d'un coup. */
const REGROUPER = 100;
/** Lecture refusée (personne n'ayant encore rien fait) : nouvel essai après 1 min, puis de plus en plus tard. */
const ESSAI_MIN = 60 * 1000;
const ESSAI_MAX = 10 * 60 * 1000;

export function lireMaitrise(donnees: string | null): Record<string, boolean> {
  try {
    const m = donnees ? (JSON.parse(donnees) as { maitrise?: unknown }).maitrise : null;
    return m && typeof m === "object" ? (m as Record<string, boolean>) : {};
  } catch {
    return {}; // sauvegarde illisible : comme jamais répondu (le site de l'étudiant fait de même)
  }
}

/** Résultat (%) de la dernière tentative complète; undefined : aucune. */
export function derniereComplete(donnees: string | null): number | undefined {
  try {
    const h = donnees ? (JSON.parse(donnees) as { historique?: { bonnes: number; total: number; partielle?: boolean }[] }).historique : null;
    const t = Array.isArray(h) ? h.filter((x) => !x.partielle && x.total > 0).at(-1) : undefined;
    return t && (100 * t.bonnes) / t.total;
  } catch {
    return undefined;
  }
}

interface Lu {
  maitrise: Record<string, boolean>;
  complete?: number;
}
interface Resultat {
  /** Demande à laquelle ces résultats répondent. */
  signature: string;
  lus: ReadonlyMap<string, Lu>;
  /** Tout le monde a répondu au moins une fois. */
  complet: boolean;
  /** Personnes (uid) dont on attend encore une réponse. */
  attendus: ReadonlySet<string>;
  echecs: number;
}

const AUCUN: ReadonlySet<string> = new Set();

const luDe = (donnees: string | null): Lu => ({ maitrise: lireMaitrise(donnees), complete: derniereComplete(donnees) });

/**
 * Résultats des questionnaires de ces étudiant·es, pour ces rencontres, en temps réel. En revenant sur la page, l'écoute
 * reprend dans le cache de Firestore : moins de 30 minutes après, seuls les questionnaires changés sont facturés. Un échec
 * n'empêche pas d'afficher les autres. `reessayer` : seulement après un échec.
 */
export function useQuestionnaires(
  etudiants: readonly EtudiantSuivi[],
  rencontres: readonly number[],
  actif: boolean,
): { /** Personnes pas encore lues; null : rien n'est encore arrivé. */ attendus: ReadonlySet<string> | null; maitrises: Maitrises; tentatives: ReadonlyMap<string, number>; chargement: boolean; echecs: number; reessayer: () => void } {
  // « uid,uid|4,5 » : l'écoute ne recommence que si les personnes ou les rencontres changent, pas à chaque exercice corrigé.
  const signature = useMemo(() => {
    const uids = actif ? etudiants.flatMap((e) => (e.uid ? [e.uid] : [])).sort() : [];
    const avec = rencontres.filter(aUnQuestionnaire);
    return uids.length && avec.length ? `${uids.join(",")}|${avec.join(",")}` : "";
  }, [etudiants, rencontres, actif]);
  const [jeton, setJeton] = useState(0);
  const [resultat, setResultat] = useState<Resultat | null>(null);

  useEffect(() => {
    if (!signature) return undefined;
    const [uids, avec] = signature.split("|").map((x) => x.split(","));
    const parId = new Map(avec.map((r) => [idQuestionnaire(Number(r)), Number(r)]));
    const separees = avec.length <= RENCONTRES_SEPAREES;
    // Une écoute = « uid » (tous ses questionnaires) ou « uid/r05 ».
    const ecoutes = separees ? uids.flatMap((u) => [...parId.keys()].map((id) => `${u}/${id}`)) : uids;
    const lus = new Map<string, Lu>();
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
        setResultat({ signature, lus: new Map(lus), complet: enAttente.size === 0, attendus: new Set([...enAttente].map((x) => x.split("/")[0])), echecs: rates.size });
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
      const [uid, id] = ecoute.split("/");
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
            "questionnaires",
            id,
            (donnees) => {
              if (fini) return;
              lus.set(cleQuestionnaire(uid, parId.get(id) as number), luDe(donnees));
              recu(ecoute);
            },
            erreur,
          )
        : services.ecouterQuestionnaires(
            uid,
            (tous) => {
              if (fini) return;
              for (const [idQ, r] of parId) lus.set(cleQuestionnaire(uid, r), luDe(tous.get(idQ) ?? null));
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
  }, [signature, jeton]);

  const actuel = resultat?.signature === signature ? resultat : null;
  const lus = actuel?.lus;
  const { maitrises, tentatives } = useMemo(() => {
    const m = new Map<string, Record<string, boolean>>();
    const t = new Map<string, number>();
    for (const [cle, lu] of lus ?? []) {
      m.set(cle, lu.maitrise);
      if (lu.complete !== undefined) t.set(cle, lu.complete);
    }
    return { maitrises: m, tentatives: t };
  }, [lus]);

  const reessayer = useCallback(() => {
    setResultat(null);
    setJeton((j) => j + 1);
  }, []);
  return { attendus: signature === "" ? AUCUN : (actuel?.attendus ?? null), maitrises, tentatives, chargement: signature !== "" && !actuel?.complet, echecs: actuel?.echecs ?? 0, reessayer };
}

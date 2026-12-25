import { useCallback, useEffect, useMemo, useState } from "react";
import { chargerServices } from "../Compte/CompteContext";
import { codeDe, signalerErreur } from "../Erreurs/signalerErreur";
import type { EtudiantSuivi } from "../Exercices/groupe";
import { cleQuestionnaire, type Maitrises } from "./carte";
import { aUnQuestionnaire, idQuestionnaire } from "./sources";

/** Lectures en parallèle. */
const PARALLELE = 8;
/** Un questionnaire lu depuis moins de 10 minutes n'est pas relu en changeant de rencontre ou de groupe. */
const DUREE = 10 * 60 * 1000;

/** En mémoire seulement, par personne connectée : rien n'est gardé sur le poste. */
const memoire = new Map<string, { le: number; maitrise: Record<string, boolean>; complete?: number }>();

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

/**
 * Résultats des questionnaires des étudiant·es, pour ces rencontres : un document lu par étudiant·e et par rencontre, à la
 * demande (pas de temps réel). Un échec n'empêche pas d'afficher les autres.
 */
export function useQuestionnaires(
  prof: string,
  etudiants: readonly EtudiantSuivi[],
  rencontres: readonly number[],
  actif: boolean,
  /** Âge maximal (ms) d'un questionnaire déjà lu; 0 : toujours relu à l'ouverture de la page. */
  duree = DUREE,
): { maitrises: Maitrises; tentatives: ReadonlyMap<string, number>; chargement: boolean; echecs: number; actualiser: () => void } {
  const demande = useMemo(
    () => (actif ? etudiants.flatMap((e) => (e.uid ? rencontres.filter(aUnQuestionnaire).map((r) => cleQuestionnaire(e.uid as string, r)) : [])) : []),
    [etudiants, rencontres, actif],
  );
  const signature = demande.join(",");
  const [version, setVersion] = useState(0);
  const [jeton, setJeton] = useState(0);
  const [chargement, setChargement] = useState(false);
  const [echecs, setEchecs] = useState(0);

  useEffect(() => {
    const cles = signature ? signature.split(",") : [];
    const manquantes = cles.filter((c) => Date.now() - (memoire.get(`${prof}/${c}`)?.le ?? 0) >= duree);
    setEchecs(0);
    if (manquantes.length === 0) {
      setChargement(false);
      return undefined;
    }
    let annule = false;
    setChargement(true);
    void (async () => {
      let rates = 0;
      let premiere: unknown = null;
      try {
        const s = await chargerServices();
        for (let i = 0; i < manquantes.length && !annule; i += PARALLELE) {
          await Promise.all(
            manquantes.slice(i, i + PARALLELE).map(async (c) => {
              const [uid, r] = c.split("/");
              try {
                const donnees = await s.lireProgression(uid, "questionnaires", idQuestionnaire(Number(r)));
                memoire.set(`${prof}/${c}`, { le: Date.now(), maitrise: lireMaitrise(donnees), complete: derniereComplete(donnees) });
              } catch (erreur) {
                // Attendu : connecté·e au site, mais sans fiche de progression (rien fait) : lecture refusée par les règles.
                if (codeDe(erreur) === "permission-denied") {
                  memoire.set(`${prof}/${c}`, { le: Date.now(), maitrise: {} });
                  return;
                }
                rates += 1;
                premiere ??= erreur;
              }
            }),
          );
        }
      } catch (erreur) {
        rates = manquantes.length;
        premiere = erreur;
      }
      if (premiere) signalerErreur("notions.questionnaires", premiere, { annonce: false });
      if (annule) return;
      setEchecs(rates);
      setChargement(false);
      setVersion((v) => v + 1);
    })();
    return () => {
      annule = true;
    };
  }, [signature, prof, jeton, duree]);

  const { maitrises, tentatives } = useMemo(() => {
    const m = new Map<string, Record<string, boolean>>();
    const t = new Map<string, number>();
    for (const c of signature ? signature.split(",") : []) {
      const lu = memoire.get(`${prof}/${c}`);
      if (lu) m.set(c, lu.maitrise);
      if (lu?.complete !== undefined) t.set(c, lu.complete);
    }
    return { maitrises: m, tentatives: t };
    // `version` : la mémoire a changé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, prof, version]);

  const actualiser = useCallback(() => {
    for (const c of signature.split(",")) memoire.delete(`${prof}/${c}`);
    setJeton((j) => j + 1);
  }, [signature, prof]);
  return { maitrises, tentatives, chargement, echecs, actualiser };
}

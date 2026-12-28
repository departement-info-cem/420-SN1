import React, { type JSX, useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import CarteRetroaction from "./CarteRetroaction";
import Chronologie, { PERIODE_JOURS } from "./Chronologie";
import { FiltreListe } from "./Filtres";
import Groupe, { BoutonsTri, couleurMoyenne } from "./Groupe";
import { Etoiles, Fleche } from "./Icones";
import {
  JOUR,
  exporterCsv,
  grouper,
  moyenne,
  trier,
  type Retroaction,
  type TriGroupes,
  type TriRetroactions,
} from "./donnees";
import styles from "./styles.module.css";
import { premierDuMois } from "../../utils/premierDuMois";

/** Préférence d'affichage gardée dans le navigateur (aucune donnée des rétroactions). */
function usePreference<T>(cle: string, defaut: T): [T, (valeur: T) => void] {
  const nom = `sn1-retroactions-${cle}`;
  const [valeur, setValeur] = useState<T>(() => {
    try {
      const brut = window.localStorage.getItem(nom);
      return brut !== null ? (JSON.parse(brut) as T) : defaut;
    } catch {
      return defaut;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(nom, JSON.stringify(valeur));
    } catch {
      // Stockage indisponible : la préférence durera le temps de la visite.
    }
  }, [nom, valeur]);
  return [valeur, setValeur];
}

type Vue = "parSondage" | "parPage" | "liste";

const VUES: { cle: Vue; libelle: string }[] = [
  { cle: "parSondage", libelle: "Par sondage" },
  { cle: "parPage", libelle: "Par page" },
  { cle: "liste", libelle: "Rétroactions" },
];

const PREREGLAGES = [7, 30, 60, 90];

const parNom = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true });

/**
 * Sélection d'un filtre à cases : on garde les éléments décochés (exclus), pour que les nouvelles pages et les
 * nouveaux sondages soient retenus d'office. Rien de coché, comme tout coché : pas de filtre.
 */
function retenus(options: string[], exclus: string[]): string[] {
  return options.filter((o) => !exclus.includes(o));
}
function filtreActif(options: string[], exclus: string[]): boolean {
  const n = retenus(options, exclus).length;
  return n > 0 && n < options.length;
}

/** Visionneuse des rétroactions des pages du cours (ancienne application visionneuse-retroactions-sn1). */
export default function Visionneuse({
  retroactions,
  synchro,
  actualiser,
}: {
  retroactions: Retroaction[];
  synchro: number | null;
  /** Resynchronisation complète depuis Firestore (vide la copie locale puis relit tout). */
  actualiser?: () => void;
}): JSX.Element {
  // Axe de la chronologie : jusqu'à l'ouverture de la page, depuis la plus ancienne rétroaction (90 jours au moins),
  // pour que « Tout » couvre vraiment toutes les rétroactions (et corresponde au résumé du composant <Feedback />).
  const [maintenant] = useState(() => Date.now());
  const [origine] = useState(() => {
    const dates = retroactions.map((r) => new Date(r.submittedAt).getTime()).filter(Number.isFinite);
    if (!dates.length) return maintenant - PERIODE_JOURS * JOUR;
    const debutJour = new Date(Math.min(...dates));
    debutJour.setHours(0, 0, 0, 0);
    return Math.min(maintenant - PERIODE_JOURS * JOUR, debutJour.getTime());
  });
  const [debut, setDebut] = useState(maintenant - 30 * JOUR);
  const [fin, setFin] = useState(maintenant);
  const changerPeriode = useCallback((d: number, f: number) => {
    setDebut(d);
    setFin(f);
  }, []);

  const [chronologieOuverte, setChronologieOuverte] = usePreference("chronologie", true);
  const [vue, setVue] = usePreference<Vue>("vue", "parSondage");
  const [triGroupes, setTriGroupes] = usePreference<TriGroupes>("tri-groupes", "alpha");
  const [triListe, setTriListe] = usePreference<TriRetroactions>("tri-liste", "recent");
  const [pagesExclues, setPagesExclues] = usePreference<string[]>("pages-exclues", []);
  const [sondagesExclus, setSondagesExclus] = usePreference<string[]>("sondages-exclus", []);
  const [notes, setNotes] = useState<number[]>([]);
  const [recherche, setRecherche] = useState("");
  const [survol, setSurvol] = useState<string | null>(null);
  const [ouverts, setOuverts] = useState<Set<string>>(new Set());

  // Pages qui ont des rétroactions (une seule liste : toutes viennent du site du cours)
  const pages = useMemo(
    () => [...new Set(retroactions.map((r) => r.page).filter(Boolean))].sort(parNom),
    [retroactions],
  );
  const filtrePages = filtreActif(pages, pagesExclues);

  // Sondages des pages retenues
  const sondages = useMemo(() => {
    const source = filtrePages ? retroactions.filter((r) => !pagesExclues.includes(r.page)) : retroactions;
    return [...new Set(source.map((r) => r.surveyId).filter(Boolean))].sort(parNom);
  }, [retroactions, filtrePages, pagesExclues]);
  const filtreSondages = filtreActif(sondages, sondagesExclus);

  // Arrivée depuis le résumé d'un composant <Feedback /> (/mon-espace/retroactions?sondage=…) : seulement ce sondage,
  // sur toute la chronologie, avec son groupe ouvert.
  const [sondageDemande, setSondageDemande] = useState(() =>
    new URLSearchParams(window.location.search).get("sondage"),
  );
  useEffect(() => {
    if (!sondageDemande || !retroactions.some((r) => r.surveyId === sondageDemande)) return;
    const tous = [...new Set(retroactions.map((r) => r.surveyId).filter(Boolean))];
    setPagesExclues([]);
    setSondagesExclus(tous.filter((s) => s !== sondageDemande));
    setVue("parSondage");
    setOuverts(new Set([`parSondage|${sondageDemande}`]));
    changerPeriode(origine, maintenant);
    setSondageDemande(null);
  }, [sondageDemande, retroactions, setPagesExclues, setSondagesExclus, setVue, changerPeriode, origine, maintenant]);

  // Filtres sauf la période (la chronologie montre tout, en voilant ce qui est hors période)
  const filtrees = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return retroactions.filter((r) => {
      if (notes.length && !notes.includes(r.rating)) return false;
      if (q && ![r.comment, r.note, r.identifiant, r.auteur].some((t) => t.toLowerCase().includes(q))) return false;
      if (filtrePages && pagesExclues.includes(r.page)) return false;
      if (filtreSondages && sondagesExclus.includes(r.surveyId)) return false;
      return true;
    });
  }, [retroactions, notes, recherche, filtrePages, pagesExclues, filtreSondages, sondagesExclus]);

  const dansPeriode = useMemo(
    () =>
      filtrees.filter((r) => {
        const ts = new Date(r.submittedAt).getTime();
        return ts >= debut && ts <= fin;
      }),
    [filtrees, debut, fin],
  );

  const groupes = useMemo(
    () =>
      vue === "liste" ? [] : grouper(dansPeriode, vue === "parPage" ? (r) => r.page : (r) => r.surveyId, triGroupes),
    [dansPeriode, vue, triGroupes],
  );
  const liste = useMemo(() => (vue === "liste" ? trier(dansPeriode, triListe) : []), [dansPeriode, vue, triListe]);

  const basculer = (cle: string) =>
    setOuverts((precedent) => {
      const suivant = new Set(precedent);
      if (suivant.has(cle)) suivant.delete(cle);
      else suivant.add(cle);
      return suivant;
    });

  const moy = moyenne(dansPeriode);
  const commentees = dansPeriode.filter((r) => r.comment).length;
  const survolee = survol ? retroactions.find((r) => r.id === survol) : null;
  const jours = Math.round((fin - debut) / JOUR);
  const finAujourdhui = Math.abs(fin - maintenant) < JOUR;
  const debutOrigine = Math.abs(debut - origine) < JOUR;
  const alpha = triGroupes === "alpha" || triGroupes === "alphaDesc";

  return (
    <>
      <header className={styles.entete}>
        <h1 className={styles.titre}>
          <span aria-hidden="true">◈</span> Avis sur les pages
        </h1>
        <div className={styles.outils}>
          <div className={styles.groupeFiltres}>
            <span className={styles.libelleFiltres}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              Filtres
            </span>
            <span className={styles.separateur} />
            <label className={styles.recherche}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Chercher (commentaires, notes, courriels)…"
                aria-label="Rechercher"
              />
            </label>
            <span className={styles.separateur} />
            <FiltreListe
              libelle="🌐 Pages"
              options={pages}
              mono
              retenus={retenus(pages, pagesExclues)}
              onChange={(choix) => setPagesExclues(pages.filter((p) => !choix.includes(p)))}
            />
            <FiltreListe
              libelle="📋 Sondages"
              options={sondages}
              retenus={retenus(sondages, sondagesExclus)}
              onChange={(choix) => setSondagesExclus(sondages.filter((s) => !choix.includes(s)))}
            />
          </div>
          <button
            type="button"
            className={styles.boutonOutil}
            onClick={() => exporterCsv(dansPeriode)}
            title="Exporter les rétroactions affichées (période et filtres) en CSV"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
            </svg>
            .csv
          </button>
          {actualiser && (
            <button
              type="button"
              className={styles.boutonOutil}
              onClick={actualiser}
              title="Relire toutes les rétroactions depuis Firestore (les nouvelles rétroactions des autres appareils n'apparaissent qu'après une resynchronisation complète)"
            >
              ⟳ Actualiser
            </button>
          )}
          {synchro && (
            <span className={styles.synchro} title={`Mis à jour le ${new Date(synchro).toLocaleString("fr-CA")}`}>
              ⟳ {new Date(synchro).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      </header>

      <div className={styles.carte}>
        <div className={styles.carteEntete}>
          <div>
            <span className={styles.periode}>
              Du {premierDuMois(new Date(debut).toLocaleDateString("fr-CA", { day: "numeric", month: "long" }))} au{" "}
              {premierDuMois(new Date(fin).toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" }))}
            </span>
            <span className={styles.resume}>
              {jours} jours · {dansPeriode.length} rétroactions · note moyenne{" "}
              <strong style={{ color: couleurMoyenne(moy) }}>{moy.toFixed(2)}</strong>
            </span>
          </div>
          <div className={styles.reglages}>
            <span className={styles.etiquette}>Préréglages</span>
            <div className={styles.segments}>
              {PREREGLAGES.map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => changerPeriode(maintenant - j * JOUR, maintenant)}
                  className={clsx(
                    styles.segment,
                    finAujourdhui && !debutOrigine && Math.abs(jours - j) < 1 && styles.segmentActif,
                  )}
                >
                  {j} j
                </button>
              ))}
              <button
                type="button"
                onClick={() => changerPeriode(origine, maintenant)}
                className={clsx(styles.segment, finAujourdhui && debutOrigine && styles.segmentActif)}
              >
                Tout
              </button>
            </div>
            <button
              type="button"
              className={styles.replier}
              onClick={() => setChronologieOuverte(!chronologieOuverte)}
              title={chronologieOuverte ? "Réduire" : "Afficher le graphique"}
              aria-expanded={chronologieOuverte}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ transition: "transform .2s", transform: chronologieOuverte ? "none" : "rotate(180deg)" }}
              >
                <path d="M2 8 L6 4 L10 8" />
              </svg>
            </button>
          </div>
        </div>
        {chronologieOuverte && (
          <>
            <p className={styles.aide}>Déplace les poignées pour choisir la période affichée.</p>
            <Chronologie
              debut={debut}
              fin={fin}
              changerPeriode={changerPeriode}
              items={filtrees}
              survol={survol}
              setSurvol={setSurvol}
              origine={origine}
              maintenant={maintenant}
            />
            {survolee && (
              <div className={styles.infobulle}>
                {survolee.surveyId && <div className={styles.sondage}>{survolee.surveyId}</div>}
                <div className={styles.ligne}>
                  <Etoiles note={survolee.rating} />
                  <span className={styles.chemin}>
                    {survolee.page}
                    {survolee.queryString}
                  </span>
                  <span className={styles.date}>
                    · {new Date(survolee.submittedAt).toLocaleDateString("fr-CA", { day: "2-digit", month: "short" })}
                  </span>
                </div>
                {survolee.comment || <em className={styles.sansCommentaire}>aucun commentaire</em>}
              </div>
            )}
          </>
        )}
      </div>

      <div className={styles.barre}>
        <div className={styles.champ}>
          <span className={styles.etiquette}>NOTE</span>
          <div className={styles.segments}>
            {[1, 2, 3, 4, 5].map((n) => {
              const actif = notes.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={actif}
                  title={`${n} étoile${n > 1 ? "s" : ""}`}
                  onClick={() => setNotes(actif ? notes.filter((x) => x !== n) : [...notes, n])}
                  className={clsx(styles.segmentNote, actif && styles.segmentNoteActif)}
                  style={actif ? { background: `var(--r${n})` } : undefined}
                >
                  {n}★
                </button>
              );
            })}
          </div>
        </div>
        <span className={styles.separateur} />
        <label className={styles.champ}>
          <span className={styles.etiquette}>Vue</span>
          <select className={styles.choix} value={vue} onChange={(e) => setVue(e.target.value as Vue)}>
            {VUES.map((v) => (
              <option key={v.cle} value={v.cle}>
                {v.libelle}
              </option>
            ))}
          </select>
        </label>
        <span className={styles.separateur} />
        <div className={styles.champ}>
          <span className={styles.etiquette}>{vue === "liste" ? "Tri" : "Ordre"}</span>
          {vue === "liste" ? (
            <BoutonsTri tri={triListe} onChange={setTriListe} />
          ) : (
            <>
              <button
                type="button"
                className={clsx(styles.puce, alpha && styles.puceActive)}
                onClick={() => setTriGroupes(triGroupes === "alpha" ? "alphaDesc" : "alpha")}
              >
                <Fleche haut={triGroupes !== "alphaDesc"} />
                {triGroupes === "alphaDesc" ? "Z→A" : "A→Z"}
              </button>
              <button
                type="button"
                className={clsx(styles.puce, !alpha && styles.puceActive)}
                onClick={() => setTriGroupes(triGroupes === "ratingAsc" ? "ratingDesc" : "ratingAsc")}
              >
                <Fleche haut={triGroupes !== "ratingDesc"} />
                Note
              </button>
            </>
          )}
        </div>
        <span className={styles.separateur} />
        <span className={styles.etiquette}>
          {vue === "liste"
            ? `${liste.length} rétroactions`
            : `${groupes.length} ${vue === "parPage" ? "pages" : "sondages"}`}
        </span>
        <span className={styles.commentes}>
          {commentees} commentées ({Math.round((commentees / dansPeriode.length) * 100 || 0)} %)
        </span>
      </div>

      <div>
        {vue === "liste"
          ? liste.map((r) => <CarteRetroaction key={r.id} r={r} recherche={recherche.trim()} avecPage />)
          : groupes.map((g) => {
              const cle = `${vue}|${g.cle}`;
              return (
                <Groupe
                  key={cle}
                  groupe={g}
                  ouvert={ouverts.has(cle)}
                  basculer={() => basculer(cle)}
                  recherche={recherche.trim()}
                />
              );
            })}
        {!dansPeriode.length && (
          <div className={styles.vide}>
            <strong>Aucune rétroaction dans cette période.</strong>
            Ajuste les poignées de la chronologie ou les filtres.
          </div>
        )}
      </div>
    </>
  );
}

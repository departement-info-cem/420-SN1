import React, { useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useCompte } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { useAideMemoire } from "../AideMemoire/AideMemoireContext";
import { IconeStatut } from "../Exercices/IconeStatut";
import ex from "../Exercices/Exercices.module.css";
import { useExercices } from "../Exercices/ExercicesContext";
import { formaterDateLongue } from "../MonGroupe/monGroupe";
import { lienQuestionnaire, type MesNotions } from "../Notions/mesNotions";
import { aUnQuestionnaire, questionnaireDe, tracesDe } from "../Notions/sources";
import { useSauvegardes } from "../Progression/useSauvegardes";
import type { TraceExercice } from "../TraceInteractive/types";
import type { Questionnaire } from "../ValidationConnaissances/types";
import { delai, etapeQuestionnaire, etapesDevoirs, etapeTrace, lienRencontre, remisesAVenir, titreAFaire, titreRencontre, type Etape, type Seance } from "./accueil";
import { LIEN_NOTIONS } from "./liens";
import { useAClasser } from "./useAClasser";
import { useCoches } from "./useCoches";
import styles from "./Accueil.module.css";

interface Contenu {
  rencontre: number;
  questionnaire: Questionnaire;
  traces: TraceExercice[];
}

/** Questionnaire et traces de la rencontre, avec l'avancement de l'étudiant·e. null : en lecture; [] : rien à préparer. */
function useEtapesRencontre(rencontre: number): { etapes: Etape[] | null; echec: boolean; reessayer: () => void } {
  const { uid } = useCompte();
  const attendu = aUnQuestionnaire(rencontre);
  const [charge, setCharge] = useState<Contenu | null>(null);
  const [erreur, setErreur] = useState(false);
  const [jeton, setJeton] = useState(0);

  useEffect(() => {
    if (!attendu) return undefined;
    let annule = false;
    setErreur(false);
    Promise.all([questionnaireDe(rencontre), tracesDe(rencontre)]).then(
      ([questionnaire, traces]) => !annule && questionnaire && setCharge({ rencontre, questionnaire, traces }),
      (e) => {
        signalerErreur("espace.rencontre", e, { annonce: false });
        if (!annule) setErreur(true);
      },
    );
    return () => {
      annule = true;
    };
  }, [rencontre, attendu, jeton]);

  const contenu = charge?.rencontre === rencontre ? charge : null;
  const cles = useMemo(() => (contenu ? [`questionnaires/${contenu.questionnaire.id}`, ...contenu.traces.map((t) => `traces/${t.id}`)] : []), [contenu]);
  const { lues, chargement, echecs, reessayer } = useSauvegardes(uid, cles, !!contenu);
  const etapes = useMemo(() => {
    if (!attendu) return [];
    if (!contenu || chargement) return null;
    // Avancement illisible : l'étape reste offerte, sans prétendre qu'elle n'est pas commencée.
    const verifier = (e: Etape): Etape => (lues.has(e.cle) ? e : { ...e, detail: "Avancement non disponible", action: "Ouvrir" });
    const { questionnaire: q, traces } = contenu;
    return [
      verifier(etapeQuestionnaire(q, lues.get(`questionnaires/${q.id}`) ?? null, rencontre, lienQuestionnaire(rencontre))),
      ...traces.map((t) => verifier(etapeTrace(t, lues.get(`traces/${t.id}`) ?? null, `${lienRencontre(rencontre)}#trace-${t.id}`))),
    ];
  }, [attendu, contenu, chargement, lues, rencontre]);
  return {
    etapes,
    echec: erreur || echecs > 0,
    reessayer: () => {
      setJeton((j) => j + 1);
      reessayer();
    },
  };
}

/** Carte principale de l'accueil : ce qu'il faut avoir fait avant le prochain cours. */
export default function AFaire({ seance, seances, aujourdhui, notions }: { seance: Seance; seances: readonly Seance[]; aujourdhui: string; notions: MesNotions | null }): JSX.Element {
  const { rencontre, date } = seance;
  const { etapes, echec, reessayer } = useEtapesRencontre(rencontre);
  const { pret, nombre } = useAideMemoire();
  const aClasser = useAClasser();
  const { exercices } = useExercices();
  const { uid } = useCompte();
  const { coches, basculer } = useCoches(uid);
  const aRevoir = notions?.aRevoir.length ?? 0;

  const remises = date
    ? remisesAVenir(seances, aujourdhui, date).map((r): Etape => ({ cle: r.nom, titre: `Remettre : ${r.nom}`, fait: false, detail: `Le ${formaterDateLongue(r.date)}, avant minuit`, action: "Ouvrir l'énoncé", vers: r.lien }))
    : [];
  const revision: Etape[] =
    seance.type === "examen"
      ? [
          {
            cle: "notions",
            titre: "Revoir mes notions",
            fait: false,
            detail: !notions ? "Voir par où commencer" : aRevoir > 0 ? `${aRevoir} ${aRevoir > 1 ? "notions" : "notion"} à revoir` : notions.reussies.length > 0 ? "Rien à revoir pour l'instant" : "Aucun résultat pour l'instant",
            action: "Ouvrir",
            vers: LIEN_NOTIONS,
          },
          {
            cle: "aide",
            titre: "Mettre mon aide-mémoire en ordre",
            fait: pret && nombre > 0 && aClasser === 0,
            detail: !pret ? "La feuille que tu auras à l'examen" : nombre === 0 ? "Aucun bloc épinglé" : aClasser > 0 ? `${aClasser} ${aClasser > 1 ? "blocs" : "bloc"} à classer` : "Tous tes blocs sont classés",
            action: "Ouvrir",
            vers: "/aidememoire/mon-aide-memoire?mode=organiser",
          },
        ]
      : [];
  // TP remis plus tard : on lit l'énoncé avant de travailler dessus en classe.
  const enonce: Etape[] =
    seance.remise && !remises.some((r) => r.cle === seance.remise?.nom)
      ? [{ cle: "enonce", titre: `Lire l'énoncé : ${seance.remise.nom}`, fait: false, detail: seance.remise.date ? `À remettre le ${formaterDateLongue(seance.remise.date)}` : "Travail à remettre", action: "Ouvrir l'énoncé", vers: seance.remise.lien }]
      : [];
  const toutes = etapes && [...remises, ...etapes, ...etapesDevoirs(rencontre, exercices, coches), ...enonce, ...revision];
  const premiere = toutes?.find((e) => !e.fait)?.cle;

  return (
    <section className={clsx(styles.bloc, styles.principal)} aria-labelledby="h-a-faire" aria-busy={!toutes}>
      <div className={styles.enteteBloc}>
        <h2 id="h-a-faire">{titreAFaire(date, rencontre, aujourdhui)}</h2>
        {date && date > aujourdhui && <span className={styles.discret}>{delai(date, aujourdhui)}</span>}
      </div>
      <p>
        Rencontre {rencontre} : <Link to={lienRencontre(rencontre)}>{titreRencontre(rencontre)}</Link>.
        {aUnQuestionnaire(rencontre) && " Un contrôle noté (questions semblables au questionnaire et une trace) t'attend dès ton arrivée en classe."}
      </p>
      {!toutes && !echec && (
        <p className={styles.discret} role="status">
          Chargement de ton avancement…
        </p>
      )}
      {toutes?.length === 0 && <p className={styles.discret}>Rien de particulier à préparer. Ouvre la rencontre pour voir le contenu.</p>}
      {toutes && toutes.length > 0 && (
        <ol className={styles.etapes}>
          {toutes.map((e) => (
            <li key={e.cle}>
              <IconeStatut statut={e.fait ? "parfait" : "non-commence"} taille={22} />
              <div className={styles.etapeTexte}>
                <strong>
                  {e.titre}
                  {e.fait && <span className="sr-only"> (fait)</span>}
                </strong>
                <span className={styles.discret}>{e.detail}</span>
                {e.aCocher && (
                  <label className={styles.caseFait}>
                    <input type="checkbox" checked={e.fait} onChange={() => basculer(e.cle)} />
                    C'est fait<span className="sr-only"> : {e.titre}</span>
                  </label>
                )}
              </div>
              <Link className={clsx("button button--sm", e.cle === premiere ? "button--primary" : "button--secondary")} to={e.vers} aria-label={`${e.action} : ${e.titre}`}>
                {e.action}
              </Link>
            </li>
          ))}
        </ol>
      )}
      {echec && (
        <p className={styles.discret} role="alert">
          Une partie de ton avancement n'a pas pu être lue.{" "}
          <button type="button" className={ex.lien} onClick={reessayer}>
            Réessayer
          </button>
        </p>
      )}
    </section>
  );
}

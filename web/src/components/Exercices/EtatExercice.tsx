import React, { useState } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import LienConsentement from "../Consentement/LienConsentement";
import styles from "./Exercices.module.css";
import { BarreProgression, LegendeStatuts, TitrePourcent } from "./BarreProgression";
import Comparaison from "./Comparaison";
import {
  aReprendre,
  compter,
  dateLisible,
  estRevise,
  exercicesDeRencontre,
  iagAutoriseDe,
  LIBELLES,
  libelleExecution,
  lectureNotions,
  nouvelleVersionEnCorrection,
  nouvellesVersions,
  texteNouvellesVersions,
  peutComparer,
  peutVoirErreurs,
  remarqueVisible,
  statutDe,
} from "./calculs";
import { useExercices } from "./ExercicesContext";
import type { EtatAffiche, Statut } from "./types";

export const CLASSE_BADGE: Record<Statut, string> = {
  parfait: styles.badgeParfait,
  "a-ameliorer": styles.badgeAmeliorer,
  erreur: styles.badgeErreur,
  "en-correction": styles.badgeCorrection,
  remis: styles.badgeRemis,
  "non-commence": styles.badgeNeutre,
};
export const SYMBOLE: Record<Statut, string> = {
  parfait: "✓",
  "a-ameliorer": "!",
  erreur: "✕",
  "en-correction": "⏳",
  remis: "↥",
  "non-commence": "○",
};

const LIBELLE_NOTION: Record<EtatAffiche, string> = {
  acquise: "acquise",
  "a-revoir": "à revoir",
  "non-demontree": "non démontrée",
  "a-venir": "à venir",
};
const CLASSE_NOTION: Record<EtatAffiche, string> = {
  acquise: styles.notionAcquise,
  "a-revoir": styles.notionRevoir,
  "non-demontree": styles.notionNonDemontree,
  "a-venir": styles.notionAVenir,
};
const SYMBOLE_NOTION: Record<EtatAffiche, string> = { acquise: "✓", "a-revoir": "↻", "non-demontree": "–", "a-venir": "·" };

/** Vrai si l'état affiché au-dessus de l'exercice montre déjà ses notions (rétroaction IAG acceptée). */
export function useNotionsEnHaut(exerciceId: string): boolean {
  const { actif, erreur, catalogue, iag } = useExercices();
  return actif && !erreur && iag && (catalogue.find((e) => e.id === exerciceId)?.notions.length ?? 0) > 0;
}

/**
 * Écran 2 — état d'un exercice de la page de rencontre (affiché au-dessus du bloc « Exercice - … ») :
 * statut, notions (si rétroaction IAG acceptée), remarque validée, lien vers la comparaison (écran 3).
 * Sur le premier exercice de la page, résumé de la rencontre avec sa barre de progression et les exercices à reprendre.
 * Rien n'est affiché pour une personne non connectée ou qui n'est pas étudiante.
 */
export default function EtatExercice({ exerciceId }: { exerciceId: string }): JSX.Element | null {
  const { actif, chargement, erreur, catalogue, exercices, iag, consentement } = useExercices();
  const notionsEnHaut = useNotionsEnHaut(exerciceId);
  const [comparaison, setComparaison] = useState(false);

  const exo = catalogue.find((e) => e.id === exerciceId);
  if (!actif || !exo || erreur) return null;

  // Un refus (ou un retrait) du consentement masque tout statut IAG : l'exercice est alors « remis ».
  const iagAutorise = iagAutoriseDe(consentement);
  const doc = exercices.get(exerciceId);
  const statut = statutDe(doc, iagAutorise);
  const notions = lectureNotions(exo, doc);
  const remarque = iag ? remarqueVisible(doc) : null;
  // Solution possible seulement pour « parfait » et « à améliorer » (statuts IAG, donc avec consentement).
  const comparable = peutComparer(doc, iagAutorise);
  // « En erreur » : la même fenêtre, sans la solution possible.
  const erreurs = peutVoirErreurs(doc, iag);
  const execution = libelleExecution(doc);
  const remisLe = dateLisible(doc?.retroactionLe ?? 0);

  const deLaRencontre = exercicesDeRencontre(catalogue, exo.rencontre);
  const premier = deLaRencontre[0]?.id === exerciceId;
  const comptes = compter(deLaRencontre, exercices, iagAutorise);
  const enCours = nouvellesVersions(deLaRencontre, exercices, iagAutorise);
  const reprises = premier ? aReprendre(deLaRencontre, exercices, iagAutorise) : [];

  return (
    <>
      {premier && (
        <div className={clsx(styles.carte, styles.resume)} aria-busy={chargement}>
          <div className={styles.resumeEntete}>
            <TitrePourcent comptes={comptes} iag={iagAutorise} />
            <span className={styles.note}>
              {enCours > 0 && (
                <span className={clsx(styles.badge, styles.badgeCorrection, styles.badgeResume)}>
                  <span aria-hidden="true">⏳</span> {texteNouvellesVersions(enCours)}
                </span>
              )}
              Rencontre {exo.rencontre}
            </span>
          </div>
          <BarreProgression comptes={comptes} iag={iagAutorise} />
          <LegendeStatuts comptes={comptes} iag={iagAutorise} />
          {reprises.length > 0 && (
            <div className={styles.reprises}>
              <strong id="exercices-a-reprendre">À reprendre</strong>
              <ul aria-labelledby="exercices-a-reprendre">
                {reprises.map(({ exo: e, statut: s, enCorrection }) => (
                  <li key={e.id}>
                    <span className={clsx(styles.badge, CLASSE_BADGE[s])}>
                      <span aria-hidden="true">{SYMBOLE[s]}</span> {LIBELLES[s]}
                    </span>
                    <Link to={`#exercice-${e.id}`}>{e.titre}</Link>
                    {enCorrection && <span>nouvelle version en correction</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <div className={clsx(styles.carte, styles.exercice)} aria-busy={chargement}>
        <div className={styles.exerciceLigne}>
          <span className={clsx(styles.badge, CLASSE_BADGE[statut])}>
            <span aria-hidden="true">{SYMBOLE[statut]}</span> {LIBELLES[statut]}
          </span>
          {/* Remis : sans vérification (sans consentement, le code n'est ni exécuté ni analysé). */}
          {statut === "remis" && <span className={styles.execution}>sans vérification</span>}
          {statut === "en-correction" && execution && (
            <span className={clsx(styles.execution, doc?.execution && ["erreur", "delai"].includes(doc.execution.etat) && styles.executionPlante)}>
              {execution}
              {doc?.execution?.ligne ? ` (ligne ${doc.execution.ligne})` : ""}
            </span>
          )}
          {nouvelleVersionEnCorrection(doc, iagAutorise) && (
            <span className={clsx(styles.badge, styles.badgeCorrection)} title="Ta nouvelle version est reçue : le statut affiché est celui de la version précédente.">
              <span aria-hidden="true">⏳</span> Nouvelle version en correction
            </span>
          )}
          {iagAutorise && estRevise(doc) && <span className={styles.badgeRevise}>Révisé par ton enseignant·e</span>}
          <span className={styles.espace} />
          {(comparable || erreurs) && (
            <button type="button" className={styles.lien} onClick={() => setComparaison(true)}>
              {erreurs ? "Voir mes erreurs" : "Comparer avec la solution possible"}
            </button>
          )}
        </div>

        {notionsEnHaut && (
          <ul className={styles.notions} aria-label="Notions visées">
            {notions.map((n) => (
              <li key={n.id} className={clsx(styles.notion, CLASSE_NOTION[n.etat])}>
                <span aria-hidden="true">{SYMBOLE_NOTION[n.etat]}</span> {n.label}
                <span className="sr-only"> : {LIBELLE_NOTION[n.etat]}</span>
              </li>
            ))}
          </ul>
        )}

        {remarque && <p className={styles.remarque}>{remarque}</p>}

        {statut === "en-correction" && (
          <p className={styles.note}>Ton exercice est reçu. Son statut et sa rétroaction s'afficheront dès que la correction sera terminée.</p>
        )}
        {statut === "remis" && remisLe && <p className={styles.note}>Dernière version reçue le {remisLe}.</p>}
        {consentement === null && (
          <p className={styles.note}>
            Le statut, les notions et la rétroaction de cet exercice s'afficheront avec la rétroaction IAG.{" "}
            <LienConsentement>Faire mon choix</LienConsentement>
          </p>
        )}
        {consentement?.retroactionIag === false && (
          <p className={styles.note}>
            Rétroaction IAG refusée : tes exercices déposés s'affichent comme « Remis », sans vérification.{" "}
            <LienConsentement>Modifier mon choix</LienConsentement>
          </p>
        )}
      </div>
      {comparaison && doc && (comparable || erreurs) && (
        <Comparaison exo={exo} doc={doc} notions={notions} iag={iag} onClose={() => setComparaison(false)} />
      )}
    </>
  );
}

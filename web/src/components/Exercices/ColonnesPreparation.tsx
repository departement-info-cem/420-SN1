import React, { type JSX } from "react";
import clsx from "clsx";
import { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import { dateLisible } from "./calculs";
import styles from "./Exercices.module.css";
import FenetreAncree from "./FenetreAncree";
import { libelleSuivi, type EtudiantSuivi } from "./groupe";
import { IconeStatut } from "./IconeStatut";
import type { Lecture, ResultatPreparation } from "./preparation";
import type { Travail } from "./usePreparation";

/** Tentatives montrées dans la fenêtre d'une case. */
const NB_ESSAIS = 5;

/** Travail commencé, pas encore soumis (cercle à moitié plein). */
export function IconeCommence({ taille = 16 }: { taille?: number }): JSX.Element {
  return (
    <svg width={taille} height={taille} viewBox="0 0 16 16" aria-hidden className={styles.iconeStatut}>
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="var(--ex-correction)" strokeWidth="1.5" />
      <path d="M8 1.8a6.2 6.2 0 0 1 0 12.4z" fill="var(--ex-correction)" />
    </svg>
  );
}

function IconeTravail({ r, taille }: { r: ResultatPreparation; taille?: number }): JSX.Element {
  if (r.etat === "commence") return <IconeCommence taille={taille} />;
  return <IconeStatut statut={r.etat === "pas-fait" ? "non-commence" : r.atteint ? "parfait" : "a-ameliorer"} taille={taille} />;
}

const texteDe = (r: ResultatPreparation): string => (r.etat === "fait" ? `${r.pourcent} %` : r.etat === "commence" ? "commencé" : "pas fait");
const classeDe = (r: ResultatPreparation): string =>
  r.etat === "commence" ? styles.travailCommence : r.etat === "pas-fait" ? styles.travailAbsent : r.atteint ? styles.travailAtteint : styles.travailSous;

/** Case d'un questionnaire ou d'une trace : résultat, « commencé » ou « pas fait ». */
export function CelluleTravail({ etudiant, travail, lecture, ouvert, ouvrir }: { etudiant: EtudiantSuivi; travail: Travail; lecture: Lecture; ouvert: boolean; ouvrir: (ancre: DOMRect) => void }): JSX.Element {
  if (lecture === null) return <span aria-label="Chargement">…</span>;
  if (lecture === "echec") return <span className={styles.travailAbsent}>non lu</span>;
  return (
    <button
      type="button"
      className={clsx(styles.boutonCellule, styles.boutonTravail, classeDe(lecture))}
      aria-haspopup="dialog"
      aria-expanded={ouvert}
      onClick={(ev) => ouvrir(ev.currentTarget.getBoundingClientRect())}
    >
      <IconeTravail r={lecture} />
      <span className="sr-only">
        {libelleSuivi(etudiant)}, {travail.titre} :
      </span>
      <span>{texteDe(lecture)}</span>
    </button>
  );
}

/** Pied de colonne : part du groupe qui a fait le travail. */
export function PiedTravail({ pourcent }: { pourcent: number | null }): JSX.Element {
  if (pourcent === null) return <>…</>;
  return (
    <>
      {pourcent} %<span className={styles.aRevoirMention}>l'ont fait</span>
    </>
  );
}

export const libelleConsulter = (t: Travail): string => (t.questionnaire ? "Voir ses réponses" : "Voir sa trace");

const BADGES = { atteint: styles.badgeParfait, sous: styles.badgeAmeliorer, commence: styles.badgeCorrection, "pas-fait": styles.badgeNeutre };

/** Résultat dans une pastille de couleur. */
export function BadgeTravail({ r }: { r: ResultatPreparation }): JSX.Element {
  const texte = texteDe(r);
  return (
    <span className={clsx(styles.badge, BADGES[r.etat === "fait" ? (r.atteint ? "atteint" : "sous") : r.etat])}>
      <IconeTravail r={r} taille={12} />
      {texte.charAt(0).toUpperCase() + texte.slice(1)}
    </span>
  );
}

/** Fenêtre d'une case : résultat, date, tentatives et questions à revoir. */
export function FenetreTravail({
  etudiant,
  rencontre,
  travail,
  resultat: r,
  ancre,
  fermer,
  consulter,
}: {
  etudiant: EtudiantSuivi;
  rencontre: number;
  travail: Travail;
  resultat: ResultatPreparation;
  ancre: DOMRect;
  fermer: () => void;
  consulter: () => void;
}): JSX.Element {
  const derniere = r.essais.find((e) => !e.partiel);
  const debut = dateLisible(r.enCours?.debut ?? 0);
  return (
    <FenetreAncree ancre={ancre} fermer={fermer} largeur={370} nom={`${libelleSuivi(etudiant)}, ${travail.titre}`}>
      <div className={styles.fenetreCelluleNom}>
        <NomOuChiffre e={etudiant} />
      </div>
      <div className={styles.fenetreCelluleSous}>
        R{rencontre} · {travail.titre}
      </div>
      <div className={styles.fenetreCelluleMeta}>
        <BadgeTravail r={r} />
        {r.etat === "fait" && <span>{r.atteint ? "Résultat atteint" : `Sous le seuil de ${r.seuil} %`}</span>}
      </div>
      {r.etat === "pas-fait" && <p className={styles.note}>Aucune tentative.</p>}
      {r.enCours && (
        <p className={styles.note}>
          {r.etat === "fait" ? "Nouvelle tentative en cours" : "Pas encore soumis"} : {r.enCours.avancement}
          {debut && <>, depuis le {debut}</>}.
        </p>
      )}
      {derniere && (
        <dl className={styles.detailsTravail}>
          <dt>Dernière tentative</dt>
          <dd>{dateLisible(derniere.date)}</dd>
          <dt>Tentatives</dt>
          <dd>{r.essais.filter((e) => !e.partiel).length}</dd>
          {r.bonnes !== undefined && (
            <>
              <dt>Bonnes réponses</dt>
              <dd>
                {r.bonnes} sur {r.total}
              </dd>
            </>
          )}
          {r.indices !== undefined && (
            <>
              <dt>Indices consultés</dt>
              <dd>{r.indices}</dd>
            </>
          )}
        </dl>
      )}
      {r.aRevoir.length > 0 && (
        <>
          <p className={styles.titreDetailsTravail}>Questions ratées ({r.aRevoir.length})</p>
          <ul className={styles.listeTravail}>
            {r.aRevoir.map((nom, i) => (
              <li key={i}>{nom}</li>
            ))}
          </ul>
        </>
      )}
      {r.essais.length > (derniere ? 1 : 0) && (
        <>
          <p className={styles.titreDetailsTravail}>{r.essais.length > NB_ESSAIS ? `${NB_ESSAIS} dernières tentatives` : "Toutes les tentatives"}</p>
          <dl className={styles.detailsTravail} style={{ marginTop: "0.2rem" }}>
            {r.essais.slice(0, NB_ESSAIS).map((e, i) => (
              <React.Fragment key={i}>
                <dt>
                  {dateLisible(e.date)}
                  {e.partiel && " (partielle)"}
                </dt>
                <dd>{e.resultat}</dd>
              </React.Fragment>
            ))}
          </dl>
        </>
      )}
      {r.consultable && (
        <button type="button" className={clsx("button button--sm button--primary", styles.boutonFenetre)} onClick={consulter}>
          {libelleConsulter(travail)}
        </button>
      )}
    </FenetreAncree>
  );
}

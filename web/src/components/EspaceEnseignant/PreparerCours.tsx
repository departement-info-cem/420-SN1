import React, { useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { lienRencontre, titreRencontre } from "../EspaceEtudiant/accueil";
import ex from "../Exercices/Exercices.module.css";
import { libelleSuivi, type EtudiantSuivi } from "../Exercices/groupe";
import { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import type { ExerciceCatalogue } from "../Exercices/types";
import { formaterDateCourte, formaterDateLongue } from "../MonGroupe";
import { calculerCarte, colonnesDe } from "../Notions/carte";
import { aUnQuestionnaire, questionnaireDe } from "../Notions/sources";
import { useNotions } from "../Notions/useNotions";
import { useQuestionnaires } from "../Notions/useQuestionnaires";
import { avancement, etudiantsAVoir, exerciceEnErreur, type SituationCours } from "./apercu";
import styles from "./Apercu.module.css";

const NOTIONS_MONTREES = 4;
const PERSONNES_MONTREES = 5;
/** Mêmes sources que la carte des notions, à l'ouverture : les pourcentages sont les mêmes. */
export const SOURCES = { exercices: true, questionnaires: true };

function useSeuil(rencontre: number | undefined): number {
  const [seuil, setSeuil] = useState(90);
  useEffect(() => {
    let actif = true;
    if (rencontre) void questionnaireDe(rencontre).then((q) => actif && setSeuil(q?.seuilReussite ?? 90)).catch(() => undefined);
    return () => {
      actif = false;
    };
  }, [rencontre]);
  return seuil;
}

interface Props {
  situations: readonly SituationCours[];
  choisie: SituationCours;
  choisir: (groupe: string) => void;
  /** Étudiant·es du groupe choisi (comptes de test exclus selon la préférence du suivi). */
  etudiants: readonly EtudiantSuivi[];
  pret: boolean;
  catalogue: readonly ExerciceCatalogue[];
}

/** « Préparer mes prochains cours » : pour le groupe choisi, qui est prêt, quoi reprendre et qui aller voir. */
export default function PreparerCours({ situations, choisie, choisir, etudiants, pret, catalogue }: Props): JSX.Element {
  const { groupe, prochaine, precedente } = choisie;
  const aFaire = prochaine && aUnQuestionnaire(prochaine.rencontre) ? prochaine.rencontre : undefined;
  const seuil = useSeuil(aFaire);
  const rencontres = useMemo(() => [...new Set([precedente, aFaire])].filter((r): r is number => !!r), [precedente, aFaire]);
  const { maitrises, tentatives, chargement: resultatsEnLecture, echecs: resultatsRates, reessayer: relireResultats } = useQuestionnaires(etudiants, rencontres, pret);
  const correspondance = useNotions(rencontres);
  const { notions } = correspondance;
  const chargement = resultatsEnLecture || correspondance.chargement;
  const echecs = resultatsRates + correspondance.echecs;
  const reessayer = () => {
    if (correspondance.echecs) correspondance.reessayer();
    if (resultatsRates) relireResultats();
  };
  const { faits, reussis } = avancement(etudiants, tentatives, aFaire ?? 0, seuil);
  const n = etudiants.length;
  const attente = !pret || chargement;
  const lien = (page: string) => `/mon-espace/${page}?groupe=${encodeURIComponent(groupe)}${precedente ? `&rencontre=${precedente}` : ""}`;

  const carte = useMemo(
    () => (precedente ? calculerCarte(etudiants, colonnesDe(notions, [precedente], catalogue, SOURCES), maitrises, SOURCES, "difficulte", libelleSuivi) : null),
    [etudiants, notions, precedente, catalogue, maitrises],
  );
  const difficiles = carte?.colonnes.filter((c) => c.pourcent).slice(0, NOTIONS_MONTREES) ?? [];
  const erreur = precedente ? exerciceEnErreur(etudiants, catalogue, precedente) : null;
  const aVoir = carte && precedente ? etudiantsAVoir(carte.lignes, catalogue, precedente, Date.now()) : [];

  return (
    <section className={clsx(styles.bloc, styles.principal)} aria-labelledby="h-prep">
      <h2 id="h-prep">{situations.length > 1 ? "Préparer mes prochains cours" : "Préparer mon prochain cours"}</h2>
      {situations.length > 1 && (
        <div role="group" aria-label="Choisir un groupe" className={styles.groupes}>
          {situations.map((s) => (
            <button key={s.groupe} type="button" className={styles.groupe} aria-pressed={s.groupe === groupe} onClick={() => choisir(s.groupe)}>
              <strong>{s.groupe}</strong>
              <span>{s.prochaine ? (s.prochaine.date ? formaterDateCourte(s.prochaine.date) : "Sans calendrier") : "Session terminée"}</span>
              {s.prochaine && <span className={styles.discret}>Rencontre {s.prochaine.rencontre}</span>}
            </button>
          ))}
        </div>
      )}

      <div className={styles.enteteBloc}>
        <h3>
          Groupe {groupe}
          {prochaine
            ? `${prochaine.date ? `, ${formaterDateLongue(prochaine.date)}` : `, rencontre ${prochaine.rencontre}`} : ${titreRencontre(prochaine.rencontre)}`
            : " : aucun cours à venir"}
        </h3>
        {prochaine && <Link to={lienRencontre(prochaine.rencontre)}>Ouvrir la page du cours</Link>}
      </div>

      {echecs > 0 && (
        <p role="alert">
          {echecs > 1 ? `${echecs} questionnaires n'ont` : "Un questionnaire n'a"} pas pu être lu{echecs > 1 ? "s" : ""} : les chiffres peuvent être incomplets.{" "}
          <button type="button" className={ex.lien} onClick={reessayer}>
            Réessayer
          </button>
        </p>
      )}
      {attente ? (
        <p className={styles.discret} role="status">
          Chargement du groupe {groupe}…
        </p>
      ) : n === 0 ? (
        <p>
          Aucun·e étudiant·e dans ce groupe. <Link to={`/mon-espace/gestion-etudiants?groupe=${encodeURIComponent(groupe)}`}>Ajouter des étudiants</Link>
        </p>
      ) : (
        <>
          {aFaire && (
            <div>
              <div className={styles.enteteBloc}>
                <span>
                  <strong>
                    {faits} sur {n}
                  </strong>{" "}
                  {faits > 1 ? "ont" : "a"} fait le questionnaire de la rencontre {aFaire}
                </span>
                <span className={styles.discret}>
                  {reussis} au seuil de {seuil} %, {n - faits} {n - faits > 1 ? "ne l'ont" : "ne l'a"} pas encore fait
                </span>
              </div>
              <div className={styles.jauge} aria-hidden="true">
                <div style={{ width: `${(100 * faits) / n}%` }} />
              </div>
            </div>
          )}
          {!precedente ? (
            <p className={styles.discret}>Les notions à reprendre et les personnes à aller voir s'afficheront après la première rencontre.</p>
          ) : (
            <div className={styles.deux}>
              <div>
                <h4>À reprendre en début de cours</h4>
                <p className={styles.discret}>Part du groupe pour qui la notion est fragile ou à retravailler, rencontre {precedente}</p>
                {difficiles.length === 0 ? (
                  <p>Aucune notion difficile pour l'instant.</p>
                ) : (
                  <ul className={styles.liste}>
                    {difficiles.map((c) => (
                      <li key={c.colonne.id}>
                        <span className={styles.etire}>{c.colonne.nom}</span>
                        <span className={styles.barre} aria-hidden="true">
                          <span style={{ width: `${c.pourcent}%` }} />
                        </span>
                        <strong className={styles.pourcent} title={`${c.enDifficulte} sur ${c.avecResultat} avec un résultat`}>
                          {c.pourcent} %
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
                {erreur && (
                  <p>
                    Exercice le plus souvent en erreur : <Link to={lien("suivi-exercices")}>{erreur.exo.titre}</Link> ({erreur.n} personne{erreur.n > 1 ? "s" : ""})
                  </p>
                )}
              </div>
              <div>
                <h4>Étudiant·es à aller voir</h4>
                <p className={styles.discret}>Beaucoup à revoir à la rencontre {precedente}, ou aucune remise récente</p>
                {aVoir.length === 0 ? (
                  <p>Personne à signaler.</p>
                ) : (
                  <ul className={styles.liste}>
                    {aVoir.slice(0, PERSONNES_MONTREES).map(({ etudiant, causes }) => (
                      <li key={etudiant.identifiant}>
                        <strong className={styles.etire}><NomOuChiffre e={etudiant} /></strong>
                        <span className={clsx(styles.discret, styles.cause)}>{causes.join(", ")}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {aVoir.length > PERSONNES_MONTREES && <p className={styles.discret}>Et {aVoir.length - PERSONNES_MONTREES} de plus, à voir dans la carte des notions et le suivi.</p>}
              </div>
            </div>
          )}
        </>
      )}
      <div className={styles.actions}>
        <Link className="button button--primary" to={lien("suivi-exercices")}>
          Suivi des activités du groupe
        </Link>
        <Link className="button button--secondary" to={lien("carte-notions")}>
          Carte des notions du groupe
        </Link>
      </div>
    </section>
  );
}

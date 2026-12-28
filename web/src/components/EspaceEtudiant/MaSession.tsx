import React, { useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { BarreProgression, LegendeStatuts } from "../Exercices/BarreProgression";
import { compter, exercicesDeRencontre, iagAutoriseDe, LIBELLES, rencontresDe } from "../Exercices/calculs";
import { CLASSE_BADGE } from "../Exercices/EtatExercice";
import { useExercices } from "../Exercices/ExercicesContext";
import ex from "../Exercices/Exercices.module.css";
import { formaterDateLongue } from "../MonGroupe/monGroupe";
import { lienExercice } from "../Notions/mesNotions";
import { etatsExercices, lienRencontre, rencontreChoisie, rencontresPassees, titreCourt, titreRencontre, type Seance } from "./accueil";
import styles from "./Accueil.module.css";

/** « Ta session » : les rencontres et l'avancement des exercices; un clic montre ses exercices, dans l'ordre de la page. */
export default function MaSession({ seances, aujourdhui }: { seances: readonly Seance[]; aujourdhui: string }): JSX.Element {
  const { catalogue, exercices, consentement, chargement, erreur } = useExercices();
  const [voulue, setVoulue] = useState<number | null>(null);
  const iag = iagAutoriseDe(consentement);
  const passees = rencontresPassees(seances, exercices, aujourdhui);
  const choix = voulue ?? rencontreChoisie(passees, rencontresDe(catalogue)) ?? seances[0]?.rencontre;
  const seance = seances.find((s) => s.rencontre === choix);

  const donnes = compter(catalogue.filter((e) => passees.includes(e.rencontre)), exercices, iag);
  const liste = choix ? exercicesDeRencontre(catalogue, choix) : [];
  const etats = etatsExercices(liste, exercices, iag);
  const restants = etats.filter((e) => e.restant).length;
  const comptes = compter(liste, exercices, iag);
  const reussis = iag ? comptes.parfait : comptes.remis;
  const mot = (n: number) => (iag ? (n > 1 ? "parfaits" : "parfait") : "remis");

  return (
    <section className={styles.bloc} aria-labelledby="h-session" aria-busy={chargement}>
      <div className={styles.enteteBloc}>
        <h2 id="h-session">Ta session</h2>
        {!chargement && !erreur && donnes.total > 0 && (
          <span className={styles.discret}>
            {iag ? donnes.parfait : donnes.remis} {mot(iag ? donnes.parfait : donnes.remis)} sur les {donnes.total} exercices des rencontres déjà données
          </span>
        )}
      </div>
      {erreur ? (
        <p role="alert">Tes exercices n'ont pas pu être lus. Recharge la page pour réessayer.</p>
      ) : chargement ? (
        <p className={styles.discret} role="status">
          Chargement de tes exercices…
        </p>
      ) : (
        <>
          <div className={styles.frise} role="group" aria-label="Choisir une rencontre">
            {seances.map((s) => {
              const c = compter(exercicesDeRencontre(catalogue, s.rencontre), exercices, iag);
              return (
                <button key={s.rencontre} type="button" className={clsx(styles.jalon, passees.includes(s.rencontre) && styles.jalonPasse)} aria-pressed={s.rencontre === choix} onClick={() => setVoulue(s.rencontre)}>
                  <strong>
                    <span aria-hidden="true">R{s.rencontre}</span>
                    <span className="sr-only">Rencontre {s.rencontre}</span>
                  </strong>
                  <span className={styles.jalonTitre}>{titreCourt(s.rencontre)}</span>
                  {c.total > 0 && <BarreProgression comptes={c} fine iag={iag} />}
                </button>
              );
            })}
          </div>
          {choix !== undefined && (
            <div className={styles.detail} aria-live="polite">
              <div className={styles.enteteBloc}>
                <h3>
                  Rencontre {choix} : {titreRencontre(choix)}
                </h3>
                <Link to={lienRencontre(choix)}>Ouvrir la rencontre</Link>
              </div>
              <p className={styles.discret}>
                {seance?.date && seance.date >= aujourdhui && `Prévue le ${formaterDateLongue(seance.date)}. `}
                {comptes.total === 0
                  ? "Aucun exercice de programmation à remettre."
                  : `${reussis} ${mot(reussis)} sur ${comptes.total}. ${restants ? `${restants} ${iag ? "à reprendre ou à faire" : "à faire"}.` : iag ? "Rien à reprendre." : "Tout est remis."}`}
              </p>
              {etats.length > 0 && (
                <ul className={styles.restants}>
                  {etats.map(({ exo, statut }) => (
                    <li key={exo.id}>
                      <Link to={lienExercice(exo)}>{exo.titre}</Link>
                      <span className={clsx(ex.badge, CLASSE_BADGE[statut])}>{LIBELLES[statut]}</span>
                    </li>
                  ))}
                </ul>
              )}
              {comptes.total > 0 && <LegendeStatuts comptes={comptes} iag={iag} />}
            </div>
          )}
        </>
      )}
    </section>
  );
}

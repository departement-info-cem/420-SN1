import React from "react";
import clsx from "clsx";
import LienConsentement from "../Consentement/LienConsentement";
import styles from "./Exercices.module.css";
import { BarreProgression, LegendeStatuts, TitrePourcent } from "./BarreProgression";
import { compter, iagAutoriseDe } from "./calculs";
import { useExercices } from "./ExercicesContext";

/** Écran 1 — Accueil connecté : progression globale des exercices (étudiant connecté seulement). */
export default function ResumeGlobal(): JSX.Element | null {
  const { actif, chargement, erreur, catalogue, exercices, consentement } = useExercices();
  if (!actif || catalogue.length === 0) return null;
  if (erreur) return null;
  const iag = iagAutoriseDe(consentement);
  const comptes = compter(catalogue, exercices, iag);
  return (
    <section className={clsx(styles.carte, styles.resume)} aria-label="Ma progression dans les exercices" aria-busy={chargement}>
      <div className={styles.resumeEntete}>
        <TitrePourcent comptes={comptes} iag={iag} />
        <LienConsentement className={styles.resumeLien}>
          Rétroaction IAG
        </LienConsentement>
      </div>
      <BarreProgression comptes={comptes} iag={iag} />
      <LegendeStatuts comptes={comptes} iag={iag} />
      {consentement === null && (
        <p className={styles.note}>
          Pour voir le statut et les notions de chaque exercice, <LienConsentement>fais ton choix sur la rétroaction IAG</LienConsentement>.
        </p>
      )}
    </section>
  );
}

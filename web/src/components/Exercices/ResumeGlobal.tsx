import React from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import styles from "./Exercices.module.css";
import { BarreProgression, LegendeStatuts, TitrePourcent } from "./BarreProgression";
import { compter } from "./calculs";
import { useExercices } from "./ExercicesContext";

/** Écran 1 — Accueil connecté : progression globale des exercices (étudiant connecté seulement). */
export default function ResumeGlobal(): JSX.Element | null {
  const { actif, chargement, erreur, catalogue, exercices, consentement } = useExercices();
  if (!actif || catalogue.length === 0) return null;
  if (erreur) return null;
  const comptes = compter(catalogue, exercices);
  return (
    <section className={clsx(styles.carte, styles.resume)} aria-label="Ma progression dans les exercices" aria-busy={chargement}>
      <div className={styles.resumeEntete}>
        <TitrePourcent comptes={comptes} />
        <Link className={styles.resumeLien} to="/mon-espace/consentement">
          Rétroaction IAG
        </Link>
      </div>
      <BarreProgression comptes={comptes} />
      <LegendeStatuts comptes={comptes} />
      {consentement === null && (
        <p className={styles.note}>
          Pour voir aussi les notions de chaque exercice, <Link to="/mon-espace/consentement">fais ton choix sur la rétroaction IAG</Link>.
        </p>
      )}
    </section>
  );
}

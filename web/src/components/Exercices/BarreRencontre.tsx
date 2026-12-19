import React from "react";
import clsx from "clsx";
import styles from "./Exercices.module.css";
import { BarreProgression } from "./BarreProgression";
import { iagAutoriseDe, type Comptes } from "./calculs";
import { useExercices } from "./ExercicesContext";

/**
 * Mini-barre sous le titre d'une rencontre du menu de gauche (écran 2). Positionnée par-dessus le bas du lien.
 * Sans consentement : seulement les exercices remis (aucun statut IAG).
 */
export default function BarreRencontre({ comptes }: { comptes: Comptes }): JSX.Element {
  const { consentement } = useExercices();
  const iag = iagAutoriseDe(consentement);
  return (
    <span className={clsx(styles.carte, styles.barreMenu)}>
      <BarreProgression comptes={comptes} fine iag={iag} />
    </span>
  );
}

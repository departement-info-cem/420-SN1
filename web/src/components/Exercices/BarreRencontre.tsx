import React from "react";
import styles from "./Exercices.module.css";
import { BarreProgression } from "./BarreProgression";
import type { Comptes } from "./calculs";

/** Mini-barre sous le titre d'une rencontre du menu de gauche (écran 2). Positionnée par-dessus le bas du lien. */
export default function BarreRencontre({ comptes }: { comptes: Comptes }): JSX.Element {
  return (
    <span className={styles.carte + " " + styles.barreMenu}>
      <BarreProgression comptes={comptes} fine />
    </span>
  );
}

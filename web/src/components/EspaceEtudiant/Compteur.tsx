import React, { type JSX } from "react";
import styles from "./Onglets.module.css";

/** Pastille d'un menu ou d'un onglet; rien à zéro. */
export default function Compteur({ n, texte }: { n: number; texte: string }): JSX.Element | null {
  return n > 0 ? (
    <span className={styles.compteur}>
      {n}
      <span className="sr-only"> {texte}</span>
    </span>
  ) : null;
}

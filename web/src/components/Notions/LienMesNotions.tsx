import React, { type JSX } from "react";
import Link from "@docusaurus/Link";
import styles from "../Retroactions/styles.module.css";

/** Lien de l'espace étudiant vers « Mes notions » (/mon-espace/mes-notions, écran 27). */
export default function LienMesNotions(): JSX.Element {
  return (
    <div className={styles.lien}>
      <span>
        <span aria-hidden="true">🧭</span> Quoi réviser, et par où commencer.
      </span>
      <Link className="button button--primary button--sm" to="/mon-espace/mes-notions">
        Mes notions
      </Link>
    </div>
  );
}

import React, { type JSX } from "react";
import Link from "@docusaurus/Link";
import styles from "./styles.module.css";

/** Lien de l'espace enseignant vers la visionneuse des rétroactions (/mon-espace/retroactions). */
export default function LienRetroactions(): JSX.Element {
  return (
    <div className={styles.lien}>
      <span>
        <span aria-hidden="true">💬</span> Ce que les étudiant·es disent des pages du cours.
      </span>
      <Link className="button button--secondary button--sm" to="/mon-espace/retroactions">
        Rétroactions
      </Link>
    </div>
  );
}

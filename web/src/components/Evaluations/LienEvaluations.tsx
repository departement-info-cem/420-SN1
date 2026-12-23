import React, { type JSX } from "react";
import Link from "@docusaurus/Link";
import styles from "../Retroactions/styles.module.css";

/** Carte de l'espace enseignant vers les évaluations en classe (séance, éditeur, résultats). */
export default function LienEvaluations(): JSX.Element {
  return (
    <div className={styles.lien}>
      <span>
        <span aria-hidden="true">📝</span> Évaluations : petits contrôles et partie sans PyCharm des examens.
      </span>
      <Link className="button button--secondary button--sm" to="/mon-espace/evaluations">
        Ouvrir les évaluations
      </Link>
    </div>
  );
}

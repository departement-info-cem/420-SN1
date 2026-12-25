import React, { type JSX } from "react";
import Link from "@docusaurus/Link";
import styles from "../Retroactions/styles.module.css";

/** Lien de l'espace enseignant vers le suivi des exercices des groupes (/mon-espace/suivi-exercices, écrans 8 et 9). */
export default function LienSuiviExercices(): JSX.Element {
  return (
    <div className={styles.lien}>
      <span>
        <span aria-hidden="true">📊</span> Où en sont tes groupes dans les exercices de programmation.
      </span>
      <span style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        <Link className="button button--primary button--sm" to="/mon-espace/suivi-exercices">
          Suivi des exercices
        </Link>
        <Link className="button button--secondary button--sm" to="/mon-espace/carte-notions">
          Carte des notions
        </Link>
        <Link className="button button--secondary button--sm" to="/mon-espace/remarques-a-valider">
          Rétroactions à valider
        </Link>
        <Link className="button button--secondary button--sm" to="/mon-espace/gestion-etudiants">
          Gestion des étudiants
        </Link>
        <Link className="button button--secondary button--sm" to="/mon-espace/regles-correction">
          Règles de correction
        </Link>
      </span>
    </div>
  );
}

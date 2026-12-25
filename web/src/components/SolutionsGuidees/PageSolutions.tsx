import React, { type JSX, useEffect } from "react";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import OngletsEtudiant from "../EspaceEtudiant/OngletsEtudiant";
import SolutionsEspace from "./SolutionsEspace";
import styles from "./styles.module.css";

/** Page /mon-espace/solutions : solutions guidées, réservées aux personnes connectées (voir SolutionsEspace). */
export default function PageSolutions(): JSX.Element {
  const { statut, role, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");

  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) {
    return (
      <div className={styles.pageSolutions}>
        <p>Les solutions guidées ne sont pas disponibles dans la version hors-ligne du site.</p>
      </div>
    );
  }
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte") {
    return (
      <div className={styles.pageSolutions}>
        <p className={styles.transparence}>Chargement…</p>
      </div>
    );
  }
  return (
    <div className={styles.pageSolutions}>
      {role === "etudiant" && <OngletsEtudiant actif="solutions" />}
      <SolutionsEspace />
    </div>
  );
}

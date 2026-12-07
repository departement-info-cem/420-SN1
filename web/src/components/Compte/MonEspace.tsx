import React, { useEffect } from "react";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { useCompte } from "./CompteContext";
import EnConstruction from "./EnConstruction";
import styles from "./styles.module.css";

/** Page /mon-espace : accueil de la personne connectée (message « en construction » pour l'instant). */
export default function MonEspace(): JSX.Element {
  const { statut, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");

  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) {
    return (
      <div className={styles.pageEtroite}>
        <div className={styles.carte}>L'espace personnel n'est pas disponible dans la version hors-ligne du site.</div>
      </div>
    );
  }
  // Le paramètre (ex. ?solutions-rencontre=2, lien d'une rencontre) suit jusqu'à la connexion, puis revient ici.
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion + window.location.search} />;
  if (statut !== "connecte") {
    return (
      <div className={styles.pageEtroite}>
        <p className={`${styles.sousTexte} ${styles.centre}`}>Chargement de ton espace…</p>
      </div>
    );
  }
  return <EnConstruction />;
}

import React, { type JSX, useEffect } from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import Visionneuse from "./Visionneuse";
import BandeauIdentites from "../Identites/BandeauIdentites";
import { useRetroactions } from "./useRetroactions";
import styles from "./styles.module.css";

/** Contenu chargé seulement pour un·e enseignant·e : l'écoute Firestore ne démarre pas pour les autres. */
function Contenu(): JSX.Element {
  const { retroactions, chargement, erreur, synchro, actualiser } = useRetroactions();
  if (erreur) return <p className={styles.message}>{erreur}</p>;
  if (chargement) return <p className={`${styles.message} ${styles.transparence}`}>Chargement des rétroactions…</p>;
  return <Visionneuse retroactions={retroactions} synchro={synchro} actualiser={actualiser} />;
}

/**
 * Page /mon-espace/retroactions : rétroactions laissées par les personnes connectées avec le composant <Feedback />
 * des pages du cours. Réservée aux enseignant·es (firestore.rules refuse aussi la lecture aux autres).
 */
export default function PageRetroactions(): JSX.Element {
  const { statut, role, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");

  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) {
    return (
      <p className={styles.message}>Les rétroactions ne sont pas disponibles dans la version hors-ligne du site.</p>
    );
  }
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte") return <p className={`${styles.message} ${styles.transparence}`}>Chargement…</p>;

  return (
    <div className={styles.racine}>
      <Link to="/mon-espace" className={styles.retour}>
        ← Mon espace
      </Link>
      <BandeauIdentites />
      {role === "enseignant" ? (
        <Contenu />
      ) : (
        <p className={styles.message}>Cette page est réservée aux enseignant·es.</p>
      )}
    </div>
  );
}

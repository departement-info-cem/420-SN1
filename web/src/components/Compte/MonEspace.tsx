import React, { Suspense, lazy, useEffect } from "react";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { useCompte } from "./CompteContext";
import AccueilEtudiant from "../EspaceEtudiant/AccueilEtudiant";
import CoquilleEnseignant from "../EspaceEnseignant/CoquilleEnseignant";
import styles from "./styles.module.css";

/** Chargé seulement pour les enseignant·es. */
const AccueilEnseignant = lazy(() => import("../EspaceEnseignant/AccueilEnseignant"));

/** Page /mon-espace : accueil de la personne connectée. */
export default function MonEspace(): JSX.Element {
  const { statut, role, horsLigne, demarrer } = useCompte();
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
  const attente = (
    <div className={styles.pageEtroite}>
      <p className={`${styles.sousTexte} ${styles.centre}`}>Chargement de ton espace…</p>
    </div>
  );
  if (statut !== "connecte") return attente;
  if (role === "etudiant") return <AccueilEtudiant />;
  return (
    <CoquilleEnseignant actif="accueil">
      <Suspense fallback={attente}>
        <AccueilEnseignant />
      </Suspense>
    </CoquilleEnseignant>
  );
}

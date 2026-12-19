import React, { useEffect } from "react";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import { useExercices } from "../Exercices/ExercicesContext";
import stylesCompte from "../Compte/styles.module.css";

/**
 * /mon-espace/consentement : adresse conservée pour les liens directs. Elle ouvre la fenêtre de consentement
 * (FenetreConsentement) par-dessus « Mon espace ». Dans le site, on l'ouvre plutôt avec <LienConsentement />, qui la
 * superpose à la page courante sans la quitter.
 */
export default function PageConsentement(): JSX.Element {
  const { statut, role, horsLigne, demarrer } = useCompte();
  const { ouvrirConsentement } = useExercices();
  const urlConnexion = useBaseUrl("/connexion");
  const urlEspace = useBaseUrl("/mon-espace");
  const pret = statut === "connecte" && role === "etudiant";

  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => {
    if (pret) ouvrirConsentement();
  }, [pret, ouvrirConsentement]);

  if (horsLigne) return <div className={stylesCompte.pageEtroite}>Cette page n'est pas disponible dans la version hors-ligne du site.</div>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte") return <div className={stylesCompte.pageEtroite}><p>Chargement…</p></div>;
  if (role !== "etudiant") return <div className={stylesCompte.pageEtroite}><p>Cette page s'adresse aux étudiant·es.</p></div>;
  return <Redirect to={urlEspace} />;
}

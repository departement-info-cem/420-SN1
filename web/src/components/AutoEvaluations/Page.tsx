/**
 * Espace enseignant · Auto-évaluations (/mon-espace/auto-evaluations) : questionnaires que les étudiant·es font à la
 * maison (R02 à R11). Sans paramètre : la liste; ?rencontre=4 (&question=…&variante=2) : l'éditeur.
 */
import React, { useEffect, type JSX } from "react";
import { Redirect, useLocation } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { useCompte } from "../Compte/CompteContext";
import Entete from "../Evaluations/Entete";
import styles from "../Evaluations/Evaluations.module.css";
import { aUnQuestionnaire } from "../Notions/sources";
import Editeur from "./Editeur";
import Liste from "./Liste";

export default function Page(): JSX.Element {
  const { statut, role, identifiant, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  const parametres = new URLSearchParams(useLocation().search);
  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => rafraichirAutorisation(), [rafraichirAutorisation]);

  if (horsLigne) return <p className={styles.page}>L'éditeur des auto-évaluations n'est pas disponible dans la version hors ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !identifiant) return <p className={styles.page}>Chargement…</p>;
  if (role !== "enseignant") return <p className={styles.page}>Cette page est réservée aux enseignant·es.</p>;

  const rencontre = Number(parametres.get("rencontre"));
  if (!aUnQuestionnaire(rencontre)) {
    return (
      <div className={styles.page}>
        <Entete
          surtitre="Contenu du cours"
          titre="Auto-évaluations"
          sousTitre="Les questionnaires que les étudiant·es font à la maison. Une modification enregistrée est en ligne tout de suite, pour tous les groupes."
        />
        <Liste />
      </div>
    );
  }
  return (
    <div className={styles.page}>
      <Entete surtitre="Auto-évaluations" titre="Éditeur" />
      <Editeur key={rencontre} rencontre={rencontre} identifiant={identifiant} questionDemandee={parametres.get("question")} varianteDemandee={Number(parametres.get("variante") ?? 1) - 1} />
    </div>
  );
}

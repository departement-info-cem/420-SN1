import React from "react";
import Link from "@docusaurus/Link";
import { useDocById } from "@docusaurus/plugin-content-docs/client";
import { useMonGroupe, formaterDateLongue } from ".";
import { dateDuJour } from "../NavigationRapide/navigationRapide";
import styles from "./styles.module.css";

/**
 * Bandeau de l'accueil : prochain cours du groupe de l'étudiant connecté.
 * Rien pour un visiteur, un enseignant, ou quand la session n'a plus de cours à venir.
 */
export default function ProchainCours(): JSX.Element | null {
  const monGroupe = useMonGroupe();
  const prochain = monGroupe?.prochain;
  const doc = useDocById(prochain?.id);
  if (!monGroupe || !prochain) return null;

  const quand = prochain.date === dateDuJour() ? "aujourd'hui" : formaterDateLongue(prochain.date);
  return (
    <p className={styles.bandeau}>
      <span aria-hidden="true">📅</span>
      <span>
        Ton prochain cours, <strong>{quand}</strong> :{" "}
        <Link to={`/${prochain.id}`}>{doc?.title ?? prochain.id}</Link>
        <span className={styles.groupe}> (groupe {monGroupe.groupe})</span>
      </span>
    </p>
  );
}

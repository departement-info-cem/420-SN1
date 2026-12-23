import React, { type JSX } from "react";
import Link from "@docusaurus/Link";
import { useCompte } from "../Compte/CompteContext";
import styles from "../Retroactions/styles.module.css";

/**
 * Carte de l'espace enseignant vers l'administration (écrans 18 et 19), pour les administrateurs seulement
 * (autorisation admin: true). Les autres enseignant·es ne la voient pas.
 */
export default function LienAdministration(): JSX.Element | null {
  const { admin } = useCompte();
  if (!admin) return null;
  return (
    <div className={styles.lien}>
      <span>
        <span aria-hidden="true">🔒</span> Administration : enseignants, groupes, destruction des données en fin de session (loi 25) et erreurs du site.
      </span>
      <span>
        <Link className="button button--secondary button--sm" to="/mon-espace/administration">
          Enseignants
        </Link>{" "}
        <Link className="button button--secondary button--sm" to="/mon-espace/administration?onglet=groupes">
          Groupes
        </Link>{" "}
        <Link className="button button--secondary button--sm" to="/mon-espace/administration?onglet=erreurs">
          Erreurs récentes
        </Link>
      </span>
    </div>
  );
}

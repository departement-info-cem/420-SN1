import React, { Fragment, type JSX } from "react";
import Link from "@docusaurus/Link";
import LienConsentement from "../Consentement/LienConsentement";
import Compteur from "./Compteur";
import CompteurNotions from "./CompteurNotions";
import { NOM_IAG, OUTILS, type CleOutil } from "./liens";
import { useAClasser } from "./useAClasser";
import styles from "./Onglets.module.css";

/** Navigation de l'espace étudiant, en haut de chacune de ses pages. */
export default function OngletsEtudiant({ actif }: { actif?: CleOutil }): JSX.Element {
  const aClasser = useAClasser();
  return (
    <nav className={styles.onglets} aria-label="Mon espace">
      {OUTILS.map((o) => (
        <Fragment key={o.cle}>
          {/* Le consentement ouvre une fenêtre, pas une page : placé ici plutôt que dans OUTILS. */}
          {o.cle === "solutions" && <LienConsentement className={styles.onglet}>{NOM_IAG}</LienConsentement>}
          <Link to={o.vers} className={styles.onglet} aria-current={o.cle === actif ? "page" : undefined}>
            {o.onglet ?? o.nom}
            {o.cle === "notions" && <CompteurNotions />}
            {o.cle === "aide" && <Compteur n={aClasser} texte="à classer" />}
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}

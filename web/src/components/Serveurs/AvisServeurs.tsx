import React, { useEffect, useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import { useCompte } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { ilYA } from "../Validation/validation";
import { Pictogramme } from "./Serveurs";
import { dernierSigneSiAucun } from "./etat";
import { chargerServeurs } from "./useServeurs";
import styles from "./Serveurs.module.css";

/** Écran 28a, dans « Ça attend après toi » : une lecture par instance connue, sans rien écrire (administrateurs seulement). */
export default function AvisServeurs(): JSX.Element | null {
  const { admin } = useCompte();
  const [dernier, setDernier] = useState<number | null>(null);
  useEffect(() => {
    if (!admin) return;
    let actif = true;
    void chargerServeurs()
      .then((s) => s.lireInstances())
      .then((i) => actif && setDernier(dernierSigneSiAucun(i, Date.now())))
      .catch((e) => signalerErreur("serveurs.avis", e, { annonce: false }));
    return () => {
      actif = false;
    };
  }, [admin]);
  return dernier === null ? null : <VueAvis dernier={dernier} />;
}

export const VueAvis = ({ dernier }: { dernier: number }): JSX.Element => (
  <div role="alert" className={styles.avis}>
    <Pictogramme etat="muette" taille={20} />
    <div>
      <strong>Aucun serveur de correction en ligne</strong>
      <br />
      Dernier signe de vie il y a {ilYA(dernier, Date.now())}. Les nouvelles remises attendent le retour d'un serveur.
    </div>
    <Link className="button button--secondary button--sm" to="/mon-espace/administration?onglet=serveurs">
      Voir les serveurs
    </Link>
  </div>
);

import React, { useEffect, useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import { useCompte } from "../Compte/CompteContext";
import { signalerErreur } from "../Erreurs/signalerErreur";
import { ilYA } from "../Validation/validation";
import { Pictogramme } from "./Serveurs";
import { avisSiAucun } from "./etat";
import { chargerServeurs } from "./useServeurs";
import styles from "./Serveurs.module.css";

/** Écran 28a, dans « Ça attend après toi » : une lecture par serveur connu, sans rien écrire (administrateurs seulement). */
export default function AvisServeurs(): JSX.Element | null {
  const { admin } = useCompte();
  const [avis, setAvis] = useState<ReturnType<typeof avisSiAucun>>(null);
  useEffect(() => {
    if (!admin) return;
    let actif = true;
    void chargerServeurs()
      .then((s) => s.lireServeurs())
      .then((s) => actif && setAvis(avisSiAucun(s, Date.now())))
      .catch((e) => signalerErreur("serveurs.avis", e, { annonce: false }));
    return () => {
      actif = false;
    };
  }, [admin]);
  return avis && <VueAvis {...avis} />;
}

export const VueAvis = ({ genre, dernier }: { genre: "inactifs" | "panne"; dernier: number }): JSX.Element => (
  <div role="alert" className={styles.avis}>
    <Pictogramme etat={genre === "panne" ? "muet" : "desactive"} taille={20} />
    <div>
      <strong>{genre === "panne" ? "Aucun serveur de correction en ligne" : "Aucun serveur de correction activé"}</strong>
      <br />
      {genre === "panne"
        ? `Dernier signe de vie il y a ${ilYA(dernier, Date.now())}. Les nouvelles remises attendent le retour d'un serveur.`
        : "Les nouvelles remises attendent que tu en actives un."}
    </div>
    <Link className="button button--secondary button--sm" to="/mon-espace/administration?onglet=serveurs">
      Voir les serveurs
    </Link>
  </div>
);

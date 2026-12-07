import React, { useEffect, useState } from "react";
import type { ReactNode } from "react";
import styles from "./styles.module.css";

/**
 * Consignes de l'accueil, ouvertes à la première visite puis repliées aux visites suivantes.
 * Le choix de la personne (ouvrir ou replier) est retenu dans le navigateur.
 *
 * Pour éviter que les consignes s'affichent puis disparaissent au chargement, un court script
 * dans <head> (headTags de docusaurus.config.js) pose l'attribut ATTRIBUT sur <html> avant
 * l'affichage ; le CSS masque le contenu d'après cet attribut.
 */
export const CLE = "sn1-accueil-consignes"; // valeurs : "vues" | "repliees" | "ouvertes"
export const ATTRIBUT = "data-consignes-repliees";

export default function ConsignesAccueil({ children }: { children: ReactNode }): JSX.Element {
  const [repliees, setRepliees] = useState(false);

  useEffect(() => {
    try {
      // Première visite : on note le passage, les consignes resteront ouvertes cette fois-ci.
      if (!window.localStorage.getItem(CLE)) window.localStorage.setItem(CLE, "vues");
    } catch {
      // Stockage indisponible : les consignes restent ouvertes.
    }
    setRepliees(document.documentElement.hasAttribute(ATTRIBUT));
  }, []);

  const basculer = () => {
    const suivant = !repliees;
    setRepliees(suivant);
    document.documentElement.toggleAttribute(ATTRIBUT, suivant);
    try {
      window.localStorage.setItem(CLE, suivant ? "repliees" : "ouvertes");
    } catch {
      // Choix non retenu : sans conséquence.
    }
  };

  return (
    <section className={styles.consignes}>
      <button
        type="button"
        className={styles.bascule}
        aria-expanded={!repliees}
        aria-controls="consignes-accueil"
        onClick={basculer}
      >
        <span aria-hidden="true">📌</span> Consignes du cours
        <span className={styles.resume}>{repliees ? "(IA, avant et pendant chaque séance)" : ""}</span>
        <span className={styles.chevron} aria-hidden="true">{repliees ? "▸" : "▾"}</span>
      </button>
      <div id="consignes-accueil" className={styles.contenu}>
        {children}
      </div>
    </section>
  );
}

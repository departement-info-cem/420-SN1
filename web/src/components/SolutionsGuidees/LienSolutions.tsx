import React, { type JSX, useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import { ancreRencontre } from "./ancre";
import { solutionsGuidees } from "./donnees";
import styles from "./styles.module.css";

/**
 * Lien discret de l'espace étudiant vers la page des solutions guidées (/mon-espace/solutions) : un clic de plus,
 * pour que les solutions ne soient pas la première chose qu'on voit en arrivant.
 * Arrivée par le lien d'une rencontre (/mon-espace#solutions-r02) : le lien mène à la liste de cette rencontre.
 */
export default function LienSolutions(): JSX.Element {
  const [rencontre, setRencontre] = useState<number | null>(null);

  useEffect(() => {
    const ancre = decodeURIComponent(window.location.hash.slice(1));
    setRencontre(solutionsGuidees.find((r) => ancreRencontre(r.rencontre) === ancre)?.rencontre ?? null);
  }, []);

  return (
    <div className={styles.lien}>
      <span className={styles.lienTexte}>
        <span aria-hidden="true">📺</span> Bloqué depuis un bon moment sur un exercice?
        <br />
        Pense d'abord à en parler à ton enseignant·e; les solutions guidées pas à pas sont aussi rangées ici.
      </span>
      <Link
        className="button button--secondary button--sm"
        to={rencontre ? `/mon-espace/solutions#${ancreRencontre(rencontre)}` : "/mon-espace/solutions"}
      >
        {rencontre ? `Solutions guidées de la rencontre ${rencontre}` : "Solutions guidées"}
      </Link>
    </div>
  );
}

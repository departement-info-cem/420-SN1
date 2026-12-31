import React, { type JSX, type ReactNode } from "react";
import clsx from "clsx";
import { NATURES, type Nature } from "./types";
import styles from "./Evaluations.module.css";

/** En-tête des pages d'évaluation; `children` : à droite du titre. */
export default function Entete({ titre, sousTitre, surtitre = "Évaluations", children }: { titre: string; sousTitre?: string; surtitre?: string; children?: ReactNode }): JSX.Element {
  return (
    <div className={clsx(styles.entete, styles.entetePage)}>
      <div>
        <div className={styles.surtitre}>{surtitre}</div>
        <h1>{titre}</h1>
        {sousTitre && <p className={styles.sousTitrePage}>{sousTitre}</p>}
      </div>
      {children}
    </div>
  );
}

export function EtiquetteNature({ nature }: { nature: Nature }): JSX.Element {
  return <span className={nature === "sommative" ? styles.etiquetteSommatif : styles.etiquetteFormatif}>{NATURES[nature]}</span>;
}

import React, { type JSX } from "react";
import styles from "./Exercices.module.css";
import type { Statut } from "./types";

export function IconeStatut({ statut, taille = 16 }: { statut: Statut; taille?: number }): JSX.Element {
  const commun = { width: taille, height: taille, viewBox: "0 0 16 16", "aria-hidden": true, className: styles.iconeStatut } as const;
  switch (statut) {
    case "parfait":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="7" fill="var(--ex-parfait)" />
          <path d="M4.6 8.3l2.2 2.2 4.6-4.8" fill="none" stroke="var(--ex-fond)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "a-ameliorer":
      return (
        <svg {...commun}>
          <path d="M8 1.3l7.2 13H.8z" fill="var(--ex-revoir-icone)" strokeLinejoin="round" />
          <path d="M8 5.8v4M8 11.7v.3" stroke="#1b1b1d" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "erreur":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="7" fill="var(--ex-erreur)" />
          <path d="M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2" stroke="var(--ex-fond)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "en-correction":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="6.3" fill="none" stroke="var(--ex-correction)" strokeWidth="1.6" />
          <path d="M8 4.6V8l2.3 1.6" fill="none" stroke="var(--ex-correction)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "remis":
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="7" fill="var(--ex-remis)" />
          <path d="M8 11.5V5M5.3 7.6L8 4.9l2.7 2.7" fill="none" stroke="var(--ex-fond)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg {...commun}>
          <circle cx="8" cy="8" r="6.2" fill="none" stroke="var(--ex-neutre)" strokeWidth="1.5" strokeDasharray="2.6 2.2" />
        </svg>
      );
  }
}

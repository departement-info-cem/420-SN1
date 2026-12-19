import React from "react";
import type { ReactNode } from "react";
import clsx from "clsx";
import { useExercices } from "../Exercices/ExercicesContext";
import styles from "../Exercices/Exercices.module.css";

/**
 * Ouvre la fenêtre de consentement par-dessus la page courante (sans la quitter). S'affiche comme un lien.
 */
export default function LienConsentement({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  const { ouvrirConsentement } = useExercices();
  return (
    <button type="button" className={clsx(styles.lien, className)} aria-haspopup="dialog" onClick={ouvrirConsentement}>
      {children}
    </button>
  );
}

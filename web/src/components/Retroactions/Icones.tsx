import React, { type JSX } from "react";
import clsx from "clsx";
import styles from "./styles.module.css";

const ETOILE = "M12 2.6 14.96 8.6 21.6 9.57 16.8 14.24 17.93 20.86 12 17.74 6.07 20.86 7.2 14.24 2.4 9.57 9.04 8.6Z";

export function Etoiles({ note, taille = 13 }: { note: number; taille?: number }): JSX.Element {
  return (
    <span className={styles.etoiles} role="img" aria-label={`${note} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width={taille}
          height={taille}
          aria-hidden="true"
          fill={i <= note ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.4"
        >
          <path d={ETOILE} />
        </svg>
      ))}
    </span>
  );
}

export function Stylo(): JSX.Element {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

/** Flèche de tri : vers le haut ou vers le bas. */
export function Fleche({ haut }: { haut: boolean }): JSX.Element {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={haut ? "M6 10V2M3 5l3-3 3 3" : "M6 2v8M3 7l3 3 3-3"} />
    </svg>
  );
}

/** Chevron vers la droite, tourné vers le bas quand la section est ouverte. */
export function Chevron({ ouvert }: { ouvert: boolean }): JSX.Element {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={clsx(styles.chevron, ouvert && styles.chevronOuvert)}
    >
      <path
        d="M4 2 L8 6 L4 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Petit triangle d'un menu déroulant. */
export function Triangle({ ouvert }: { ouvert: boolean }): JSX.Element {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ transform: ouvert ? "rotate(180deg)" : "none", transition: "transform .15s", opacity: 0.7 }}
    >
      <path d="M2 4l4 4 4-4" />
    </svg>
  );
}

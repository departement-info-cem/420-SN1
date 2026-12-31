import React, { type JSX } from "react";
import clsx from "clsx";
import { dateLisible } from "../Exercices/calculs";
import type { Etape } from "./journal";
import styles from "./Journal.module.css";

const ICONES: Record<Etape["genre"], string> = {
  "consultation-solution": "▶️",
  "consultation-comparaison": "🔍",
  "consultation-erreurs": "🛠️",
  "consultation-reponse": "💡",
  prediction: "✍️",
  depot: "📥",
};

/** Événements du journal et premières remises, du plus récent au plus ancien. */
export default function Chronologie({ etapes }: { etapes: readonly Etape[] }): JSX.Element {
  return (
    <ol className={styles.chronologie}>
      {etapes.map((e) => (
        <li key={e.cle} className={clsx(e.genre === "depot" && styles.depot)}>
          <span aria-hidden="true">{ICONES[e.genre]}</span>
          <div>
            <div>
              {e.texte}
              {e.moment === "avant" && <span className={clsx(styles.moment, styles.avant)}>avant la remise</span>}
              {e.moment === "apres" && <span className={styles.moment}>après la remise</span>}
              {e.resultat && <span className={styles.moment}>{e.resultat === "reussie" ? "bien prédit" : "pas bien prédit"}</span>}
            </div>
            <time className={styles.date} dateTime={new Date(e.date).toISOString()}>
              {dateLisible(e.date)}
            </time>
          </div>
        </li>
      ))}
    </ol>
  );
}

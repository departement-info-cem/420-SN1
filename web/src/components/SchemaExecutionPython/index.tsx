import React, { useState } from "react";
import styles from "./styles.module.css";

export default function SchemaExecutionPython() {
  const [avecPrint, setAvecPrint] = useState(false);

  return (
    <figure className={styles.schema} aria-label="Du script Python à l’affichage dans le terminal">
      <div className={styles.etapes} aria-live="polite" aria-atomic="true">
        <div className={styles.etape}>
          <strong>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h5" />
            </svg>
            Fichier calcul.py
          </strong>
          <code>
            {avecPrint && <><span className={styles.fonction}>print</span>(</>}
            <span className={styles.nombre}>30</span> + <span className={styles.nombre}>50</span>
            {avecPrint && ")"}
          </code>
        </div>
        <span className={styles.fleche} aria-hidden="true">→</span>
        <div className={styles.etape}>
          <strong>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <path d="m10 8 6 4-6 4z" />
            </svg>
            Interpréteur Python
          </strong>
          <div className={styles.calcul}>30 + 50 = 80</div>
        </div>
        <span className={styles.fleche} aria-hidden="true">→</span>
        <div className={styles.etape}>
          <strong>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m6 9 3 3-3 3 M12 15h5" />
            </svg>
            Terminal
          </strong>
          <div className={styles.terminal}>
            {avecPrint ? "80" : <em>Rien ne s’affiche</em>}
          </div>
        </div>
      </div>
      <figcaption>
        <button type="button" onClick={() => setAvecPrint(!avecPrint)}>
          {avecPrint ? "Retirer print()" : "Ajouter print()"}
        </button>
        <span>Python obtient toujours 80. Dans un script, <code>print()</code> sert à afficher le résultat.</span>
      </figcaption>
    </figure>
  );
}

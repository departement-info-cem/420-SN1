import React, { useEffect, useRef, useState, type JSX, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./Cle.module.css";

/** Fenêtre modale de la clé (création, saisie, explications). « vue » : change quand le contenu est remplacé. */
export default function Fenetre({
  titreId,
  vue,
  bloquee = false,
  etroite = false,
  fermer,
  children,
}: {
  titreId: string;
  vue?: string | number;
  bloquee?: boolean;
  etroite?: boolean;
  fermer: () => void;
  children: ReactNode;
}): JSX.Element {
  const boite = useRef<HTMLDivElement>(null);
  const [origine] = useState(() => document.activeElement as HTMLElement | null);

  // Le focus entre dans la fenêtre (sauf si un champ l'a déjà pris), puis revient au bouton qui l'a ouverte.
  useEffect(() => {
    if (!boite.current?.contains(document.activeElement)) boite.current?.focus();
  }, [vue]);
  useEffect(() => () => origine?.focus?.(), [origine]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !bloquee) fermer();
    };
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, [bloquee, fermer]);

  return createPortal(
    <div className={styles.fond} role="presentation">
      <div ref={boite} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titreId} className={etroite ? `${styles.modale} ${styles.modaleEtroite}` : styles.modale}>
        <button type="button" className={styles.fermer} aria-label="Fermer" onClick={fermer} disabled={bloquee}>
          ×
        </button>
        {children}
      </div>
    </div>,
    document.body,
  ) as JSX.Element;
}

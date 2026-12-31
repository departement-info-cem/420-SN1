import React, { useEffect, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from "react";
import styles from "./Exercices.module.css";

const MARGE = 8;

/** Petite fenêtre sous une case du tableau (`ancre`). Échap, un clic ailleurs ou un défilement la ferme. */
export default function FenetreAncree({ ancre, nom, fermer, largeur: voulue = 300, children }: { ancre: DOMRect; /** Lu par les lecteurs d'écran. */ nom: string; fermer: () => void; /** En pixels; réduite au besoin sur un téléphone. */ largeur?: number; children: ReactNode }): JSX.Element {
  const boite = useRef<HTMLDivElement>(null);
  const [haut, setHaut] = useState(ancre.bottom + 6);
  // Remontée au besoin, pour rester entière à l'écran.
  useLayoutEffect(() => {
    const hauteur = boite.current?.offsetHeight ?? 0;
    setHaut(Math.max(MARGE, Math.min(ancre.bottom + 6, window.innerHeight - hauteur - MARGE)));
  }, [ancre, children]);
  useEffect(() => {
    boite.current?.focus({ preventScroll: true });
    const touche = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    const clic = (e: MouseEvent) => !boite.current?.contains(e.target as Node) && fermer();
    // Position fixe (sous la case) : la fenêtre se ferme si la page ou le tableau défile.
    const defilement = (e: Event) => !boite.current?.contains(e.target as Node) && fermer();
    document.addEventListener("keydown", touche);
    document.addEventListener("mousedown", clic);
    window.addEventListener("scroll", defilement, true);
    return () => {
      document.removeEventListener("keydown", touche);
      document.removeEventListener("mousedown", clic);
      window.removeEventListener("scroll", defilement, true);
    };
  }, [fermer]);
  const largeur = Math.min(voulue, window.innerWidth - 2 * MARGE);
  const gauche = Math.max(MARGE, Math.min(ancre.left + ancre.width / 2 - largeur / 2, window.innerWidth - largeur - MARGE));
  return (
    <div ref={boite} className={styles.fenetreCellule} role="dialog" aria-label={nom} tabIndex={-1} style={{ top: haut, left: gauche, width: largeur }}>
      {children}
    </div>
  );
}

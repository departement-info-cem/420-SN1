import React, { useEffect, useRef, type JSX } from "react";
import { useLocation } from "@docusaurus/router";
import styles from "./Exercices.module.css";

/** Ouvre les onglets (imbriqués) et les blocs repliés qui cachent un élément. */
function devoiler(element: HTMLElement): void {
  const caches: HTMLElement[] = [];
  for (let p = element.parentElement; p; p = p.parentElement) if (p.matches('[role="tabpanel"], details')) caches.unshift(p);
  for (const p of caches) {
    if (p instanceof HTMLDetailsElement) p.open = true;
    else if (p.hidden) {
      const rang = Array.from(p.parentElement?.children ?? []).filter((e) => e.matches('[role="tabpanel"]')).indexOf(p);
      const onglets = p.parentElement?.parentElement?.querySelector(':scope > [role="tablist"]');
      (onglets?.children[rang] as HTMLElement | undefined)?.click();
    }
  }
}

/**
 * Ancre d'une activité (exercice ou questionnaire) placée dans les onglets d'une page de cours : un lien « #id » ouvre les
 * bons onglets, puis défile jusqu'à l'activité (page « Mes notions », exercices à reprendre d'une rencontre).
 */
export default function AncreActivite({ id }: { id: string }): JSX.Element {
  // key : un deuxième clic sur le même lien y ramène aussi.
  const { hash, key } = useLocation();
  const ancre = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (hash.slice(1) !== id) return undefined;
    // Les onglets choisis par l'adresse ou mémorisés s'affichent d'abord.
    const ouvrir = window.setTimeout(() => {
      if (ancre.current) devoiler(ancre.current);
      // Pas annulé avec l'effet : choisir un onglet récrit l'adresse sans son ancre, donc relance l'effet.
      window.setTimeout(() => ancre.current?.scrollIntoView({ block: "start" }), 200);
    }, 350);
    return () => window.clearTimeout(ouvrir);
  }, [hash, id, key]);
  return <span ref={ancre} id={id} className={styles.ancreActivite} />;
}

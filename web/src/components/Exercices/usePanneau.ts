import { useEffect, useRef, type RefObject } from "react";

/**
 * Comportement d'un panneau à droite (dialogue modal) : focus sur le titre à l'ouverture, gardé dans le panneau, Échap pour
 * fermer, page derrière immobile, focus rendu à la fermeture.
 */
export function usePanneau(fermer: () => void): { panneau: RefObject<HTMLDivElement>; titre: RefObject<HTMLHeadingElement> } {
  const panneau = useRef<HTMLDivElement>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  const fermerRef = useRef(fermer);
  fermerRef.current = fermer;

  useEffect(() => {
    const precedent = document.activeElement as HTMLElement | null;
    titre.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") return fermerRef.current();
      if (e.key !== "Tab" || !panneau.current) return;
      const elements = panneau.current.querySelectorAll<HTMLElement>("button, a[href]");
      const premier = elements[0];
      const dernier = elements[elements.length - 1];
      if (e.shiftKey && (document.activeElement === premier || document.activeElement === titre.current)) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener("keydown", touche);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", touche);
      document.body.style.overflow = "";
      precedent?.focus?.();
    };
  }, []);
  return { panneau, titre };
}

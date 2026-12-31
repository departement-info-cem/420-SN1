import { useLayoutEffect, useState, type RefObject } from "react";

/**
 * Vrai quand le tableau, avec ses noms de colonnes à l'horizontale, est plus large que `zone` (son conteneur défilant).
 * `contenu` change avec les colonnes ou l'apparition du tableau : nouvelle mesure.
 */
export function useTableauSerre(zone: RefObject<HTMLElement | null>, contenu: string): boolean {
  // `requis` : largeur à partir de laquelle l'horizontale entre de nouveau.
  const [serre, setSerre] = useState<{ contenu: string; requis: number } | null>(null);
  const requis = serre?.contenu === contenu ? serre.requis : undefined;
  useLayoutEffect(() => {
    const z = zone.current;
    if (!z) return undefined;
    const mesurer = () => {
      // Page cachée : rien à mesurer.
      if (!z.clientWidth) return;
      if (requis === undefined) {
        if (z.scrollWidth > z.clientWidth + 1) setSerre({ contenu, requis: z.scrollWidth });
      } else if (z.clientWidth >= requis) setSerre(null);
    };
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(z);
    // Le tableau aussi : il s'élargit si les noms des étudiant·es sont déchiffrés.
    if (z.firstElementChild) observateur.observe(z.firstElementChild);
    return () => observateur.disconnect();
  }, [zone, contenu, requis]);
  return requis !== undefined;
}

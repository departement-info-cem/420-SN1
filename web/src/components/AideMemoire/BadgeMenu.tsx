import { useEffect, useRef } from "react";
import { useHistory } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { THEME_A_CLASSER } from "@site/src/data/aideMemoire";
import { useAideMemoire } from "./AideMemoireContext";

/**
 * Badge « blocs à classer » sur les liens vers l'aide-mémoire (barre du haut et menu de gauche).
 *
 * - Compte les blocs encore dans « À classer » : il disparaît quand la feuille est organisée.
 * - Pulse brièvement quand un bloc est épinglé (confirmation sans quitter la rencontre).
 * - Tant qu'il y a des blocs à classer, ces liens ouvrent la page en mode « Organiser ».
 * - Absent de la version hors ligne.
 *
 * Le badge est dessiné en CSS (src/css/custom.css) à partir d'attributs posés sur <html> :
 * data-am-a-classer (présent s'il y a des blocs à classer) et la variable --am-a-classer (le nombre).
 * Ainsi, il suit les liens même quand Docusaurus les recrée (changement de page, menu mobile).
 *
 * Pose aussi data-am-disponible sur <html> quand une personne autorisée est connectée : sans lui, l'entrée
 * « Mon aide-mémoire » du menu de gauche est cachée (custom.css).
 */
export default function BadgeMenu(): null {
  const { disponible, pret, aideMemoire } = useAideMemoire();
  const horsLigne = !!useDocusaurusContext().siteConfig.customFields?.horsLigne;
  const history = useHistory();
  const cheminPage = useBaseUrl("/aidememoire/mon-aide-memoire");
  const nombre = aideMemoire.sections.find((s) => s.id === THEME_A_CLASSER)?.elements.length ?? 0;
  const precedent = useRef<number | null>(null);

  // Entrée « Mon aide-mémoire » du menu : affichée seulement pour une personne connectée.
  useEffect(() => {
    const html = document.documentElement;
    if (disponible && !horsLigne) html.dataset.amDisponible = "";
    else delete html.dataset.amDisponible;
  }, [disponible, horsLigne]);

  // Nombre affiché par le badge.
  useEffect(() => {
    const html = document.documentElement;
    if (horsLigne || !pret || nombre === 0) {
      delete html.dataset.amAClasser;
      html.style.removeProperty("--am-a-classer");
      return;
    }
    html.dataset.amAClasser = String(nombre);
    html.style.setProperty("--am-a-classer", `"${nombre > 99 ? "99+" : nombre}"`);
  }, [horsLigne, pret, nombre]);

  // Pulsation quand le nombre augmente (un bloc vient d'être épinglé).
  useEffect(() => {
    if (horsLigne || !pret) return undefined;
    const avant = precedent.current;
    precedent.current = nombre;
    if (avant === null || nombre <= avant) return undefined;
    const html = document.documentElement;
    html.classList.remove("am-badge-pulse");
    void html.offsetWidth; // relance l'animation si elle était déjà en cours
    html.classList.add("am-badge-pulse");
    const minuterie = window.setTimeout(() => html.classList.remove("am-badge-pulse"), 900);
    return () => window.clearTimeout(minuterie);
  }, [horsLigne, pret, nombre]);

  // Blocs à classer : les liens du menu mènent directement au mode « Organiser ».
  useEffect(() => {
    if (horsLigne || !pret || nombre === 0) return undefined;
    const surClic = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const lien = (e.target as Element | null)?.closest<HTMLAnchorElement>(".navbar a[href], .menu a[href]");
      if (!lien) return;
      const url = new URL(lien.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname.replace(/\/$/, "") !== cheminPage.replace(/\/$/, "")) {
        return;
      }
      // Capturé avant <Link>, qui ne navigue pas quand l'événement est déjà « defaultPrevented » ;
      // la propagation continue (le menu mobile se referme normalement).
      e.preventDefault();
      history.push(`${cheminPage}?mode=organiser`);
    };
    document.addEventListener("click", surClic, true);
    return () => document.removeEventListener("click", surClic, true);
  }, [horsLigne, pret, nombre, cheminPage, history]);

  return null;
}

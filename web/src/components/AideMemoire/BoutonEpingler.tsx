import React, { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import clsx from "clsx";
import useIsBrowser from "@docusaurus/useIsBrowser";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { useAideMemoire } from "./AideMemoireContext";
import { ancreBloc } from "./registre";
import styles from "./styles.module.css";

/**
 * Bloc de matière épinglable : affiche, au survol (toujours sur écran tactile), un bouton qui ajoute
 * le bloc à l'aide-mémoire personnalisé ou l'en retire. Utilisé par src/theme/Admonition et CodeBlock.
 * Le bouton n'apparaît que pour une personne connectée et autorisée, une fois sa feuille lue (l'aide-mémoire
 * est enregistré dans son compte); jamais dans la version hors-ligne (examen).
 *
 * Le bloc porte l'ancre #am-<id> : le lien « Voir dans la rencontre » de l'aide-mémoire y mène,
 * fait défiler jusqu'au bloc (après le changement d'onglet) et le met brièvement en évidence.
 */
export default function BlocEpinglable({
  amId,
  type,
  children,
}: {
  amId: string;
  type: "admonition" | "code";
  children: ReactNode;
}) {
  const isBrowser = useIsBrowser();
  const horsLigne = !!useDocusaurusContext().siteConfig.customFields?.horsLigne;
  const { disponible, pret, estEpingle, basculer } = useAideMemoire();
  const epingle = pret && estEpingle(amId);
  const ancre = ancreBloc(amId);
  const racine = useRef<HTMLDivElement>(null);
  const [cible, setCible] = useState(false);

  useEffect(() => {
    if (decodeURIComponent(window.location.hash.slice(1)) !== ancre) return undefined;
    // Laisser les onglets (?onglet=) s'afficher avant de défiler.
    const defiler = window.setTimeout(() => {
      racine.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setCible(true);
    }, 350);
    const fin = window.setTimeout(() => setCible(false), 3500);
    return () => {
      window.clearTimeout(defiler);
      window.clearTimeout(fin);
    };
  }, [ancre]);

  return (
    <div
      ref={racine}
      id={ancre}
      className={clsx(styles.bloc, type === "code" ? styles.blocCode : styles.blocAdmonition, cible && styles.blocCible)}
    >
      {children}
      {isBrowser && !horsLigne && disponible && pret && (
        <button
          type="button"
          className={clsx(styles.bouton, epingle && styles.boutonEpingle)}
          onClick={() => basculer(amId)}
          aria-pressed={epingle}
          data-am-id={amId}
          title={epingle ? "Retirer de mon aide-mémoire" : "Ajouter à mon aide-mémoire"}
        >
          {epingle ? "✅" : "📌"}
          <span className={styles.texteBouton}>{epingle ? "Dans mon aide-mémoire" : "Aide-mémoire"}</span>
        </button>
      )}
    </div>
  );
}

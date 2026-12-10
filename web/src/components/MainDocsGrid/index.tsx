import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./MainDocsGrid.module.css";
import { useHistory } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { useColorMode } from "@docusaurus/theme-common";
import { usePluginData } from "@docusaurus/useGlobalData";
import sidebarDocs from "./sidebarDocs";
import ProgressBar from "./ProgressBar";
import ResumeGlobal from "../Exercices/ResumeGlobal";
import { useMonGroupe, formaterDateLongue, formaterDateCourte } from "../MonGroupe";
import { dateDuJour } from "../NavigationRapide/navigationRapide";

// useLayoutEffect ne s'exécute pas au rendu serveur (build) : useEffect évite l'avertissement
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Espace minimal (px) à garder entre l'infobulle et le bord de la fenêtre
const MARGE_INFOBULLE = 8;

export default function MainDocsGrid() {
  const [docs, setDocs] = useState<any[]>([]);
  const [meta, setMeta] = useState<any[]>([]);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(
    null
  );
  // Infobulle ouverte vers le haut quand elle manque de place sous la tuile
  const [tooltipUp, setTooltipUp] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const history = useHistory();
  const baseUrl = useBaseUrl("/");
  // Route des docs telle que configurée pour le plugin docs-metadata (ex : "notes")
  const { routeBasePath = "" } = (usePluginData(
    "docusaurus-plugin-docs-metadata"
  ) ?? {}) as { routeBasePath?: string };
  const { colorMode } = useColorMode();
  // Étudiant connecté : son groupe permet de repérer son prochain cours et ses dates
  const monGroupe = useMonGroupe();

  // Mesure l'infobulle avant l'affichage : si elle dépasse le bas de la fenêtre
  // et qu'il y a plus de place au-dessus, elle s'ouvre vers le haut
  useIsomorphicLayoutEffect(() => {
    const infobulle = tooltipRef.current;
    if (hoveredIndex === null || !infobulle?.parentElement) return;
    const tuile = infobulle.parentElement.getBoundingClientRect();
    const espaceBas = window.innerHeight - tuile.top - MARGE_INFOBULLE;
    const espaceHaut = tuile.bottom - MARGE_INFOBULLE;
    setTooltipUp(
      infobulle.offsetHeight > espaceBas && espaceHaut > espaceBas
    );
  }, [hoveredIndex]);

  useEffect(() => {
    fetch("docsMetadata.json")
      .then((res) => res.json())
      .then((data) => setMeta(data));
  }, []);

  useEffect(() => {
    if (meta.length === 0) return;
    // Pour chaque entrée de la sidebar, trouver le doc correspondant (même si doublon)
    const docsList = sidebarDocs.map((entry: any) => {
      // Retirer le préfixe numérique et le tiret (ex: 01-rencontre1.1 -> rencontre1.1)
      const slug = entry.id.split("/").pop().replace(/^[0-9]+-/, "");
      const doc = meta.find((d: any) => d.id.endsWith(slug));
      return {
        ...doc,
        _sidebarLabel: entry.label,
        _sidebarProps: entry.customProps,
        _sidebarClassName: entry.className,
        _slug: slug,
        _sidebarId: entry.id,
      };
    });
    setDocs(docsList);
  }, [meta]);

  const handleClick = (doc: any) => {
    // Le slug vient de la sidebar : il reste valide même si le doc n’a pas de métadonnées
    const slug = doc?._slug || doc?.id?.replace(/^[0-9]+-/, "");
    if (!slug) return;
    const prefix = routeBasePath ? `${routeBasePath}/` : "";
    history.push(`${baseUrl}${prefix}${slug}`);
  };

  // Vert : cours consacré au TP en classe (customProps.tpEnClasse dans sidebars.js).
  // Les className (ex : remise-tp1) servent aux étiquettes de remise du menu et au lien « Travaux Pratiques ».
  const getBackgroundColor = (doc: any): string => {
    const className: string | undefined = doc._sidebarClassName;
    if (doc._sidebarProps?.tpEnClasse === true) {
      return "var(--remise-tp-bg)";
    }
    if (className && className.includes("examen")) {
      return "var(--examen-bg)";
    }
    return "inherit";
  };

  const formatDateFr = (dateStr: string) => {
    if (!dateStr) return "";
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString("fr-FR", {
      month: "long",
      day: "numeric",
    });
  };

  const resolveDocTitle = (doc: any): string => {
    const frontmatterTitle =
      typeof doc?.title === "string" && doc.title.trim().length > 0
        ? doc.title.trim()
        : undefined;
    const sidebarTitle =
      typeof doc?._sidebarLabel === "string" &&
        doc._sidebarLabel.trim().length > 0
        ? doc._sidebarLabel.trim()
        : undefined;
    const markdownTitle =
      typeof doc?._documentTitle === "string" &&
        doc._documentTitle.trim().length > 0
        ? doc._documentTitle.trim()
        : undefined;

    return frontmatterTitle || sidebarTitle || markdownTitle || doc?.id || "";
  };

  return (
    <>
    <ResumeGlobal />
    <div className={styles.entete}>
    <h2 className={styles.titre} id="calendrier-des-rencontres">Calendrier des rencontres</h2>
    <p className={styles.legende} aria-label="Légende des couleurs des tuiles">
      <span><span className={`${styles.pastille} ${styles.pastilleTp}`} /> Cours consacré au TP</span>
      <span><span className={`${styles.pastille} ${styles.pastilleExamen}`} /> Examen</span>
      {monGroupe?.prochain && (
        <span><span className={`${styles.pastille} ${styles.pastilleProchain}`} /> Ton prochain cours</span>
      )}
    </p>
    </div>
    <div
      className={
        styles.gridContainer +
        (colorMode === "dark"
          ? ` ${styles.gridContainerDark}`
          : ` ${styles.gridContainerLight}`)
      }
    >
      {docs.map((doc, i) => {
        const calendrier = doc._sidebarProps?.calendrier;
        // Calendrier de l'étudiant connecté : date de son groupe pour ce cours
        const maDate: string | undefined = monGroupe?.dates[doc._sidebarId];
        const estProchain = !!monGroupe?.prochain && monGroupe.prochain.id === doc._sidebarId;
        const estPasse = !!maDate && !estProchain && maDate < (monGroupe?.prochain?.date ?? "9999");
        const estAujourdhui = estProchain && maDate === dateDuJour();
        const tooltip = doc._sidebarProps?.tooltip;
        // Déterminer la position du tooltip (droite ou gauche)
        let tooltipSide: "left" | "right" = "right";
        if (hoveredIndex === i && tooltipPos) {
          const tooltipWidth = 200; // px, valeur approximative
          if (tooltipPos.x + tooltipWidth > window.innerWidth) {
            tooltipSide = "left";
          }
        }
        return (
          <div
            key={i}
            className={
              styles.gridItem +
              (estProchain ? ` ${styles.prochain}` : "") +
              (estPasse ? ` ${styles.passe}` : "")
            }
            aria-current={estProchain ? "date" : undefined}
            style={{
              backgroundColor: getBackgroundColor(doc),
              color: doc._sidebarProps?.color || "inherit",
              position: "relative",
            }}
            onClick={() => handleClick(doc)}
            onMouseEnter={(e) => {
              if (tooltip !== "cache") {
                setTooltipUp(false);
                setHoveredIndex(i);
                const rect = (
                  e.currentTarget as HTMLElement
                ).getBoundingClientRect();
                setTooltipPos({ x: rect.right + 8, y: rect.top });
              }
            }}
            onMouseLeave={() => {
              if (tooltip !== "cache") {
                setHoveredIndex(null);
                setTooltipPos(null);
              }
            }}
          >
            <div>
              {estProchain && (
                <span className={styles.etiquetteProchain}>
                  {estAujourdhui ? "Aujourd'hui" : `Prochain cours · ${formaterDateCourte(maDate!)}`}
                </span>
              )}
              <h3>{resolveDocTitle(doc)}</h3>
              <p>{doc?.description || ""}</p>
            </div>
            <div>
              {typeof doc?._sidebarProps?.avancement === "number" && (

                <ProgressBar value={doc._sidebarProps.avancement} />
              )}
              <p className={styles.avancement}>
                {typeof doc?._sidebarProps?.avancementLabel === "string" && doc._sidebarProps.avancementLabel}
                {/* Rythme suggéré, pas l'avancement réel de l'étudiant */}
                {typeof doc?._sidebarProps?.avancement === "number" && (
                  <> · viser {Math.round(doc._sidebarProps.avancement * 100)} %</>)}
              </p>


            </div>
            {hoveredIndex === i && calendrier && (
              <div
                ref={tooltipRef}
                className={
                  styles.tooltip +
                  (tooltipUp ? " " + styles.tooltipUp : "") +
                  (colorMode === "dark"
                    ? " " + styles.tooltipDark
                    : " " + styles.tooltipLight) +
                  (tooltipSide === "left"
                    ? " " + styles.tooltipLeft
                    : " " + styles.tooltipRight)
                }
              >
                <strong>Calendrier :</strong>
                {maDate ? (
                  <p style={{ margin: 0, whiteSpace: "nowrap" }}>
                    Groupe {monGroupe!.groupe} : {formaterDateLongue(maDate)}
                  </p>
                ) : (
                <ul style={{ margin: 0, paddingLeft: 16, whiteSpace: "nowrap" }}>
                  {Object.entries(calendrier).map(([nom, groupedate]) => (
                    (groupedate as Array<Record<string, string>>).map((groupeObj, index) => {
                      const [groupe, date] = Object.entries(groupeObj)[0];
                      return (
                        <li key={index} style={{ whiteSpace: "nowrap" }}>
                          {nom} - {groupe} : {formatDateFr(date)}
                        </li>
                      );
                    })
                  ))}
                </ul>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
    </>
  );
}

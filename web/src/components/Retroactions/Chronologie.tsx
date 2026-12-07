import React, { type JSX, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JOUR, decalage, formaterJour, type Retroaction } from "./donnees";
import styles from "./styles.module.css";

/** Durée minimale de la chronologie (elle remonte plus loin si des rétroactions sont plus anciennes). */
export const PERIODE_JOURS = 90;

// Géométrie du graphique (unités du viewBox).
const L = 1340;
const H = 204;
const MARGE = 40;
const LARGEUR = L - 2 * MARGE;
const NUAGE_HAUT = 26;
const NUAGE_H = 94;
const DENSITE_HAUT = NUAGE_HAUT + NUAGE_H + 5;
const DENSITE_H = 42;
const AXE_Y = DENSITE_HAUT + DENSITE_H + 4;
const CADRE_H = NUAGE_H + 8 + DENSITE_H + 12;

type Prise = "debut" | "fin" | "fenetre";

interface Props {
  debut: number;
  fin: number;
  changerPeriode: (debut: number, fin: number) => void;
  items: Retroaction[];
  survol: string | null;
  setSurvol: (id: string | null) => void;
  /** Début et fin de l'axe (ms). */
  origine: number;
  maintenant: number;
}

/**
 * Chronologie de toutes les rétroactions (90 jours au moins) : nuage de points (une rétroaction par point, hauteur = note), barres de
 * densité par jour et fenêtre de la période affichée, réglable en glissant ses poignées ou la fenêtre entière.
 */
export default function Chronologie({
  debut,
  fin,
  changerPeriode,
  items,
  survol,
  setSurvol,
  origine,
  maintenant,
}: Props): JSX.Element {
  const svgRef = useRef<SVGSVGElement>(null);
  const [prise, setPrise] = useState<Prise | null>(null);
  const nbJours = Math.max(1, Math.ceil((maintenant - origine) / JOUR));
  // Une graduation par semaine, ou moins souvent si l'axe est long (une quinzaine au plus).
  const pas = 7 * Math.max(1, Math.ceil(nbJours / 7 / 15));

  const versX = useCallback(
    (ts: number) => MARGE + Math.max(0, Math.min(1, (ts - origine) / (maintenant - origine))) * LARGEUR,
    [origine, maintenant],
  );
  const versTs = useCallback(
    (x: number) => origine + Math.max(0, Math.min(1, (x - MARGE) / LARGEUR)) * (maintenant - origine),
    [origine, maintenant],
  );
  const versY = (note: number) => NUAGE_HAUT + NUAGE_H - ((note - 0.5) / 5) * NUAGE_H;

  // Nombre de rétroactions par jour et par note.
  const jours = useMemo(() => {
    const comptes = Array.from({ length: nbJours }, () => [0, 0, 0, 0, 0]);
    items.forEach((r) => {
      const j = Math.floor((new Date(r.submittedAt).getTime() - origine) / JOUR);
      if (j >= 0 && j < nbJours) comptes[j][r.rating - 1] += 1;
    });
    return comptes;
  }, [items, origine, nbJours]);
  const maxJour = Math.max(1, ...jours.map((c) => c.reduce((s, x) => s + x, 0)));

  useEffect(() => {
    if (!prise) return;
    const deplacer = (e: PointerEvent) => {
      const rect = svgRef.current!.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (L / rect.width);
      if (prise === "debut") changerPeriode(Math.min(fin - JOUR, versTs(x)), fin);
      else if (prise === "fin") changerPeriode(debut, Math.max(debut + JOUR, versTs(x)));
      else {
        const duree = fin - debut;
        let d = versTs(x) - duree / 2;
        let f = d + duree;
        if (d < origine) [d, f] = [origine, origine + duree];
        if (f > maintenant) [d, f] = [maintenant - duree, maintenant];
        changerPeriode(d, f);
      }
    };
    const lacher = () => setPrise(null);
    window.addEventListener("pointermove", deplacer);
    window.addEventListener("pointerup", lacher);
    return () => {
      window.removeEventListener("pointermove", deplacer);
      window.removeEventListener("pointerup", lacher);
    };
  }, [prise, debut, fin, versTs, changerPeriode, origine, maintenant]);

  const saisir = (p: Prise) => (e: React.PointerEvent) => {
    e.preventDefault();
    setPrise(p);
  };

  const debutX = versX(debut);
  const finX = versX(fin);
  const graduations = [];
  for (let j = 0; j <= nbJours; j += pas) {
    const ts = origine + j * JOUR;
    graduations.push({ ts, x: versX(ts) });
  }

  return (
    <div className={styles.chronologie} style={{ userSelect: prise ? "none" : "auto", touchAction: "none" }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${L} ${H}`}
        role="img"
        aria-label="Chronologie des rétroactions"
        style={{ cursor: prise ? "grabbing" : "default" }}
      >
        <rect x={MARGE} y={NUAGE_HAUT} width={LARGEUR} height={NUAGE_H} fill="var(--grille)" opacity={0.5} rx="6" />

        {[1, 2, 3, 4, 5].map((n) => (
          <g key={n}>
            <line
              x1={MARGE}
              x2={MARGE + LARGEUR}
              y1={versY(n)}
              y2={versY(n)}
              stroke="var(--grille)"
              strokeDasharray="3 3"
            />
            <text
              x={MARGE - 8}
              y={versY(n)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize="10"
              fill="var(--encre-3)"
              fontFamily="var(--mono)"
            >
              {n}★
            </text>
          </g>
        ))}

        {jours.map((comptes, j) => {
          const total = comptes.reduce((s, x) => s + x, 0);
          if (!total) return null;
          const x0 = MARGE + (j / nbJours) * LARGEUR;
          const largeurJour = LARGEUR / nbJours;
          const hauteur = (total / maxJour) * DENSITE_H;
          let y = DENSITE_HAUT + DENSITE_H - hauteur;
          return (
            <g key={j}>
              {comptes.map((c, i) => {
                if (!c) return null;
                const h = (c / total) * hauteur;
                const rect = (
                  <rect
                    key={i}
                    x={x0 + 1}
                    y={y}
                    width={Math.max(0, largeurJour - 1)}
                    height={h}
                    fill={`var(--r${i + 1})`}
                    opacity={0.85}
                  />
                );
                y += h;
                return rect;
              })}
            </g>
          );
        })}

        {items.map((r) => {
          const ts = new Date(r.submittedAt).getTime();
          const dedans = ts >= debut && ts <= fin;
          return (
            <circle
              key={r.id}
              cx={versX(ts)}
              cy={versY(r.rating) + decalage(r.id, 16)}
              r={survol === r.id ? 5 : dedans ? 2.8 : 2}
              fill={`var(--r${r.rating})`}
              opacity={dedans ? (r.comment ? 0.95 : 0.55) : 0.18}
              stroke={survol === r.id ? "var(--encre)" : "none"}
              strokeWidth={1.2}
              onMouseEnter={() => setSurvol(r.id)}
              onMouseLeave={() => setSurvol(null)}
              style={{ cursor: "pointer" }}
            />
          );
        })}

        {/* Hors de la période : voilé */}
        <rect
          x={MARGE}
          y={NUAGE_HAUT - 8}
          width={debutX - MARGE}
          height={CADRE_H}
          fill="var(--voile)"
          pointerEvents="none"
        />
        <rect
          x={finX}
          y={NUAGE_HAUT - 8}
          width={MARGE + LARGEUR - finX}
          height={CADRE_H}
          fill="var(--voile)"
          pointerEvents="none"
        />

        <rect
          x={debutX}
          y={NUAGE_HAUT - 8}
          width={finX - debutX}
          height={CADRE_H}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          pointerEvents="stroke"
          onPointerDown={saisir("fenetre")}
          style={{ cursor: prise === "fenetre" ? "grabbing" : "grab" }}
        />

        {graduations.map((g, i) =>
          Math.abs(g.x - debutX) < 26 || Math.abs(g.x - finX) < 26 ? null : (
            <g key={i}>
              <line
                x1={g.x}
                x2={g.x}
                y1={DENSITE_HAUT + DENSITE_H}
                y2={DENSITE_HAUT + DENSITE_H + 4}
                stroke="var(--encre-4)"
              />
              <text
                x={g.x}
                y={AXE_Y + 14}
                textAnchor="middle"
                fontSize="11"
                fill="var(--encre-3)"
                fontFamily="var(--mono)"
              >
                {formaterJour(g.ts)}
              </text>
            </g>
          ),
        )}

        {/* Poignées (dessinées en dernier, au-dessus du reste) */}
        {(
          [
            { x: debutX, cote: "debut" },
            { x: finX, cote: "fin" },
          ] as const
        ).map((p) => (
          <g key={p.cote} onPointerDown={saisir(p.cote)} style={{ cursor: "ew-resize" }}>
            <line
              x1={p.x}
              x2={p.x}
              y1={NUAGE_HAUT - 12}
              y2={DENSITE_HAUT + DENSITE_H + 6}
              stroke="var(--accent)"
              strokeWidth="1.5"
            />
            <rect x={p.x - 6} y={NUAGE_HAUT - 12} width={12} height={22} rx="3" fill="var(--accent)" />
            <line
              x1={p.x - 2}
              x2={p.x - 2}
              y1={NUAGE_HAUT - 7}
              y2={NUAGE_HAUT + 5}
              stroke="#fff"
              strokeOpacity="0.75"
            />
            <line
              x1={p.x + 2}
              x2={p.x + 2}
              y1={NUAGE_HAUT - 7}
              y2={NUAGE_HAUT + 5}
              stroke="#fff"
              strokeOpacity="0.75"
            />
            <rect x={p.x - 26} y={DENSITE_HAUT + DENSITE_H + 8} width={52} height={17} rx="3" fill="var(--accent)" />
            <text
              x={p.x}
              y={DENSITE_HAUT + DENSITE_H + 20}
              textAnchor="middle"
              fontSize="12"
              fill="#fff"
              fontFamily="var(--mono)"
              fontWeight="600"
            >
              {formaterJour(p.cote === "debut" ? debut : fin)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

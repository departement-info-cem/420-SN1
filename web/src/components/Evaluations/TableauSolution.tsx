/** Solution d'une trace, calculée à partir de son code : éditeur d'évaluations et éditeur des traces (../EditeurTraces). */
import React, { type JSX, type ReactNode } from "react";
import type { CorrigeTrace } from "./types";
import styles from "./Evaluations.module.css";

export default function TableauSolution({ corrige, colonne }: { corrige: CorrigeTrace; colonne?: { titre: string; cellule: (etape: number) => ReactNode; choisie: number } }): JSX.Element {
  const colonnes = corrige.portees.flatMap((p) => p.variables.map((v, i) => ({ portee: p.nom, variable: v, i })));
  return (
    <div className={styles.tableauDefilant}>
      <table className={styles.tableau}>
        <thead>
          <tr>
            {colonne && <th>{colonne.titre}</th>}
            <th># ligne</th>
            <th>contexte</th>
            {colonnes.map((c) => (
              <th key={`${c.portee}.${c.variable}`}>{c.portee === "globale" ? c.variable : `${c.portee} · ${c.variable}`}</th>
            ))}
            <th>affichage</th>
          </tr>
        </thead>
        <tbody>
          {corrige.etapes.map((e, k) => (
            <tr key={k} className={colonne?.choisie === k ? styles.elementChoisi : undefined}>
              {colonne && <td>{colonne.cellule(k)}</td>}
              <td>{e.ligne}</td>
              <td>{e.contexte}</td>
              {colonnes.map((c) => (
                <td key={`${c.portee}.${c.variable}`}>
                  <code>{e.valeurs[c.portee]?.[c.i] ?? "/"}</code>
                </td>
              ))}
              <td style={{ whiteSpace: "pre-wrap" }}>{e.affichage}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

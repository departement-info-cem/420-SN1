import React, { useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import styles from "./MesGroupes.module.css";

/** Tri d'un tableau, choisi dans ses en-têtes. */
export interface Ordre<T extends string> {
  tri: T;
  inverse: boolean;
  /** Clic sur un en-tête : ce tri, puis l'ordre inverse au clic suivant. */
  basculer: (t: T) => void;
}

export function useOrdre<T extends string>(defaut: T): Ordre<T> {
  const [{ tri, inverse }, setOrdre] = useState({ tri: defaut, inverse: false });
  return {
    tri,
    inverse,
    basculer: (t) => setOrdre((o) => ({ tri: t, inverse: o.tri === t && !o.inverse })),
  };
}

/** En-tête de colonne qui trie le tableau. `children` : nom de la colonne. */
export function EnTeteTri<T extends string>({ ordre, par, className, children }: { ordre: Ordre<T>; par: T; className?: string; children: ReactNode }): JSX.Element {
  const actif = ordre.tri === par;
  return (
    <th scope="col" className={className} aria-sort={actif ? (ordre.inverse ? "descending" : "ascending") : undefined}>
      <button type="button" title="Trier; un deuxième clic inverse l'ordre" className={clsx(styles.boutonTri, actif && styles.boutonTriActif)} onClick={() => ordre.basculer(par)}>
        {children}
        <span aria-hidden="true" className={styles.fleche}>
          {actif ? (ordre.inverse ? "▼" : "▲") : "↕"}
        </span>
      </button>
    </th>
  );
}

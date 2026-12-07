import React, { type JSX, type ReactNode, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Triangle } from "./Icones";
import styles from "./styles.module.css";

/** Case à cocher qui affiche l'état « partiel » (quelques éléments cochés). */
function Case({ coche, partiel, onChange }: { coche: boolean; partiel?: boolean; onChange: () => void }): JSX.Element {
  return (
    <input
      type="checkbox"
      checked={coche}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
      ref={(el) => {
        if (el) el.indeterminate = !!partiel;
      }}
    />
  );
}

/**
 * Bouton et panneau d'un menu de filtre. Le filtre est actif quand la sélection est partielle
 * (ni tout, ni rien) : le bouton est alors coloré et une pastille indique le nombre d'éléments retenus.
 */
function Menu({
  libelle,
  nbRetenus,
  actif,
  children,
}: {
  libelle: string;
  nbRetenus: number;
  actif: boolean;
  children: ReactNode;
}): JSX.Element {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false);
    };
    const echap = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    document.addEventListener("mousedown", fermer, true);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", fermer, true);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  return (
    <div ref={ref} className={styles.menu}>
      <button
        type="button"
        aria-expanded={ouvert}
        onClick={() => setOuvert((o) => !o)}
        className={clsx(styles.declencheur, actif && styles.declencheurActif)}
      >
        {libelle}
        <Triangle ouvert={ouvert} />
        {actif && <span className={styles.pastille}>{nbRetenus}</span>}
      </button>
      {ouvert && <div className={styles.panneau}>{children}</div>}
    </div>
  );
}

function OptionTout({
  tout,
  partiel,
  onToggle,
}: {
  tout: boolean;
  partiel: boolean;
  onToggle: () => void;
}): JSX.Element {
  return (
    <label className={clsx(styles.option, styles.optionTout)}>
      <Case coche={tout} partiel={partiel} onChange={onToggle} />
      <span>Tout sélectionner</span>
    </label>
  );
}

/** Filtre à cases (pages, sondages). `retenus` : options cochées. `mono` : options en police à chasse fixe (chemins). */
export function FiltreListe({
  libelle,
  options,
  retenus,
  onChange,
  mono = false,
}: {
  libelle: string;
  options: string[];
  mono?: boolean;
  retenus: string[];
  onChange: (retenus: string[]) => void;
}): JSX.Element {
  const tout = retenus.length === options.length;
  const partiel = retenus.length > 0 && !tout;
  const basculer = (option: string) =>
    onChange(retenus.includes(option) ? retenus.filter((v) => v !== option) : [...retenus, option]);

  return (
    <Menu libelle={libelle} nbRetenus={retenus.length} actif={partiel}>
      <OptionTout tout={tout} partiel={partiel} onToggle={() => onChange(tout ? [] : [...options])} />
      {options.map((option) => (
        <label key={option} className={clsx(styles.option, mono && styles.optionMono)} title={option}>
          <Case coche={retenus.includes(option)} onChange={() => basculer(option)} />
          <span>{option}</span>
        </label>
      ))}
    </Menu>
  );
}

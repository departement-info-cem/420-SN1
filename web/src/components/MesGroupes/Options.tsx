import React, { useEffect, useRef, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import ex from "../Exercices/Exercices.module.css";
import styles from "./MesGroupes.module.css";

/** Réglages qui changent rarement, dans un petit menu. `actif` : réglage inhabituel en cours, écrit sur le bouton pour rester visible. `nom` : texte du bouton. */
export default function Options({ nom = "Options", actif, children }: { nom?: string; actif?: string | false; children: ReactNode }): JSX.Element {
  const boite = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOuvert(false);
      bouton.current?.focus();
    };
    const ailleurs = (e: Event) => !boite.current?.contains(e.target as Node) && setOuvert(false);
    document.addEventListener("keydown", touche);
    document.addEventListener("mousedown", ailleurs);
    document.addEventListener("focusin", ailleurs);
    return () => {
      document.removeEventListener("keydown", touche);
      document.removeEventListener("mousedown", ailleurs);
      document.removeEventListener("focusin", ailleurs);
    };
  }, [ouvert]);

  return (
    <div ref={boite} className={styles.options}>
      <button ref={bouton} type="button" className={clsx(styles.boutonOptions, actif && styles.boutonOptionsActif)} aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        {nom}{actif && ` : ${actif}`} <span aria-hidden="true">▾</span>
      </button>
      {ouvert && <div className={styles.menuOptions}>{children}</div>}
    </div>
  );
}

/** Interrupteur du menu, avec son explication. */
export function Interrupteur({ libelle, note, coche, changer }: { libelle: string; note?: string; coche: boolean; changer: (v: boolean) => void }): JSX.Element {
  return (
    <label className={clsx(ex.bascule, styles.interrupteur)}>
      <input type="checkbox" role="switch" checked={coche} onChange={(e) => changer(e.target.checked)} />
      <span className={ex.basculeRail} aria-hidden="true" />
      <span>
        {libelle}
        {note && <span className={styles.noteOption}>{note}</span>}
      </span>
    </label>
  );
}

/** Menu du Suivi et de la Carte : les comptes de test comptent-ils dans les pourcentages? Rien s'il n'y en a pas. */
export function OptionsTests({ nb, exclure, changer }: { nb: number; exclure: boolean; changer: (exclure: boolean) => void }): JSX.Element | null {
  if (nb === 0) return null;
  return (
    <Options actif={!exclure && "comptes de test comptés"}>
      <Interrupteur
        libelle={`Inclure ${nb > 1 ? `les ${nb} comptes` : "le compte"} de test dans les pourcentages`}
        note={nb > 1 ? "Ils restent toujours affichés dans le tableau." : "Il reste toujours affiché dans le tableau."}
        coche={!exclure}
        changer={(v) => changer(!v)}
      />
    </Options>
  );
}

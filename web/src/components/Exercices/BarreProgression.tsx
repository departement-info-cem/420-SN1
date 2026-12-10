import React from "react";
import clsx from "clsx";
import styles from "./Exercices.module.css";
import { LIBELLES, pourcentParfaits, type Comptes } from "./calculs";

/** Barre segmentée parfait / à améliorer / en erreur (le reste, non commencé, est le fond). */
export function BarreProgression({ comptes, fine = false }: { comptes: Comptes; fine?: boolean }): JSX.Element {
  const part = (n: number) => (comptes.total ? `${(n / comptes.total) * 100}%` : "0%");
  const texte = `${comptes.parfait} parfaits, ${comptes["a-ameliorer"]} à améliorer, ${comptes.erreur} en erreur, ${comptes["non-commence"]} non commencés sur ${comptes.total}`;
  return (
    <div
      className={clsx(styles.barre, fine && styles.barreFine)}
      role="img"
      aria-label={texte}
      title={texte}
    >
      <div className={clsx(styles.seg, styles.segParfait)} style={{ width: part(comptes.parfait) }} />
      <div className={clsx(styles.seg, styles.segAmeliorer)} style={{ width: part(comptes["a-ameliorer"]) }} />
      <div className={clsx(styles.seg, styles.segErreur)} style={{ width: part(comptes.erreur) }} />
    </div>
  );
}

export function LegendeStatuts({ comptes }: { comptes: Comptes }): JSX.Element {
  const lignes: { cle: keyof typeof LIBELLES; couleur: string }[] = [
    { cle: "parfait", couleur: "var(--ex-parfait)" },
    { cle: "a-ameliorer", couleur: "var(--ex-ameliorer)" },
    { cle: "erreur", couleur: "var(--ex-erreur)" },
    { cle: "non-commence", couleur: "var(--ex-neutre-fond)" },
  ];
  return (
    <ul className={styles.legende}>
      {lignes.map(({ cle, couleur }) => (
        <li key={cle}>
          <span className={styles.pastille} style={{ background: couleur, border: "1px solid var(--ex-bord)" }} />
          {LIBELLES[cle]} : {comptes[cle]}
        </li>
      ))}
    </ul>
  );
}

export function TitrePourcent({ comptes }: { comptes: Comptes }): JSX.Element {
  return (
    <span className={styles.resumeTitre}>
      {comptes.parfait} exercice{comptes.parfait > 1 ? "s" : ""} parfait{comptes.parfait > 1 ? "s" : ""} sur {comptes.total} ({pourcentParfaits(comptes)} %)
    </span>
  );
}

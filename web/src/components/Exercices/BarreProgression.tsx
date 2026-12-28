import React from "react";
import clsx from "clsx";
import styles from "./Exercices.module.css";
import { LIBELLES, pourcentParfaits, type Comptes } from "./calculs";
import type { Statut } from "./types";

/**
 * Barres, légendes et titres de progression. `iag` : l'étudiant a accepté la rétroaction IAG. Sans consentement, il
 * n'y a jamais de statut IAG : on ne montre que « Remis » et « Non commencé » (pas de « Parfait : 0 », etc.).
 */

/** Segments de la barre, dans l'ordre (non commencé est le fond). */
const SEGMENTS: { cle: Statut; classe: string; couleur: string }[] = [
  { cle: "parfait", classe: styles.segParfait, couleur: "var(--ex-parfait-plein)" },
  { cle: "a-ameliorer", classe: styles.segAmeliorer, couleur: "var(--ex-ameliorer-plein)" },
  { cle: "erreur", classe: styles.segErreur, couleur: "var(--ex-erreur-plein)" },
  { cle: "en-correction", classe: styles.segCorrection, couleur: "var(--ex-correction)" },
  { cle: "remis", classe: styles.segRemis, couleur: "var(--ex-remis)" },
];
const NON_COMMENCE = { cle: "non-commence" as Statut, classe: "", couleur: "var(--ex-neutre-fond)" };

/** Statuts établis par l'IAG : absents de l'affichage sans consentement. */
const STATUTS_IAG: Statut[] = ["parfait", "a-ameliorer", "erreur", "en-correction"];
/** Avec consentement, « En correction » et « Remis » n'apparaissent dans la légende et le texte que s'il y en a. */
const FACULTATIFS: Statut[] = ["en-correction", "remis"];

function segmentsAffiches(comptes: Comptes, iag: boolean) {
  return iag
    ? SEGMENTS.filter(({ cle }) => !FACULTATIFS.includes(cle) || comptes[cle] > 0)
    : SEGMENTS.filter(({ cle }) => !STATUTS_IAG.includes(cle));
}

function pourcent(n: number, total: number): number {
  return total ? Math.round((n / total) * 100) : 0;
}

function texteComptes(comptes: Comptes, iag: boolean): string {
  if (!iag) return `${comptes.remis} remis, ${comptes["non-commence"]} non commencés sur ${comptes.total}`;
  const parties = [
    `${comptes.parfait} parfaits`,
    `${comptes["a-ameliorer"]} à améliorer`,
    `${comptes.erreur} en erreur`,
    ...(comptes["en-correction"] ? [`${comptes["en-correction"]} en correction`] : []),
    ...(comptes.remis ? [`${comptes.remis} remis sans vérification`] : []),
    `${comptes["non-commence"]} non commencés`,
  ];
  return `${parties.join(", ")} sur ${comptes.total}`;
}

/** Barre segmentée (le reste, non commencé, est le fond). `description` remplace le texte des statuts d'exercices. */
export function BarreProgression({ comptes, fine = false, iag = true, description }: { comptes: Comptes; fine?: boolean; iag?: boolean; description?: string }): JSX.Element {
  const part = (n: number) => (comptes.total ? `${(n / comptes.total) * 100}%` : "0%");
  const texte = description ?? texteComptes(comptes, iag);
  return (
    <div className={clsx(styles.barre, fine && styles.barreFine)} role="img" aria-label={texte} title={texte}>
      {SEGMENTS.filter(({ cle }) => iag || !STATUTS_IAG.includes(cle)).map(({ cle, classe }) => (
        <div key={cle} className={clsx(styles.seg, classe)} style={{ width: part(comptes[cle]) }} />
      ))}
    </div>
  );
}

export function LegendeStatuts({ comptes, iag = true }: { comptes: Comptes; iag?: boolean }): JSX.Element {
  return (
    <ul className={styles.legende}>
      {[...segmentsAffiches(comptes, iag), NON_COMMENCE].map(({ cle, couleur }) => (
        <li key={cle}>
          <span className={styles.pastille} style={{ background: couleur, border: "1px solid var(--ex-bord)" }} />
          {LIBELLES[cle]} : {comptes[cle]}
        </li>
      ))}
    </ul>
  );
}

/** « 3 exercices parfaits sur 10 (30 %) »; sans consentement : « 3 exercices remis sur 10 (30 %) ». */
export function TitrePourcent({ comptes, iag = true }: { comptes: Comptes; iag?: boolean }): JSX.Element {
  const n = iag ? comptes.parfait : comptes.remis;
  const mot = iag ? "parfait" : "remis";
  const pct = iag ? pourcentParfaits(comptes) : pourcent(comptes.remis, comptes.total);
  const s = n > 1 ? "s" : "";
  return (
    <span className={styles.resumeTitre}>
      {n} exercice{s} {mot}
      {iag ? s : ""} sur {comptes.total} ({pct} %)
    </span>
  );
}

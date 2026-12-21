import React, { type JSX } from "react";
import clsx from "clsx";
import type { EtatGroupe } from "../Exercices/suiviDonnees";
import styles from "./Erreurs.module.css";

function heure(ms: number): string {
  return ms ? new Intl.DateTimeFormat("fr-CA", { hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(ms)) : "";
}

/**
 * État de la synchronisation des groupes affichés (écrans 8, 9 et 10) : jamais de liste vide sans explication.
 * - erreur : les données affichées sont celles de la dernière réussite (ou aucune), avec le message et « Réessayer »;
 * - échecs partiels : les étudiants qui n'ont pas pu être lus sont nommés;
 * - avertissement : la liste peut être incomplète.
 * Rien n'est affiché quand tout va bien.
 */
export default function BandeauSynchro({ etats, groupes, reessayer }: { etats: Record<string, EtatGroupe>; groupes: string[]; reessayer: () => void }): JSX.Element | null {
  const vus = groupes.map((g) => [g, etats[g]] as const).filter((x): x is readonly [string, EtatGroupe] => !!x[1]);
  const enErreur = vus.filter(([, e]) => e.erreur);
  const echecs = vus.flatMap(([, e]) => e.echecs ?? []);
  const avertissements = [...new Set(vus.map(([, e]) => e.avertissement).filter((a): a is string => !!a))];
  if (!enErreur.length && !echecs.length && !avertissements.length) return null;

  const bouton = (
    <button type="button" className="button button--sm button--secondary" onClick={reessayer}>
      Réessayer
    </button>
  );
  return (
    <>
      {enErreur.map(([g, e]) => (
        <div key={g} className={clsx(styles.bandeau, styles.bandeauErreur)} role="alert">
          <span className={styles.bandeauTexte}>
            <strong>Groupe {g} : la mise à jour a échoué.</strong> {e.messageErreur}{" "}
            {e.synchroLe
              ? `Les données affichées datent de ${heure(e.synchroLe)}.`
              : "Aucune donnée n'a encore pu être lue pour ce groupe : la liste affichée est vide pour cette raison."}
          </span>
          {bouton}
        </div>
      ))}
      {echecs.length > 0 && (
        <div className={styles.bandeau} role="status">
          <span className={styles.bandeauTexte}>
            <strong>
              {echecs.length} étudiant·e{echecs.length > 1 ? "s" : ""} n'{echecs.length > 1 ? "ont" : "a"} pas pu être lu·e{echecs.length > 1 ? "s" : ""}
            </strong>{" "}
            ({echecs.slice(0, 5).join(" · ")}
            {echecs.length > 5 ? ` et ${echecs.length - 5} autres` : ""}) : leurs exercices peuvent manquer. Les autres sont à jour.
          </span>
          {bouton}
        </div>
      )}
      {avertissements.map((a) => (
        <div key={a} className={styles.bandeau} role="status">
          <span className={styles.bandeauTexte}>{a}</span>
          {bouton}
        </div>
      ))}
    </>
  );
}

import React, { useEffect, useState } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import { useExercices } from "../Exercices/ExercicesContext";
import styles from "../Exercices/Exercices.module.css";
import stylesCompte from "../Compte/styles.module.css";

/**
 * Écran 7 — Consentement à la rétroaction IAG (/mon-espace/consentement).
 * Le choix est libre, modifiable en tout temps et sans effet sur l'évaluation ni sur les statuts des exercices.
 * Il est conservé dans consentements/{uid}; « retirer ma décision » l'efface.
 */
export default function PageConsentement(): JSX.Element {
  const { statut, role, horsLigne, demarrer } = useCompte();
  const { consentement, decider, retirerDecision } = useExercices();
  const urlConnexion = useBaseUrl("/connexion");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) return <div className={stylesCompte.pageEtroite}>Cette page n'est pas disponible dans la version hors-ligne du site.</div>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte") return <div className={stylesCompte.pageEtroite}><p>Chargement…</p></div>;
  if (role !== "etudiant") return <div className={stylesCompte.pageEtroite}><p>Cette page s'adresse aux étudiant·es.</p></div>;

  async function agir(action: () => Promise<void>): Promise<void> {
    setOccupe(true);
    setErreur(null);
    try {
      await action();
    } catch {
      setErreur("Ton choix n'a pas pu être enregistré. Réessaie dans un instant.");
    } finally {
      setOccupe(false);
    }
  }

  const etat =
    consentement === undefined
      ? "Lecture de ton choix…"
      : consentement === null
        ? "Tu n'as pas encore fait de choix."
        : consentement.retroactionIag
          ? "Tu as accepté la rétroaction IAG."
          : "Tu as refusé la rétroaction IAG.";

  return (
    <div className={clsx(styles.carte, styles.consentement, stylesCompte.pageEtroite)}>
      <h1>Rétroaction par IAG sur tes exercices</h1>
      <p>
        Avec ton accord, une intelligence artificielle générative (IAG) analyse le code que tu remets pour chaque exercice. Elle propose, pour chaque
        notion visée, si elle semble <strong>acquise</strong>, <strong>à revoir</strong> ou <strong>non démontrée</strong>, avec une courte
        justification. Elle peut aussi proposer une solution possible à comparer avec la tienne.
      </p>
      <ul>
        <li>Les statuts des exercices (parfait, à améliorer, en erreur) viennent des tests et s'affichent <strong>dans tous les cas</strong>.</li>
        <li>Les remarques ne te sont montrées qu'après avoir été relues par ton enseignant·e.</li>
        <li>Ton choix n'a aucun effet sur ton évaluation. Tu peux le changer ou le retirer en tout temps.</li>
        <li>Ton enseignant·e voit ton choix et le suivi de tes exercices; personne d'autre.</li>
      </ul>

      <p aria-live="polite"><strong>{etat}</strong></p>
      <div className={styles.choix}>
        <button type="button" className="button button--primary" disabled={occupe || consentement === undefined} onClick={() => void agir(() => decider(true))}>
          J'accepte la rétroaction IAG
        </button>
        <button type="button" className="button button--secondary" disabled={occupe || consentement === undefined} onClick={() => void agir(() => decider(false))}>
          Je refuse
        </button>
        {consentement && (
          <button type="button" className="button button--link" disabled={occupe} onClick={() => void agir(retirerDecision)}>
            Retirer ma décision
          </button>
        )}
      </div>
      {erreur && <p role="alert">{erreur}</p>}
    </div>
  );
}

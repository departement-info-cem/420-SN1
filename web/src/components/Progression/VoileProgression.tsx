import React, { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import type { Enregistrement, EtatProgression } from "./useProgression";
import styles from "./styles.module.css";

interface Props {
  etat: EtatProgression;
  erreur: string | null;
  enregistrement: Enregistrement;
  /** Ex. : « ce questionnaire », « cette trace » */
  nom: string;
  children: ReactNode;
}

/**
 * Enveloppe un exercice enregistré dans Firebase (voir useProgression) :
 * - sans session : l'exercice reste visible, flouté et inutilisable, sous une invitation à se connecter;
 * - lecture impossible : message à la place de l'exercice;
 * - enregistrement en échec : avertissement sous l'exercice (un nouvel essai est fait automatiquement).
 */
export default function VoileProgression({ etat, erreur, enregistrement, nom, children }: Props): JSX.Element {
  const urlConnexion = useBaseUrl("/connexion");
  const contenuRef = useRef<HTMLDivElement>(null);
  const voile = etat === "connexion" || etat === "refuse";

  // inert : ni clic, ni focus clavier, ni lecteur d'écran dans l'exercice flouté (React 18 ne connaît pas l'attribut).
  useEffect(() => {
    contenuRef.current?.toggleAttribute("inert", voile);
  }, [voile]);

  if (etat === "erreur") {
    return (
      <p className={styles.erreur} role="alert">
        {erreur === "permission-denied"
          ? `L'accès à ta progression dans ${nom} a été refusé par la base de données du cours. Si le problème persiste, avise ton enseignant·e.`
          : `Impossible de lire ta progression dans ${nom} pour l'instant. Vérifie ta connexion Internet, puis recharge la page.`}
      </p>
    );
  }

  return (
    <div className={styles.conteneur}>
      <div ref={contenuRef} className={voile ? styles.floute : undefined} aria-hidden={voile || undefined}>
        {children}
      </div>
      {voile && (
        <div className={styles.voile}>
          <div className={styles.carte} role="region" aria-label="Connexion requise">
            <div className={styles.icone} aria-hidden="true">🔒</div>
            {etat === "connexion" ? (
              <>
                <p className={styles.titre}>Connecte-toi pour t'exercer avec {nom}</p>
                <p>
                  Tes réponses et ta progression seront enregistrées dans ton compte du cours : tu pourras reprendre
                  où tu étais, d'une séance à l'autre et sur n'importe quel ordinateur.
                </p>
                <Link className="button button--primary" to={urlConnexion}>
                  Se connecter
                </Link>
              </>
            ) : (
              <>
                <p className={styles.titre}>Accès réservé aux personnes inscrites au cours</p>
                <p>
                  Ton compte n'est pas (ou plus) inscrit au cours. Vérifie que tu utilises ton adresse du Cégep, ou
                  avise ton enseignant·e.
                </p>
              </>
            )}
          </div>
        </div>
      )}
      {enregistrement === "erreur" && (
        <p className={styles.avertissement} role="status">
          ⚠️ Ta dernière modification n'a pas encore pu être enregistrée. Nouvel essai en cours…
        </p>
      )}
    </div>
  );
}

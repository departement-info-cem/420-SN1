import React, { Suspense, lazy, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import guide from "../../TraceInteractive/guide.module.css";

/** Chargé seulement si l'essai est ouvert. */
const Atelier = lazy(() => import("./Atelier"));

/**
 * Invitation à essayer l'aide-mémoire (rencontre 2, onglet « Réussir », et page « Mon aide-mémoire »). Absente de la version hors
 * ligne, comme l'aide-mémoire. `children` : contenu affiché sous l'invitation, caché pendant l'essai.
 */
export default function EssaiAideMemoire({ children }: { children?: ReactNode }): JSX.Element {
  const horsLigne = !!useDocusaurusContext().siteConfig.customFields?.horsLigne;
  /** 0 : fermé. Le nombre change à chaque nouveau départ, pour repartir d'une feuille vide. */
  const [partie, setPartie] = useState(0);
  if (horsLigne) return <>{children}</>;
  if (partie > 0) {
    return (
      <Suspense fallback={<p>Chargement de l'essai…</p>}>
        <Atelier key={partie} onRecommencer={() => setPartie((p) => p + 1)} onFermer={() => setPartie(0)} />
      </Suspense>
    );
  }
  return (
    <>
      <div className={clsx(guide.invitation, guide.invitationEnEvidence)}>
        <span className={guide.invitationIcone} aria-hidden>
          🧭
        </span>
        <div className={guide.invitationTexte}>
          <strong>À vous d'essayer, avec un guide!</strong>
          <span>
            Une flèche vous montre où cliquer, une étape à la fois. Comptez environ 5 minutes.
            <br />
            Aucune connexion n'est nécessaire et rien n'est enregistré : vous ne pouvez rien briser.
          </span>
        </div>
        <button type="button" className={guide.boutonGuide} onClick={() => setPartie(1)}>
          Commencer l'essai ➜
        </button>
      </div>
      {children}
    </>
  );
}

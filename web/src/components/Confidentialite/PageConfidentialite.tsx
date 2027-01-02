import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { exporterJson } from "../AutoEvaluations/commun";
import { chargerServices, useCompte } from "../Compte/CompteContext";
import accueil from "../EspaceEtudiant/Accueil.module.css";
import EnteteEtudiant from "../EspaceEtudiant/EnteteEtudiant";
import { LIEN_JOURNAL, NOM_IAG } from "../EspaceEtudiant/liens";
import { useExercices } from "../Exercices/ExercicesContext";
import type { Consentement } from "../Exercices/types";
import ex from "../Exercices/Exercices.module.css";
import { composerMesDonnees, NON_INCLUS } from "./mesDonnees";
import styles from "./Confidentialite.module.css";

/** « Confidentialité » : /mon-espace/confidentialite, les choix de la personne connectée et ce que le site garde sur elle (loi 25). */
export default function PageConfidentialite(): JSX.Element {
  const { statut, role, uid, identifiant, horsLigne, demarrer } = useCompte();
  const { consentement, ouvrirConsentement } = useExercices();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) return <p className={clsx(ex.note, ex.pageSuivi)}>Cette page n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid || !identifiant) return <p className={clsx(ex.note, ex.pageSuivi)}>Chargement…</p>;
  if (role !== "etudiant") {
    return (
      <p className={clsx(ex.note, ex.pageSuivi)}>
        Cette page est pour les étudiant·es. Ce que le site garde sur toi est décrit dans la <Link to="/confidentialite">politique de confidentialité</Link>.
      </p>
    );
  }
  return (
    <div className={clsx(ex.carte, accueil.page)}>
      <EnteteEtudiant actif="confidentialite" />
      <h1 className={styles.titre}>Confidentialité</h1>
      <p className={styles.intro}>
        Ce que le site garde sur toi, et tes choix. Les détails sont dans la <Link to="/confidentialite">politique de confidentialité</Link>.
      </p>

      <section className={accueil.bloc} aria-labelledby="h-iag">
        <div className={styles.ligne}>
          <div>
            <h2 id="h-iag">{NOM_IAG}</h2>
            <ChoixIag consentement={consentement} />
          </div>
          <button type="button" className={clsx("button button--secondary", styles.bouton)} aria-haspopup="dialog" onClick={ouvrirConsentement}>
            {consentement === null ? "Faire mon choix" : "Revoir mon choix"}
          </button>
        </div>
      </section>

      <section className={accueil.bloc} aria-labelledby="h-journal">
        <div className={styles.ligne}>
          <div>
            <h2 id="h-journal">Mon journal</h2>
            <p>Les solutions, les réponses et les rétroactions que tu as ouvertes.</p>
          </div>
          <Link className={clsx("button button--secondary", styles.bouton)} to={LIEN_JOURNAL}>
            Voir mon journal
          </Link>
        </div>
      </section>

      <Telechargement uid={uid} identifiant={identifiant} />
    </div>
  );
}

function ChoixIag({ consentement }: { consentement: Consentement | null | undefined }): JSX.Element {
  if (consentement === undefined) return <p>Lecture de ton choix…</p>;
  if (consentement === null) return <p>Tu n'as pas encore choisi si l'IAG peut analyser tes exercices.</p>;
  const date = consentement.decideLe ? new Date(consentement.decideLe).toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" }) : null;
  return (
    <p>
      {consentement.retroactionIag ? "Tu acceptes que l'IAG analyse tes exercices." : "Tu refuses que l'IAG analyse tes exercices."}
      {date && ` Choix fait le ${date}.`}
    </p>
  );
}

function Telechargement({ uid, identifiant }: { uid: string; identifiant: string }): JSX.Element {
  const [etat, setEtat] = useState<"repos" | "occupe" | "fait" | "echec">("repos");

  async function telecharger(): Promise<void> {
    setEtat("occupe");
    try {
      const bruts = await (await chargerServices()).lireMesDonnees(uid, identifiant);
      exporterJson(composerMesDonnees(bruts, identifiant, new Date()), "mes-donnees-420-SN1.json");
      setEtat("fait");
    } catch (erreur) {
      console.error("Données non téléchargées :", erreur);
      setEtat("echec");
    }
  }

  return (
    <section className={accueil.bloc} aria-labelledby="h-donnees">
      <div className={styles.ligne}>
        <div>
          <h2 id="h-donnees">Télécharger mes données</h2>
          <p>Une copie de tes données, dans un fichier JSON.</p>
        </div>
        <button type="button" className={clsx("button button--primary", styles.bouton)} disabled={etat === "occupe"} onClick={() => void telecharger()}>
          {etat === "occupe" ? "Préparation…" : "Télécharger"}
        </button>
      </div>
      <p role="status" className={clsx(styles.etat, etat === "echec" && ex.alerteEvaluation)}>
        {etat === "fait" && "Fichier téléchargé : mes-donnees-420-SN1.json"}
        {etat === "echec" && "Le fichier n'a pas pu être préparé. Vérifie ta connexion Internet, puis réessaie."}
      </p>
      <details className={styles.contenu}>
        <summary>Ce que contient le fichier</summary>
        <h3>Inclus</h3>
        <ul>
          <li>Ton profil et ton groupe</li>
          <li>Tes questionnaires, tes traces et tes tentatives</li>
          <li>Tes exercices analysés par l'IAG : code, statut, notions et remarques publiées</li>
          <li>Tes autres exercices : seulement « Remis » et la date, car le site ne garde pas leur code</li>
          <li>Ton aide-mémoire, ton journal, tes avis et tes choix sur l'IAG</li>
          <li>La dernière évaluation que tu as rejointe, sans tes réponses</li>
        </ul>
        <h3>À demander à ton enseignant·e</h3>
        <ul>
          {NON_INCLUS.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </details>
      <p className={accueil.discret}>Sur un ordinateur partagé, supprime le fichier après l'avoir copié ailleurs.</p>
    </section>
  );
}

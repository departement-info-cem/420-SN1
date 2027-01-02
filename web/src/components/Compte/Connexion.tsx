import React, { useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { chargerServices, useCompte } from "./CompteContext";
import { DOMAINE } from "./config";
import styles from "./styles.module.css";

/** Page /connexion : connexion avec GitHub (adresse du Cégep vérifiée dans le compte GitHub). */
export default function Connexion(): JSX.Element {
  const { statut, horsLigne, demarrer, deconnecter, erreurVerification } = useCompte();
  const urlEspace = useBaseUrl("/mon-espace");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => demarrer(), [demarrer]);

  async function seConnecter() {
    setErreur(null);
    setEnCours(true);
    const services = await chargerServices();
    try {
      await services.connecterGitHub();
    } catch (err) {
      if (!services.estAnnulation(err)) setErreur(services.messageErreur(err));
    } finally {
      setEnCours(false);
    }
  }

  if (horsLigne) {
    return (
      <div className={styles.pageEtroite}>
        <div className={styles.carte}>La connexion n'est pas disponible dans la version hors-ligne du site.</div>
      </div>
    );
  }

  // Paramètre reçu de /mon-espace (ex. ?solutions-rencontre=2) : on y retourne avec lui.
  if (statut === "connecte") return <Redirect to={urlEspace + window.location.search} />;

  if (statut === "refuse" && erreurVerification) {
    // Erreur de lecture, pas une absence de la liste : on ne dit PAS « pas inscrit ».
    return (
      <div className={styles.pageEtroite}>
        <div className={`${styles.carte} ${styles.centre}`}>
          <div className={styles.icone} aria-hidden="true">
            ⚠️
          </div>
          <h1>Impossible de vérifier ton inscription</h1>
          <p>
            La vérification de ton compte a échoué pour une raison technique : ce n'est pas un refus.
          </p>
          <p role="alert">{erreurVerification}</p>
          <p>
            <button className="button button--primary" onClick={() => window.location.reload()}>
              Réessayer
            </button>{" "}
            <button
              className="button button--secondary"
              onClick={async () => {
                // Cache Firestore du navigateur (IndexedDB) abîmé : il survit aux redémarrages; on le vide, puis on recharge.
                const services = await chargerServices();
                await services.viderCacheFirestore();
                window.location.reload();
              }}
            >
              Vider le cache du site et réessayer
            </button>{" "}
            <button className="button button--secondary" onClick={() => void deconnecter()}>
              Me déconnecter
            </button>
          </p>
          <p className={styles.sousTexte}>
            Si le problème persiste, ferme les autres onglets du site, puis utilise « Vider le cache du site et réessayer » (ta session reste
            ouverte; seules les copies locales des données sont effacées).
          </p>
        </div>
      </div>
    );
  }

  if (statut === "refuse") {
    return (
      <div className={styles.pageEtroite}>
        <div className={`${styles.carte} ${styles.centre}`}>
          <div className={styles.icone} aria-hidden="true">
            🚫
          </div>
          <h1>Accès refusé</h1>
          <p>
            Ton compte n'est pas inscrit au cours 420-SN1.{" "}
            Si tu suis ce cours, demande à ton enseignant·e de t'ajouter.
          </p>
          <button className="button button--secondary" onClick={() => void deconnecter()}>
            Me déconnecter
          </button>
        </div>
      </div>
    );
  }

  const occupe = enCours || statut === "chargement";

  return (
    <div className={styles.pageEtroite}>
      <div className={styles.carte}>
        <div className={styles.centre}>
          <div className={styles.icone} aria-hidden="true">
            🔐
          </div>
          <h1>Espace du cours 420-SN1</h1>
          <p className={styles.sousTexte}>
            Réservé aux étudiant·es et enseignant·es <strong>du Cégep Édouard-Montpetit inscrits au cours</strong>. Le
            contenu du site reste accessible à tous, sans connexion.
          </p>
        </div>

        <button
          type="button"
          className={`button button--primary button--block ${styles.boutonConnexion}`}
          onClick={() => void seConnecter()}
          disabled={occupe}
        >
          <svg className={styles.logoGitHub} viewBox="0 0 16 16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
            />
          </svg>
          {enCours ? "Connexion…" : "Se connecter avec GitHub"}
        </button>

        {/* Loi sur l'accès, art. 65 : l'information est donnée au moment de la collecte. À tenir à jour avec src/pages/confidentialite.mdx. */}
        <div className={styles.avisConnexion}>
          Le site lit ton compte GitHub et ses adresses courriel pour vérifier ton inscription. La connexion passe par les États-Unis.{" "}
          <Link to="/confidentialite">Politique de confidentialité</Link>
        </div>

        <details className={styles.aide}>
          <summary>
            Première fois? Ajoute ton adresse <span className={styles.mono}>matricule@{DOMAINE}</span> à GitHub
          </summary>
          <ol>
            <li>
              Pas encore de compte? Crée-le sur{" "}
              <a href="https://github.com/signup" target="_blank" rel="noopener noreferrer">
                github.com/signup
              </a>{" "}
              (gratuit). Tu peux utiliser ton adresse du Cégep ou une adresse personnelle.
            </li>
            <li>
              Ouvre{" "}
              <a href="https://github.com/settings/emails" target="_blank" rel="noopener noreferrer">
                Settings → Emails
              </a>{" "}
              et ajoute <span className={styles.mono}>matricule@{DOMAINE}</span> (si elle n'y est pas déjà).
            </li>
            <li>Clique sur le lien de confirmation que GitHub t'envoie dans Outlook.</li>
            <li>Reviens ici et clique sur « Se connecter avec GitHub ».</li>
          </ol>
          <p>
            Ton adresse du Cégep n'a pas besoin d'être ton adresse principale sur GitHub, et tu peux la garder privée :
            le site la lit seulement au moment de la connexion pour vérifier ton inscription.
          </p>
        </details>

        {erreur && (
          <p className={styles.erreur} role="alert">
            {erreur}
          </p>
        )}

        <p className={styles.sousTexte} style={{ marginTop: "1.25rem", marginBottom: 0 }}>
          Seules les personnes inscrites au cours par leur enseignant·e peuvent se connecter.
        </p>
      </div>
    </div>
  );
}

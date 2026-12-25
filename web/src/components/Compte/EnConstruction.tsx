import React from "react";
import { useCompte } from "./CompteContext";
import CarteProfil from "./CarteProfil";
import LienSolutions from "../SolutionsGuidees/LienSolutions";
import LienRetroactions from "../Retroactions/LienRetroactions";
import LienSuiviExercices from "../Exercices/LienSuiviExercices";
import LienEvaluations from "../Evaluations/LienEvaluations";
import LienAdministration from "../Enseignant/LienAdministration";
import LienMesNotions from "../Notions/LienMesNotions";
import LienConsentement from "../Consentement/LienConsentement";
import styles from "./styles.module.css";

/**
 * Accueil temporaire de /mon-espace, pour les deux rôles, en attendant que les espaces soient prêts.
 * Les deux rôles ont leur carte de profil (avatar et surnom). Les deux rôles ont un lien discret vers les
 * solutions guidées (/mon-espace/solutions, seul accès aux solutions des exercices).
 */
export default function EnConstruction(): JSX.Element {
  const { role, identifiant, deconnecter } = useCompte();
  const enseignant = role === "enseignant";

  return (
    <div className={enseignant ? styles.pageEtroite : styles.page}>
      <CarteProfil />
      {!enseignant && <LienMesNotions />}
      {enseignant && <LienSuiviExercices />}
      {enseignant && <LienEvaluations />}
      {enseignant && <LienRetroactions />}
      {enseignant && <LienAdministration />}
      <LienSolutions />
      {!enseignant && (
        <p className={styles.sousTexte}>
          <LienConsentement>Rétroaction IAG sur mes exercices</LienConsentement>
        </p>
      )}
      <div className={`${styles.carte} ${styles.centre}`}>
        <div className={styles.icone} aria-hidden="true">
          🚧
        </div>
        <h2>{enseignant ? "Espace enseignant" : "Espace étudiant"}</h2>
        <p>
          <strong>Cette section est en construction.</strong>
        </p>
        <p className={styles.sousTexte}>
          {enseignant
            ? "Tu es bien connecté·e en tant qu'enseignant·e. Les outils de gestion du cours arriveront ici prochainement."
            : "Tu peux déjà personnaliser ton avatar et ton surnom ci-dessus. Le reste de ton espace personnel arrivera ici prochainement. Reviens bientôt!"}
        </p>
        {enseignant && (
          <p className={styles.sousTexte}>
            <span className={styles.mono}>{identifiant}</span>
          </p>
        )}
        <button className="button button--secondary button--sm" onClick={() => void deconnecter()}>
          Me déconnecter
        </button>
      </div>
    </div>
  );
}

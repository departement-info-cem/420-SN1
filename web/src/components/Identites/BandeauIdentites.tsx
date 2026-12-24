import React, { useState, type JSX } from "react";
import Link from "@docusaurus/Link";
import { useCompte } from "../Compte/CompteContext";
import { ouvrirAvecCle } from "./deverrouillage";
import { useCleDeverrouillee, verrouiller } from "./magasin";
import styles from "./Identites.module.css";

/**
 * En haut des écrans enseignant qui montrent des étudiant·es : la clé privée n'est demandée que là, une fois par page.
 * Elle reste en mémoire (jamais enregistrée) : nouvel onglet ou rechargement, il faut la coller de nouveau.
 */
export default function BandeauIdentites(): JSX.Element | null {
  const { identifiant, groupes, role } = useCompte();
  const cle = useCleDeverrouillee();
  const [pem, setPem] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  if (role !== "enseignant" || !identifiant) return null;

  if (cle) {
    return (
      <p className={styles.ouvert}>
        🔓 Noms, N° étudiants, noms GitHub et dépôts affichés avec ta clé ({cle.empreinte}).{" "}
        <button type="button" className="button button--sm button--secondary" onClick={verrouiller}>
          Masquer
        </button>
      </p>
    );
  }

  const valider = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      await ouvrirAvecCle(pem, identifiant, groupes ?? []);
      setPem("");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <form
      className={styles.verrou}
      onSubmit={(e) => {
        e.preventDefault();
        void valider();
      }}
    >
      <label>
        <strong>🔒 Noms, N° étudiants, noms GitHub et dépôts chiffrés.</strong> Colle ta clé privée (depuis ton gestionnaire de mots de passe) pour les afficher.
        <textarea rows={2} value={pem} onChange={(e) => setPem(e.target.value)} placeholder="-----BEGIN PRIVATE KEY-----" spellCheck={false} autoComplete="off" />
      </label>
      <button type="submit" className="button button--sm button--primary" disabled={!pem.trim() || enCours}>
        {enCours ? "Vérification…" : "Afficher"}
      </button>{" "}
      <Link to="/mon-espace/evaluations">Je n'ai pas encore de clé</Link>
      {erreur && (
        <p className={styles.erreur} role="alert">
          {erreur}
        </p>
      )}
    </form>
  );
}

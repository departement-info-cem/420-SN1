import React, { type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useCompte } from "../Compte/CompteContext";
import EtatCle from "../Identites/EtatCle";
import styles from "./Enseignant.module.css";

/** Onglets des outils des enseignant·es (maquettes 8, 9 et 14) : seulement les écrans déjà offerts. */
const ONGLETS = [
  { cle: "suivi", libelle: "Suivi des exercices", vers: "/mon-espace/suivi-exercices" },
  { cle: "notions", libelle: "Carte des notions", vers: "/mon-espace/carte-notions" },
  { cle: "validation", libelle: "Rétroactions à valider", vers: "/mon-espace/remarques-a-valider" },
  { cle: "etudiants", libelle: "Gestion des étudiants", vers: "/mon-espace/gestion-etudiants" },
  { cle: "regles", libelle: "Règles de correction", vers: "/mon-espace/regles-correction" },
  { cle: "evaluations", libelle: "Évaluations", vers: "/mon-espace/evaluations" },
  { cle: "cle", libelle: "Ma clé", vers: "/mon-espace/cle" },
] as const;

export default function OngletsEnseignant({ actif }: { actif: (typeof ONGLETS)[number]["cle"] }): JSX.Element {
  const { admin } = useCompte();
  return (
    <nav className={styles.onglets} aria-label="Outils des enseignant·es">
      <Link to="/mon-espace" className={styles.retour}>
        ← Mon espace
      </Link>
      {ONGLETS.map((o) => (
        <Link key={o.cle} to={o.vers} className={clsx(styles.onglet, o.cle === actif && styles.ongletActif)} aria-current={o.cle === actif ? "page" : undefined}>
          {o.libelle}
        </Link>
      ))}
      <span className={styles.espace} />
      {admin && (
        <Link to="/mon-espace/administration" className={styles.onglet}>
          Administration
        </Link>
      )}
      {/* Même place sur tous les écrans; les règles de correction ne montrent rien de chiffré. */}
      {actif !== "regles" && <EtatCle />}
    </nav>
  );
}

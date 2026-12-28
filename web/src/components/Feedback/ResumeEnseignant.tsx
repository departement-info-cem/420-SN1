import React, { type JSX, useEffect, useState } from "react";
import Link from "@docusaurus/Link";
import { chargerServices } from "../Compte/CompteContext";
import type { ResumeSondage } from "../Compte/services";
import styles from "./styles.module.css";
import { premierDuMois } from "../../utils/premierDuMois";

const COULEURS = ["#e5484d", "#f18a3c", "#e8b923", "#9bc53d", "#3fb27f"];

/**
 * Ce qu'un·e enseignant·e voit à la place des étoiles : le résumé des rétroactions des étudiant·es pour ce sondage
 * (les essais des enseignants sont exclus), avec un lien vers la visionneuse filtrée sur ce sondage.
 */
export default function ResumeEnseignant({ surveyId }: { surveyId: string }): JSX.Element {
  const [resume, setResume] = useState<ResumeSondage | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let actif = true;
    void chargerServices()
      .then((services) => services.lireResumeSondage(surveyId))
      .then((r) => actif && setResume(r))
      .catch((err) => {
        console.warn("[feedback] résumé illisible :", err);
        if (actif) setErreur(true);
      });
    return () => {
      actif = false;
    };
  }, [surveyId]);

  const lien = `/mon-espace/retroactions?sondage=${encodeURIComponent(surveyId)}`;

  return (
    <section className={`${styles.root} ${styles.resume}`} aria-label="Résumé des rétroactions (enseignant·e)">
      <p className={styles.resumeTitre}>
        <span aria-hidden="true">💬</span> Rétroactions des étudiant·es{" "}
        <span className={styles.resumeSondage}>· {surveyId}</span>
      </p>
      {erreur ? (
        <p className={styles.resumeTexte}>Impossible de charger le résumé.</p>
      ) : !resume ? (
        <p className={styles.resumeTexte}>Chargement…</p>
      ) : resume.nombre === 0 ? (
        <p className={styles.resumeTexte}>Aucune rétroaction pour cette section.</p>
      ) : (
        <div className={styles.resumeLigne}>
          <strong className={styles.resumeMoyenne}>
            {resume.moyenne.toLocaleString("fr-CA", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} ★
          </strong>
          <span
            className={styles.resumeRepartition}
            role="img"
            aria-label={resume.repartition.map((n, i) => `${i + 1} étoile${i ? "s" : ""} : ${n}`).join(", ")}
          >
            {resume.repartition.map((n, i) => (
              <span key={i} style={{ width: `${(n / resume.nombre) * 100}%`, background: COULEURS[i] }} />
            ))}
          </span>
          <span className={styles.resumeTexte}>
            {resume.nombre} réponse{resume.nombre > 1 ? "s" : ""} · {resume.commentaires} commentaire
            {resume.commentaires > 1 ? "s" : ""}
            {resume.derniere &&
              ` · dernière le ${premierDuMois(new Date(resume.derniere).toLocaleDateString("fr-CA", { day: "numeric", month: "long" }))}`}
          </span>
        </div>
      )}
      <Link to={lien} className={styles.resumeLien}>
        Voir dans la visionneuse →
      </Link>
    </section>
  );
}

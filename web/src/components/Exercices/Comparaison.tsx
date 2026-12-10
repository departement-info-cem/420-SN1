import React, { useEffect, useRef } from "react";
import clsx from "clsx";
import styles from "./Exercices.module.css";
import { LIBELLES, remarqueVisible } from "./calculs";
import { useExercices } from "./ExercicesContext";
import type { ExerciceCatalogue, ExerciceDoc, LectureNotion } from "./types";

/**
 * Écran 3 — Comparaison : le code de l'étudiant à côté d'une solution possible, la remarque validée
 * et les notions de l'exercice. Ouvrir la comparaison est journalisé (consultation-comparaison).
 */
export default function Comparaison({
  exo,
  doc,
  notions,
  onClose,
}: {
  exo: ExerciceCatalogue;
  doc: ExerciceDoc;
  notions: LectureNotion[];
  onClose: () => void;
}): JSX.Element {
  const { journaliserComparaison } = useExercices();
  const fermer = useRef<HTMLButtonElement>(null);
  const remarque = remarqueVisible(doc);

  useEffect(() => {
    journaliserComparaison(exo.rencontre, exo.id);
    const precedent = document.activeElement as HTMLElement | null;
    fermer.current?.focus();
    const surTouche = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", surTouche);
    return () => {
      document.removeEventListener("keydown", surTouche);
      precedent?.focus?.();
    };
    // Une seule journalisation par ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={clsx(styles.carte, styles.fond)} onClick={onClose}>
      <div className={styles.dialogue} role="dialog" aria-modal="true" aria-labelledby="titre-comparaison" onClick={(e) => e.stopPropagation()}>
        <div className={styles.dialogueEntete}>
          <div>
            <h2 id="titre-comparaison">Comparaison — {exo.titre}</h2>
            <span className={styles.badge + " " + (doc.statut === "parfait" ? styles.badgeParfait : doc.statut === "erreur" ? styles.badgeErreur : styles.badgeAmeliorer)}>
              {LIBELLES[doc.statut]}
            </span>
          </div>
          <button ref={fermer} type="button" className={styles.fermer} onClick={onClose} aria-label="Fermer la comparaison">
            ×
          </button>
        </div>

        {remarque && <p className={styles.remarque}>{remarque}</p>}

        <div className={styles.colonnes}>
          <div className={styles.colonne}>
            <h3>Ton code</h3>
            {doc.codeEtudiant ? <pre className={styles.code}>{doc.codeEtudiant}</pre> : <p className={styles.vide}>Aucun code n'a été conservé pour cet exercice.</p>}
          </div>
          <div className={styles.colonne}>
            <h3>Une solution possible</h3>
            {doc.solutionPossible ? (
              <pre className={styles.code}>{doc.solutionPossible}</pre>
            ) : (
              <p className={styles.vide}>Aucune solution possible n'est disponible pour cet exercice.</p>
            )}
            <p className={styles.note}>Il existe souvent plusieurs bonnes façons de résoudre un exercice : compare les idées, pas les lignes.</p>
          </div>
        </div>

        {notions.length > 0 && (
          <>
            <h3>Notions de l'exercice</h3>
            <ul className={styles.listeNotions}>
              {notions.map((n) => (
                <li key={n.id}>
                  <strong>
                    {n.label} — {n.etat === "acquise" ? "acquise" : n.etat === "a-revoir" ? "à revoir" : n.etat === "non-demontree" ? "non démontrée" : "à venir"}
                  </strong>
                  {n.justification ? (
                    <span className={styles.justification}>{n.justification}</span>
                  ) : (
                    doc.remarqueEtat === "en-attente" &&
                    (n.etat === "acquise" || n.etat === "a-revoir") && (
                      <span className={styles.justification}>Justification en attente de validation par ton enseignant.</span>
                    )
                  )}
                </li>
              ))}
            </ul>
            <p className={styles.note}>« Non démontrée » signifie que l'exercice ne permet pas de conclure, pas que tu ne maîtrises pas la notion.</p>
          </>
        )}
      </div>
    </div>
  );
}

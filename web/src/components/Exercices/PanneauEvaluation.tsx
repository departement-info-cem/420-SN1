import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import { chargerServices } from "../Compte/CompteContext";
import styles from "./Exercices.module.css";
import ChoixEvaluation, { NOTE_ENREGISTREMENT, useEvaluation } from "./ChoixEvaluation";
import type { EtudiantSuivi } from "./groupe";
import { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import { usePanneau } from "./usePanneau";
import type { ExerciceCatalogue, ExerciceDoc } from "./types";

/**
 * Écran 26 — Modifier le statut et les notions d'un exercice, en panneau à droite du suivi (mêmes choix que dans la page
 * de validation, voir ChoixEvaluation). Chaque choix est enregistré
 * tout de suite (fonction modifierEvaluation); la valeur de l'IAG est gardée et peut être rétablie. La modification vaut
 * pour la version du code affichée : une relance de la correction la garde, une nouvelle version remise l'efface.
 */
export default function PanneauEvaluation({
  uid,
  etudiant,
  exo,
  doc,
  fermer,
  ouvrirCode,
}: {
  uid: string;
  etudiant: EtudiantSuivi;
  exo: ExerciceCatalogue;
  doc: ExerciceDoc;
  fermer: () => void;
  ouvrirCode?: () => void;
}): JSX.Element {
  const evaluation = useEvaluation(uid, exo, doc);
  const { version, affiche, depassee, erreur, annonce } = evaluation;
  const [justifications, setJustifications] = useState<Map<string, string>>(new Map());
  const { panneau, titre } = usePanneau(fermer);

  useEffect(() => {
    let annule = false;
    chargerServices()
      .then((s) => s.lireJustifications(uid, exo.id, version))
      // Sans les justifications, le panneau reste utilisable : pas de message.
      .then((j) => !annule && setJustifications(j), () => {});
    return () => {
      annule = true;
    };
  }, [uid, exo.id, version]);

  return (
    <div className={clsx(styles.carte, styles.fondPanneau)} onClick={fermer}>
      <div ref={panneau} className={styles.panneauEvaluation} role="dialog" aria-modal="true" aria-labelledby="titre-evaluation" onClick={(e) => e.stopPropagation()}>
        <div className={styles.dialogueEntete}>
          <div>
            <h2 id="titre-evaluation" ref={titre} tabIndex={-1}>
              Modifier le statut et les notions
            </h2>
            <div className={styles.fenetreCelluleSous}>
              <NomOuChiffre e={etudiant} /> · {exo.id}
              {etudiant.groupe && ` · groupe ${etudiant.groupe}`}
            </div>
          </div>
          <button type="button" className={styles.fermer} onClick={fermer} aria-label="Fermer le panneau">
            ×
          </button>
        </div>

        {depassee && (
          <p className={styles.alerteEvaluation} role="alert">
            Une nouvelle version vient d'être corrigée. Ferme ce panneau, puis rouvre-le pour modifier celle-ci.
          </p>
        )}
        {!depassee && doc.iagEnAttente && (
          <p className={styles.alerteEvaluation}>Une correction est en cours. Si l'étudiant·e a remis une nouvelle version, tes changements ne s'y appliqueront pas.</p>
        )}

        <ChoixEvaluation exo={exo} evaluation={evaluation} justifications={justifications} />

        <div className={styles.piedPanneau}>
          {erreur && (
            <p className={styles.erreurRelance} role="alert">
              {erreur}
            </p>
          )}
          <p className={styles.note} role="status">
            {annonce || NOTE_ENREGISTREMENT}
          </p>
          <div className={styles.actionsPanneau}>
            <button type="button" className="button button--primary" onClick={fermer}>
              Terminé
            </button>
            {ouvrirCode && (
              <button type="button" className="button button--secondary" onClick={ouvrirCode}>
                {affiche.solutionPossible ? "Voir son code et la solution possible" : "Voir son code"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

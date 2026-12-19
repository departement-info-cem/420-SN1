import React from "react";
import clsx from "clsx";
import styles from "./Exercices.module.css";
import { BarreProgression } from "./BarreProgression";
import { exercicesDeRencontre, iagAutoriseDe, nouvellesVersions, texteNouvellesVersions, type Comptes } from "./calculs";
import { useExercices } from "./ExercicesContext";

/**
 * Mini-barre sous le titre d'une rencontre du menu de gauche (écran 2). Positionnée par-dessus le bas du lien.
 * Sans consentement : seulement les exercices remis (aucun statut IAG). Un point bleu au bout de la barre signale une
 * nouvelle version en correction (exercice déjà corrigé dont la nouvelle remise attend son statut).
 */
export default function BarreRencontre({ comptes, rencontre }: { comptes: Comptes; rencontre?: number | null }): JSX.Element {
  const { consentement, catalogue, exercices } = useExercices();
  const iag = iagAutoriseDe(consentement);
  const enCours = rencontre ? nouvellesVersions(exercicesDeRencontre(catalogue, rencontre), exercices, iag) : 0;
  return (
    <span className={clsx(styles.carte, styles.barreMenu, enCours > 0 && styles.barreMenuEnCours)}>
      <BarreProgression comptes={comptes} fine iag={iag} />
      {enCours > 0 && (
        <span className={styles.pointEnCours} title={texteNouvellesVersions(enCours)}>
          <span className="sr-only">{texteNouvellesVersions(enCours)}</span>
        </span>
      )}
    </span>
  );
}

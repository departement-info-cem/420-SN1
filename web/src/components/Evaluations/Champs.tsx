/** Champs partagés par l'éditeur d'évaluations (Editeur.tsx) et celui des auto-évaluations (../AutoEvaluations). */
import React, { useState, type JSX } from "react";
import { texteMd } from "./Saisie";
import { Editeur as EditeurCode } from "../TentativeExercice";
import styles from "./Evaluations.module.css";

/** Code Python : la même fenêtre que les exercices (numéros de ligne, Tab = 4 espaces). */
export function ChampCode({ libelle, valeur, onChange }: { libelle: string; valeur: string; onChange: (texte: string) => void }): JSX.Element {
  return (
    // Pas .champ : ses styles de textarea décaleraient le texte par rapport aux numéros de ligne.
    <div className={styles.champEditeur}>
      <span className={styles.libelle}>{libelle}</span>
      <EditeurCode titre="Python" etiquette={libelle} valeur={valeur} onChange={onChange} numeros colore />
    </div>
  );
}

/** Texte en Markdown, avec bascule vers le rendu que verra l'étudiant·e. */
export function ChampMarkdown({ libelle, valeur, onChange }: { libelle: string; valeur: string; onChange: (texte: string) => void }): JSX.Element {
  const [apercu, setApercu] = useState(false);
  return (
    <div className={styles.champ}>
      <span className={styles.actionsLigne}>
        <span className={styles.libelle}>{libelle}</span>
        <button type="button" className="button button--sm button--secondary" aria-pressed={apercu} onClick={() => setApercu(!apercu)}>
          {apercu ? "Modifier" : "Aperçu"}
        </button>
      </span>
      {apercu ? (
        <div className={styles.enonce}>{valeur.trim() ? texteMd(valeur) : <span className={styles.discret}>Rien à afficher.</span>}</div>
      ) : (
        <textarea aria-label={libelle} rows={3} value={valeur} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

/**
 * Réponse à écrire dans une fausse console (« Qu'affiche ce code ? »). Partagée par les questionnaires formatifs
 * (ValidationConnaissances) et les évaluations en classe (Evaluations/Saisie.tsx).
 * Entrée change de ligne. onSuite (optionnel) : Ctrl+Entrée (⌘ sur Mac) passe à la suite.
 */
import React, { type JSX, type Ref } from "react";
import clsx from "clsx";
import styles from "./styles.module.css";

interface Props {
  valeur: string;
  onChange?: (valeur: string) => void;
  /** Lecture seule (ex. sortie de Python dans l'éditeur des auto-évaluations). */
  lecture?: boolean;
  /** Titre dans la barre de la console. */
  titre: string;
  /** Libellé lu par les lecteurs d'écran. */
  libelle: string;
  placeholder: string;
  onSuite?: () => void;
  /** Même largeur et même taille de texte que le panneau de code placé au-dessus (TraceInteractive/PanneauCode). */
  commeLeCode?: boolean;
  champ?: Ref<HTMLTextAreaElement>;
}

export default function ConsoleReponse({ valeur, onChange, titre, libelle, placeholder, onSuite, commeLeCode, champ, lecture }: Props): JSX.Element {
  return (
    <div className={clsx(styles.console, valeur.trim() && styles.consoleRemplie, commeLeCode && styles.commeLeCode)}>
      <div className={styles.consoleBarre} aria-hidden="true">
        <span className={styles.consolePoints}>
          <i />
          <i />
          <i />
        </span>
        <span>{titre}</span>
      </div>
      <label className={styles.consoleLigne}>
        <span className={styles.srOnly}>{libelle}</span>
        <span className={styles.consoleInvite} aria-hidden="true">
          ›
        </span>
        <textarea
          ref={champ}
          rows={Math.max(lecture ? 1 : 3, valeur.split("\n").length)}
          value={valeur}
          readOnly={lecture}
          onChange={(e) => onChange?.(e.target.value)}
          onKeyDown={(e) => {
            if (onSuite && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              onSuite();
            }
          }}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={placeholder}
        />
      </label>
    </div>
  );
}

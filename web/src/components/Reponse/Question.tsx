import React, { createContext, useContext } from "react";
import type { JSX, ReactNode } from "react";
import styles from "./styles.module.css";

/** Vrai à l'intérieur d'une <Question> : la <Reponse> s'affiche alors comme le pied de la carte. */
const DansQuestion = createContext(false);

export function useDansQuestion(): boolean {
  return useContext(DansQuestion);
}

/**
 * Carte d'une question d'une activité « ✍️ À vous de prédire » : le numéro, l'énoncé (texte ou code), puis la
 * <Reponse> correspondante au pied de la carte.
 *
 *     <Question numero={1}>
 *
 *     ```python
 *     print(1 + 1)
 *     ```
 *
 *     <Reponse activite="r09-exemple-predire" numero={1}>
 *
 *     `2`
 *
 *     </Reponse>
 *
 *     </Question>
 */
export default function Question({ numero, children }: { numero: number; children: ReactNode }): JSX.Element {
  return (
    <section className={styles.question} aria-label={`Question ${numero}`}>
      <span className={styles.numero} aria-hidden="true">
        Question {numero}
      </span>
      <div className={styles.enonce}>
        <DansQuestion.Provider value={true}>{children}</DansQuestion.Provider>
      </div>
    </section>
  );
}

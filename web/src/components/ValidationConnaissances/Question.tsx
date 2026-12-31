/**
 * Affichage d'une question : données communes, énoncé, code et correction. Partagé par le questionnaire (index.tsx) et
 * l'aperçu de l'éditeur (../AutoEvaluations/Apercu.tsx). Les couleurs viennent de styles.conteneur ou styles.couleurs.
 */
import React, { type JSX, type ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import CodeBlock from "@theme/CodeBlock";
import QuestionText from "../Quiz/QuestionText";
import { diagnostic, nettoyerCode } from "./correction";
import type { Questionnaire, QuestionValidation, TableauDonnees as Tableau, Variante } from "./types";
import styles from "./styles.module.css";

const ENONCE_PAR_DEFAUT = "Qu'affiche ce code dans la console ?";

export interface ItemResolu {
  numero: number;
  question: QuestionValidation;
  variante: Variante;
}

/**
 * Code commun à toutes les questions (ex. la fonction qui crée les données). S'il est accompagné
 * d'un tableau de données, le tableau est toujours visible et le code est replié dessous ;
 * sinon, seul le code est affiché, replié.
 */
export function Preambule({ questionnaire, variante }: { questionnaire: Questionnaire; variante: number }): JSX.Element | null {
  const p = questionnaire.versions?.[variante] ?? questionnaire.preambule;
  if (!p) return null;
  const code = (
    <CodeBlock language="python" showLineNumbers>
      {nettoyerCode(p.code)}
    </CodeBlock>
  );
  if (!p.tableau) {
    return (
      <details className={styles.preambule}>
        <summary>📊 {p.titre}</summary>
        {code}
      </details>
    );
  }
  return (
    <TableauDonnees titre={p.titre} tableau={p.tableau}>
      <details className={styles.donneesCode}>
        <summary>Voir le code qui crée ces données</summary>
        {code}
      </details>
    </TableauDonnees>
  );
}

/** Contenu d'un DataFrame, tel que Pandas l'affiche. `children` : sous le tableau. */
export function TableauDonnees({ titre, tableau: t, children }: { titre: string; tableau: Tableau; children?: ReactNode }): JSX.Element {
  // Colonne numérique : alignée à droite, comme dans l'affichage de Pandas.
  const numeriques = t.colonnes.map((_, j) =>
    t.lignes.every((ligne) => ligne[j] === "NaN" || !Number.isNaN(Number(ligne[j]))),
  );
  return (
    <div className={styles.donnees}>
      <p className={styles.donneesTitre}>
        📊 {titre}{" "}
        <span className={styles.donneesTaille}>
          · {t.lignes.length} lignes × {t.colonnes.length} colonnes
        </span>
      </p>
      <div className={styles.donneesDefilement}>
        <table className={styles.donneesTableau}>
          <thead>
            <tr>
              <th className={styles.donneesIndex}>
                <span className={styles.srOnly}>Index</span>
              </th>
              {t.colonnes.map((c, j) => (
                <th key={c} className={clsx(numeriques[j] && styles.donneesNum)}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.lignes.map((ligne, i) => (
              <tr key={i}>
                <th scope="row" className={styles.donneesIndex}>
                  {i}
                </th>
                {ligne.map((v, j) => (
                  <td
                    key={j}
                    className={clsx(numeriques[j] && styles.donneesNum, v === "NaN" && styles.donneesNan)}
                  >
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {children}
    </div>
  );
}

/** Étiquette de la notion évaluée (dorée pour un défi, qui combine plusieurs notions). */
export function EtiquetteNotion({ question }: { question: QuestionValidation }): JSX.Element {
  return (
    <span className={clsx(styles.notion, question.defi && styles.notionDefi)}>
      {question.defi && "🏆 Défi · "}
      {question.notion}
    </span>
  );
}

/** Ce que l'étudiant·e lit avant de répondre : données communes, énoncé et code de la variante. */
export function EnonceQuestion({ questionnaire, question, variante }: { questionnaire: Questionnaire; question: QuestionValidation; variante: Variante }): JSX.Element {
  return (
    <>
      <Preambule questionnaire={questionnaire} variante={question.variantes.indexOf(variante)} />
      <div className={styles.enonce}>
        <QuestionText texte={variante.enonce ?? question.enonce ?? ENONCE_PAR_DEFAUT} />
      </div>
      {variante.code && (
        <CodeBlock language="python" showLineNumbers>
          {nettoyerCode(variante.code)}
        </CodeBlock>
      )}
    </>
  );
}

export function CorrectionQuestion({
  questionnaire,
  idAncre,
  rang,
  question,
  variante,
  reponse,
  correcte,
  enseignant = false,
}: ItemResolu & {
  questionnaire: Questionnaire;
  idAncre: string;
  rang: number;
  reponse: string;
  correcte: boolean;
  /** Lue par l'enseignant·e : « Sa réponse ». */
  enseignant?: boolean;
}): JSX.Element {
  const indice = correcte ? null : diagnostic(reponse, variante);
  const vide = !reponse.trim();

  return (
    <article
      id={idAncre}
      className={clsx(
        styles.carte,
        styles.carteCorrection,
        question.defi && styles.carteDefi,
        correcte ? styles.carteBonne : styles.carteMauvaise,
      )}
    >
      <div className={styles.enteteQuestion}>
        <h4 className={styles.numero}>
          <span className={clsx(styles.numeroBulle, correcte ? styles.bulleBonne : styles.bulleMauvaise)} aria-hidden="true">
            {correcte ? "✓" : "✗"}
          </span>
          Question {rang}
          <span className={styles.srOnly}>{correcte ? " : bonne réponse" : " : réponse erronée"}</span>
        </h4>
        <EtiquetteNotion question={question} />
      </div>

      <EnonceQuestion questionnaire={questionnaire} question={question} variante={variante} />

      <div className={styles.comparaison}>
        <div className={clsx(styles.sortieBloc, correcte ? styles.sortieBlocBon : styles.sortieBlocMauvais)}>
          <span className={styles.sortieEtiquette}>{enseignant ? "Sa réponse" : "Votre réponse"}</span>
          {vide ? <em className={styles.aucune}>(aucune réponse)</em> : <code className={styles.sortie}>{reponse.trim()}</code>}
        </div>
        {!correcte && (
          <div className={clsx(styles.sortieBloc, styles.sortieBlocBon)}>
            <span className={styles.sortieEtiquette}>Réponse attendue</span>
            <code className={styles.sortie}>{variante.reponse}</code>
          </div>
        )}
      </div>
      {indice && <p className={styles.indice}>💡 {indice}</p>}

      <details className={styles.explication} open={!correcte}>
        <summary>💬 Explication</summary>
        <QuestionText texte={variante.explication} />
      </details>
      <details className={styles.explication}>
        <summary>🎓 Pourquoi cette question?</summary>
        <QuestionText texte={question.justification} />
        {question.lien && (
          <p>
            <Link to={question.lien} target="_blank" rel="noopener">
              Revoir la matière : {question.notion} ↗
            </Link>
          </p>
        )}
      </details>
    </article>
  );
}

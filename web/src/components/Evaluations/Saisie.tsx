/**
 * Saisie des trois genres d'éléments d'une évaluation (parcours étudiant·e, maquette 7).
 *  - question : même présentation que ValidationConnaissances (énoncé, code, réponse ou choix);
 *  - trace : le tableau de TraceInteractive, sans coup de pouce ni validation (voir TraceInteractive/evaluation.tsx);
 *  - code à écrire : boîte de texte brut à chasse fixe, comme TentativeExercice, sans exécution.
 * Aucune bonne réponse n'est montrée ici.
 */
import React, { type JSX } from "react";
import Markdown from "markdown-to-jsx";
import { PanneauCode } from "../TraceInteractive/partage";
import { nettoyerCode } from "../TraceInteractive/correction";
import { TraceASaisir } from "../TraceInteractive/evaluation";
import type { Element, ElementCode, ElementQuestion, Reponse, ReponseCode, ReponseQuestion, ReponseTrace } from "./types";
import styles from "./Evaluations.module.css";

export const texteMd = (t: string) => <Markdown options={{ forceBlock: true }}>{t}</Markdown>;

export function libelleGenre(e: Element): string {
  return e.type === "question" ? "Question" : e.type === "trace" ? "Trace" : "Code à écrire";
}

export function SaisieElement({ element, reponse, onChange }: { element: Element; reponse: Reponse | undefined; onChange: (r: Reponse) => void }): JSX.Element {
  if (element.type === "question") return <SaisieQuestion element={element} reponse={reponse as ReponseQuestion | undefined} onChange={onChange} />;
  if (element.type === "trace") {
    const r = reponse as ReponseTrace | undefined;
    return (
      <TraceASaisir
        titre={element.titre ?? "Trace d'exécution"}
        code={element.code}
        reponse={r}
        onChange={(portees, lignes) => onChange({ type: "trace", portees, lignes })}
      />
    );
  }
  return <SaisieCode element={element} reponse={reponse as ReponseCode | undefined} onChange={onChange} />;
}

function SaisieQuestion({ element, reponse, onChange }: { element: ElementQuestion; reponse?: ReponseQuestion; onChange: (r: Reponse) => void }): JSX.Element {
  const valeur = reponse?.texte ?? "";
  const nom = `reponse-${element.id}`;
  return (
    <>
      {element.code && <PanneauCode code={nettoyerCode(element.code)} />}
      {element.choix ? (
        <fieldset className={styles.choix}>
          <legend className={styles.libelle}>Ta réponse</legend>
          {element.choix.map((c) => (
            <label key={c} className={styles.choixLigne}>
              <input type="radio" name={nom} checked={valeur === c} onChange={() => onChange({ type: "question", texte: c })} />
              <span>{texteMd(c)}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <label className={styles.champ}>
          <span className={styles.libelle}>Ta réponse</span>
          <textarea
            className={styles.saisieCourte}
            rows={Math.min(6, Math.max(1, valeur.split("\n").length))}
            value={valeur}
            spellCheck={false}
            onChange={(e) => onChange({ type: "question", texte: e.target.value })}
          />
          <span className={styles.aide}>Écris exactement ce qui s'affiche dans la console (une ligne par ligne affichée).</span>
        </label>
      )}
    </>
  );
}

function SaisieCode({ element, reponse, onChange }: { element: ElementCode; reponse?: ReponseCode; onChange: (r: Reponse) => void }): JSX.Element {
  // Le code de départ (données fournies) est déjà dans la zone; il ne compte comme réponse qu'une fois modifié.
  const valeur = reponse?.code ?? element.depart ?? "";
  const id = `code-${element.id}`;
  return (
    <div className={styles.champ}>
      <label htmlFor={id} className={styles.libelle}>
        Ton code <span className={styles.discret}>· texte brut, sans exécution, comme sur papier</span>
      </label>
      <textarea
        id={id}
        className={styles.zoneCode}
        rows={Math.max(10, valeur.split("\n").length + 2)}
        spellCheck={false}
        value={valeur}
        placeholder="Écris ton code Python ici"
        onKeyDown={(e) => {
          if (e.key !== "Tab" || e.shiftKey) return;
          e.preventDefault();
          const t = e.currentTarget;
          const debut = t.selectionStart;
          const suite = `${valeur.slice(0, debut)}    ${valeur.slice(t.selectionEnd)}`;
          onChange({ type: "code", code: suite });
          requestAnimationFrame(() => t.setSelectionRange(debut + 4, debut + 4));
        }}
        onChange={(e) => onChange({ type: "code", code: e.target.value })}
      />
      <span className={styles.aide}>Tabulation = 4 espaces. Ton code sera envoyé tel quel au moment de la soumission.</span>
    </div>
  );
}

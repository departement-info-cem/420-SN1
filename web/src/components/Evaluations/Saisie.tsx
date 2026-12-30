/**
 * Saisie des trois genres d'éléments d'une évaluation (parcours étudiant·e, maquette 7).
 *  - question : même présentation que ValidationConnaissances (énoncé, code, réponse dans la console partagée ConsoleReponse);
 *  - trace : le tableau de TraceInteractive, sans coup de pouce ni validation (voir TraceInteractive/evaluation.tsx);
 *  - code à écrire : l'éditeur de TentativeExercice (numéros de ligne, sans coloration), sans exécution.
 * Aucune bonne réponse n'est montrée ici.
 */
import React, { type JSX } from "react";
import Markdown from "markdown-to-jsx";
import ConsoleReponse from "../ConsoleReponse";
import { Editeur as EditeurCode } from "../TentativeExercice";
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
  return (
    <>
      {element.code && <PanneauCode code={nettoyerCode(element.code)} />}
      <ConsoleReponse
        commeLeCode
        valeur={valeur}
        onChange={(texte) => onChange({ type: "question", texte })}
        titre="Console — ta réponse"
        libelle="Ta réponse : exactement ce que le code affiche dans la console. Entrée : nouvelle ligne"
        placeholder="Écris exactement ce que le code affiche. Entrée : nouvelle ligne"
      />
    </>
  );
}

function SaisieCode({ element, reponse, onChange }: { element: ElementCode; reponse?: ReponseCode; onChange: (r: Reponse) => void }): JSX.Element {
  // Le code de départ (données fournies) est déjà dans la zone; il ne compte comme réponse qu'une fois modifié.
  const valeur = reponse?.code ?? element.depart ?? "";
  return (
    // Pas .champ : ses styles de textarea décaleraient le texte par rapport aux numéros de ligne.
    <div className={styles.champEditeur}>
      <span className={styles.libelle}>
        Ton code <span className={styles.discret}>· texte brut, sans exécution, comme sur papier</span>
      </span>
      <EditeurCode titre="programme.py" etiquette="Ton code Python" valeur={valeur} onChange={(code) => onChange({ type: "code", code })} numeros />
      <span className={styles.aide}>Ton code sera envoyé tel quel au moment de la soumission.</span>
    </div>
  );
}

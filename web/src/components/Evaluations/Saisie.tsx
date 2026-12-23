/**
 * Saisie des trois genres d'éléments d'une évaluation (parcours étudiant·e, maquette 7).
 *  - question : même présentation que ValidationConnaissances (énoncé, code, réponse ou choix);
 *  - trace : tableau de trace dont l'étudiant·e construit les colonnes, comme TraceInteractive (même modèle de
 *    données, corrigé ensuite par la même fonction « corriger »), sans exécution pas à pas;
 *  - code à écrire : boîte de texte brut à chasse fixe, comme TentativeExercice, sans exécution.
 * Aucune bonne réponse n'est montrée ici.
 */
import React, { type JSX } from "react";
import Markdown from "markdown-to-jsx";
import { PanneauCode } from "../TraceInteractive/partage";
import { ligneVide, nettoyerCode, nouvelId, porteeVide, type LigneSaisie, type PorteeSaisie } from "../TraceInteractive/correction";
import type { Element, ElementCode, ElementQuestion, ElementTrace, Reponse, ReponseCode, ReponseQuestion, ReponseTrace } from "./types";
import styles from "./Evaluations.module.css";

export const texteMd = (t: string) => <Markdown options={{ forceBlock: true }}>{t}</Markdown>;

export function libelleGenre(e: Element): string {
  return e.type === "question" ? "Question" : e.type === "trace" ? "Trace" : "Code à écrire";
}

export function SaisieElement({ element, reponse, onChange }: { element: Element; reponse: Reponse | undefined; onChange: (r: Reponse) => void }): JSX.Element {
  if (element.type === "question") return <SaisieQuestion element={element} reponse={reponse as ReponseQuestion | undefined} onChange={onChange} />;
  if (element.type === "trace") return <SaisieTrace element={element} reponse={reponse as ReponseTrace | undefined} onChange={onChange} />;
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

/** Tableau de départ : une portée « globale » avec une colonne, et trois lignes vides. */
export function traceVide(): ReponseTrace {
  return { type: "trace", portees: [porteeVide("globale")], lignes: [ligneVide(), ligneVide(), ligneVide()] };
}

function SaisieTrace({ element, reponse, onChange }: { element: ElementTrace; reponse?: ReponseTrace; onChange: (r: Reponse) => void }): JSX.Element {
  const r = reponse ?? traceVide();
  const maj = (portees: PorteeSaisie[], lignes: LigneSaisie[]) => onChange({ type: "trace", portees, lignes });
  const colonnes = r.portees.flatMap((p) => p.variables.map((v, i) => ({ p, v, premiere: i === 0 })));

  const renommerPortee = (id: string, nom: string) => maj(r.portees.map((p) => (p.id === id ? { ...p, nom } : p)), r.lignes);
  const renommerVariable = (pid: string, vid: string, nom: string) =>
    maj(r.portees.map((p) => (p.id === pid ? { ...p, variables: p.variables.map((v) => (v.id === vid ? { ...v, nom } : v)) } : p)), r.lignes);
  const ajouterVariable = (pid: string) => maj(r.portees.map((p) => (p.id === pid ? { ...p, variables: [...p.variables, { id: nouvelId(), nom: "" }] } : p)), r.lignes);
  const retirerVariable = (pid: string, vid: string) =>
    maj(
      r.portees.map((p) => (p.id === pid ? { ...p, variables: p.variables.filter((v) => v.id !== vid) } : p)).filter((p) => p.variables.length > 0),
      r.lignes.map((l) => {
        const { [vid]: _retiree, ...valeurs } = l.valeurs;
        return { ...l, valeurs };
      }),
    );
  const majLigne = (i: number, l: Partial<LigneSaisie>) => maj(r.portees, r.lignes.map((x, j) => (j === i ? { ...x, ...l } : x)));

  return (
    <>
      <PanneauCode code={nettoyerCode(element.code)} />
      <p className={styles.aide}>Conventions de la recette « Produire une trace ». Pas d'exécution pas à pas pendant l'évaluation.</p>
      <div className={styles.tableauDefilant}>
        <table className={styles.trace}>
          <thead>
            <tr>
              <th rowSpan={2}># ligne</th>
              <th rowSpan={2}>contexte</th>
              {r.portees.map((p) => (
                <th key={p.id} colSpan={p.variables.length} className={styles.portee}>
                  <input aria-label="Nom de la portée" value={p.nom} placeholder="portée" onChange={(e) => renommerPortee(p.id, e.target.value)} />
                  <button type="button" className={styles.mini} onClick={() => ajouterVariable(p.id)} aria-label={`Ajouter une variable à ${p.nom || "la portée"}`}>
                    ＋
                  </button>
                </th>
              ))}
              <th rowSpan={2}>affichage</th>
              <th rowSpan={2}>
                <span className={styles.invisible}>Actions</span>
              </th>
            </tr>
            <tr>
              {colonnes.map(({ p, v }) => (
                <th key={v.id} className={styles.variable}>
                  <input aria-label="Nom de la variable" value={v.nom} placeholder="variable" onChange={(e) => renommerVariable(p.id, v.id, e.target.value)} />
                  <button type="button" className={styles.mini} onClick={() => retirerVariable(p.id, v.id)} aria-label={`Retirer la colonne ${v.nom || ""}`}>
                    ✕
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.lignes.map((l, i) => (
              <tr key={i}>
                <td>
                  <input aria-label={`# ligne, rangée ${i + 1}`} value={l.ligne} inputMode="numeric" onChange={(e) => majLigne(i, { ligne: e.target.value })} />
                </td>
                <td>
                  <input aria-label={`contexte, rangée ${i + 1}`} value={l.contexte} onChange={(e) => majLigne(i, { contexte: e.target.value })} />
                </td>
                {colonnes.map(({ v }) => (
                  <td key={v.id}>
                    <input
                      aria-label={`${v.nom || "variable"}, rangée ${i + 1}`}
                      value={l.valeurs[v.id] ?? ""}
                      onChange={(e) => majLigne(i, { valeurs: { ...l.valeurs, [v.id]: e.target.value } })}
                    />
                  </td>
                ))}
                <td>
                  <input aria-label={`affichage, rangée ${i + 1}`} value={l.affichage} onChange={(e) => majLigne(i, { affichage: e.target.value })} />
                </td>
                <td>
                  <button type="button" className={styles.mini} aria-label={`Retirer la rangée ${i + 1}`} onClick={() => maj(r.portees, r.lignes.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.actionsLigne}>
        <button type="button" className="button button--sm button--secondary" onClick={() => maj(r.portees, [...r.lignes, ligneVide()])}>
          ＋ Ajouter une rangée
        </button>
        <button type="button" className="button button--sm button--secondary" onClick={() => maj([...r.portees, porteeVide("")], r.lignes)}>
          ＋ Ajouter une portée
        </button>
      </div>
    </>
  );
}

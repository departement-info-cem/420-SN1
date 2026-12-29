/**
 * Lecture d'un élément répondu, à côté de ce qui était attendu : révélation des réponses après un petit contrôle
 * (maquette 9) et correction par l'enseignant·e (maquette 14).
 */
import React, { Suspense, lazy, useState, type JSX } from "react";
import { PanneauCode } from "../TraceInteractive/partage";
import { nettoyerCode } from "../TraceInteractive/correction";
import { TraceCorrigee } from "../TraceInteractive/evaluation";
import type { CorrigeCode, CorrigeElement, CorrigeQuestion, CorrigeTrace, Element, Reponse } from "./types";
import { corrigeVu, elementVu } from "./types";
import { formaterNote, traceExercice, type Bilan, type NoteElement } from "./correction";
import { texteMd } from "./Saisie";
import styles from "./Evaluations.module.css";

/** Le même pas à pas que dans les pages du cours (Python dans le navigateur) : chargé seulement au clic. */
const ExecutionPasAPas = lazy(() => import("../ExecutionPasAPas"));

/** Code de l'élément; avec `pasAPas`, un bouton le remplace par son exécution ligne par ligne. */
function CodeLu({ code: brut, prealable, pasAPas }: { code: string; prealable?: string; pasAPas: boolean }): JSX.Element {
  const [ouvert, setOuvert] = useState(false);
  const code = nettoyerCode(brut);
  if (ouvert) {
    return (
      <Suspense fallback={<PanneauCode code={code} />}>
        <ExecutionPasAPas code={code} prealable={prealable} sansPile onFermer={() => setOuvert(false)} />
      </Suspense>
    );
  }
  return (
    <>
      <PanneauCode code={code} />
      {pasAPas && (
        <div>
          <button type="button" className="button button--sm button--outline button--primary" onClick={() => setOuvert(true)}>
            ▶ Exécuter pas à pas
          </button>
        </div>
      )}
    </>
  );
}

/** Pointage montré à l'étudiant·e avec les réponses attendues (correction automatique). */
export function Pointage({ bilan }: { bilan: Bilan }): JSX.Element {
  return (
    <div className={styles.pointage}>
      <div className={styles.libelle}>Ton pointage</div>
      {bilan.maxNote > 0 && (
        <div className={styles.noteGeante}>
          {formaterNote(bilan.total)} / {formaterNote(bilan.maxNote)}
        </div>
      )}
      {bilan.aCorriger > 0 && (
        <p>
          {bilan.aCorriger > 1 ? `${bilan.aCorriger} éléments restent à corriger` : "1 élément reste à corriger"} par ton enseignant·e (
          {formaterNote(bilan.max - bilan.maxNote)} points).
        </p>
      )}
      <p className={styles.discret}>Correction automatique : ton enseignant·e peut ajuster ta note.</p>
    </div>
  );
}

/** « ✓ 1 / 1 » à côté du titre d'un élément. */
export function NoteObtenue({ note }: { note: NoteElement | undefined }): JSX.Element | null {
  if (!note) return null;
  if (note.retenue === null) return <span className={styles.discret}>À corriger par ton enseignant·e · {formaterNote(note.max)} pts</span>;
  const ton = note.retenue >= note.max ? "complete" : note.retenue > 0 ? "partielle" : "nulle";
  return (
    <span className={`${styles.noteObtenue} ${styles[`note_${ton}`]}`}>
      <span aria-hidden>{ton === "complete" ? "✓" : ton === "partielle" ? "◐" : "✗"}</span> {formaterNote(note.retenue)} / {formaterNote(note.max)}
    </span>
  );
}

export function LectureElement({
  element: brut,
  reponse,
  corrige: corrigeBrut,
  variante = 0,
  pourEnseignant = false,
  pasAPas = false,
}: {
  element: Element;
  reponse: Reponse | undefined;
  corrige: CorrigeElement | undefined;
  /** Version reçue par l'étudiant·e (questions à variantes). */
  variante?: number;
  /** Montre aussi la grille de correction des codes à écrire. */
  pourEnseignant?: boolean;
  /** Bouton « Exécuter pas à pas » sous le code (vue de l'étudiant·e après la soumission). */
  pasAPas?: boolean;
}): JSX.Element {
  const element = elementVu(brut, variante);
  const corrige = element.type === "code" ? corrigeBrut : (corrigeVu(corrigeBrut as CorrigeQuestion | undefined, variante) as CorrigeElement | undefined);
  if (element.type === "question") {
    const c = corrige as CorrigeQuestion | undefined;
    const texte = reponse?.type === "question" ? reponse.texte : "";
    return (
      <div className={styles.lecture}>
        {element.code && <CodeLu code={element.code} prealable={element.prealable} pasAPas={pasAPas} />}
        <div className={styles.deuxColonnes}>
          <div>
            <div className={styles.libelle}>Réponse donnée</div>
            {texte.trim() ? <pre className={styles.pre}>{texte}</pre> : <p className={styles.discret}>Aucune réponse</p>}
          </div>
          <div>
            <div className={styles.libelle}>Réponse attendue</div>
            <pre className={styles.pre}>{c?.reponse ?? "?"}</pre>
            {!!c?.acceptees?.length && <p className={styles.discret}>Aussi acceptées : {c.acceptees.join(" · ")}</p>}
          </div>
        </div>
        {c?.explication && (
          <div className={styles.explication}>
            <div className={styles.libelle}>Explication</div>
            {texteMd(c.explication)}
          </div>
        )}
      </div>
    );
  }
  if (element.type === "trace") {
    const c = corrige as CorrigeTrace | undefined;
    if (!c) return <PanneauCode code={nettoyerCode(element.code)} />;
    return (
      <div className={styles.lecture}>
        <TraceCorrigee trace={traceExercice(element, c)} reponse={reponse?.type === "trace" ? reponse : undefined} points={element.points} />
        {c.explication && (
          <div className={styles.explication}>
            <div className={styles.libelle}>Explication</div>
            {texteMd(c.explication)}
          </div>
        )}
      </div>
    );
  }
  const c = corrige as CorrigeCode | undefined;
  const code = reponse?.type === "code" ? reponse.code : "";
  return (
    <div className={styles.lecture}>
      <div className={styles.deuxColonnes}>
        <div>
          <div className={styles.libelle}>Code écrit</div>
          {code.trim() ? <pre className={styles.pre}>{code}</pre> : <p className={styles.discret}>Aucun code</p>}
        </div>
        <div>
          <div className={styles.libelle}>Solution possible</div>
          {c?.solution ? <pre className={styles.pre}>{c.solution}</pre> : <p className={styles.discret}>Aucune solution fournie</p>}
          {pourEnseignant && c?.grille && (
            <>
              <div className={styles.libelle}>Grille</div>
              <div className={styles.explication}>{texteMd(c.grille)}</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

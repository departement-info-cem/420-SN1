import React, { JSX, useMemo, useState } from "react";
import clsx from "clsx";
import CodeBlock from "@theme/CodeBlock";
import TableauDonnees from "./index";
import styles from "./labo.module.css";
import {
  ErreurColonne,
  JEUX,
  Operation,
  Table,
  appliquer,
  codeOperation,
  libelleOperation,
  verbeOperation,
} from "./moteur";

type Props = {
  /** Ce qu'on cherche à obtenir, en mots. */
  consigne: React.ReactNode;
  /** Les opérations, dans l'ordre (souvent mauvais) où elles sont proposées au départ. */
  etapes: Operation[];
  /** Le bon ordre, pour vérifier le résultat (indices dans « etapes »). */
  solution: number[];
  jeu?: keyof typeof JEUX;
};

type Execution = {
  tables: Table[];
  erreur?: { etape: number; colonne: string };
};

function executer(depart: Table, ops: Operation[]): Execution {
  const tables: Table[] = [];
  let t = depart;
  for (let i = 0; i < ops.length; i++) {
    try {
      t = appliquer(t, ops[i]);
      tables.push(t);
    } catch (e) {
      if (e instanceof ErreurColonne) return { tables, erreur: { etape: i, colonne: e.colonne } };
      throw e;
    }
  }
  return { tables };
}

function memeResultat(a: Table, b: Table): boolean {
  return (
    a.colonnes.join() === b.colonnes.join() && a.lignes.map((l) => l.index).join() === b.lignes.map((l) => l.index).join()
  );
}

/**
 * Laboratoire : l'étudiant·e change l'ordre des opérations (↑ ↓) et voit le code Pandas, le tableau après
 * chaque étape, une éventuelle KeyError, et si le résultat final correspond à la consigne.
 */
export default function LaboOrdre({ consigne, etapes, solution, jeu = "elements" }: Props): JSX.Element {
  const [ordre, setOrdre] = useState<number[]>(() => etapes.map((_, i) => i));
  const [choisie, setChoisie] = useState<number | null>(null);
  // Glisser-déposer : position de l'étape saisie et position survolée.
  const [saisie, setSaisie] = useState<number | null>(null);
  const [survol, setSurvol] = useState<number | null>(null);

  const depart = JEUX[jeu];
  const ops = ordre.map((i) => etapes[i]);
  const execution = useMemo(() => executer(depart, ops), [ordre]);
  const attendu = useMemo(() => executer(depart, solution.map((i) => etapes[i])).tables.at(-1)!, []);
  const final = execution.erreur ? null : execution.tables.at(-1)!;
  const reussi = final !== null && memeResultat(final, attendu);

  const deplacer = (pos: number, delta: number) => {
    const cible = pos + delta;
    if (cible < 0 || cible >= ordre.length) return;
    const nouveau = [...ordre];
    [nouveau[pos], nouveau[cible]] = [nouveau[cible], nouveau[pos]];
    setOrdre(nouveau);
    setChoisie(null);
  };

  /** Déplace l'étape de la position « de » vers la position « vers » (glisser-déposer). */
  const deposer = (de: number, vers: number) => {
    if (de === vers) return;
    const nouveau = [...ordre];
    const [etape] = nouveau.splice(de, 1);
    nouveau.splice(vers, 0, etape);
    setOrdre(nouveau);
    setChoisie(null);
  };

  const code = [
    'df = pd.read_csv("elements_extrait.csv")',
    ...ops.map((op, i) => `resultat = ${codeOperation(op, i === 0 ? "df" : "resultat")}`),
    "print(resultat)",
  ].join("\n");

  const etapeAffichee = choisie ?? (execution.erreur ? execution.erreur.etape - 1 : ops.length - 1);

  return (
    <div className={styles.labo}>
      <div className={styles.consigne}>
        <strong>🎯 Objectif :</strong> {consigne}
      </div>

      <div className={styles.colonnes}>
        <ol className={styles.etapes}>
          {ops.map((op, pos) => {
            const enErreur = execution.erreur?.etape === pos;
            const nonExecutee = execution.erreur !== undefined && pos > execution.erreur.etape;
            return (
              <li
                key={ordre[pos]}
                draggable
                onDragStart={(e) => {
                  setSaisie(pos);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (survol !== pos) setSurvol(pos);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (saisie !== null) deposer(saisie, pos);
                  setSaisie(null);
                  setSurvol(null);
                }}
                onDragEnd={() => {
                  setSaisie(null);
                  setSurvol(null);
                }}
                className={clsx(
                  styles.etape,
                  styles[`type_${op.type}`],
                  enErreur && styles.etapeErreur,
                  nonExecutee && styles.etapeIgnoree,
                  etapeAffichee === pos && styles.etapeChoisie,
                  saisie === pos && styles.etapeSaisie,
                  saisie !== null && survol === pos && saisie !== pos && styles.etapeCible,
                )}
              >
                <span className={styles.poignee} title="Glisser pour déplacer" aria-hidden>
                  ⠿
                </span>
                <button
                  type="button"
                  className={styles.corps}
                  onClick={() => !enErreur && !nonExecutee && setChoisie(pos)}
                  title="Voir le tableau après cette étape"
                >
                  <span className={styles.numero}>{pos + 1}</span>
                  <span>
                    <strong>{verbeOperation(op)}</strong> {libelleOperation(op)}
                    <span className={styles.apercu}>
                      {enErreur
                        ? "💥 KeyError"
                        : nonExecutee
                          ? "non exécutée"
                          : `→ ${execution.tables[pos].lignes.length} ligne(s) × ${execution.tables[pos].colonnes.length} colonne(s)`}
                    </span>
                  </span>
                </button>
                <span className={styles.fleches}>
                  <button type="button" onClick={() => deplacer(pos, -1)} disabled={pos === 0} aria-label="Monter">
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => deplacer(pos, 1)}
                    disabled={pos === ops.length - 1}
                    aria-label="Descendre"
                  >
                    ↓
                  </button>
                </span>
              </li>
            );
          })}
        </ol>

        <div className={styles.code}>
          <CodeBlock language="python">{code}</CodeBlock>
        </div>
      </div>

      {execution.erreur ? (
        <div className={clsx(styles.verdict, styles.erreur)}>
          <strong>💥 Erreur à l'étape {execution.erreur.etape + 1} :</strong>{" "}
          <code>KeyError: '{execution.erreur.colonne}'</code>
          <br />
          La colonne <code>{execution.erreur.colonne}</code> n'existe plus à ce moment-là : une étape précédente l'a
          retirée en sélectionnant d'autres colonnes. Une opération ne peut utiliser que les colonnes encore présentes.
        </div>
      ) : reussi ? (
        <div className={clsx(styles.verdict, styles.succes)}>
          <strong>✅ Bon ordre!</strong> Le résultat correspond à l'objectif.
        </div>
      ) : (
        <div className={clsx(styles.verdict, styles.piege)}>
          <strong>⚠️ Aucune erreur… mais le résultat est faux.</strong> Le code s'exécute sans problème, mais le
          tableau obtenu n'est pas celui demandé. C'est le piège le plus sournois : Python ne peut pas deviner
          l'intention. Comparez le résultat avec l'objectif.
        </div>
      )}

      {etapeAffichee >= 0 && (
        <TableauDonnees
          jeu={jeu}
          avant={ops.slice(0, etapeAffichee + 1)}
          nom={`resultat (après l'étape ${etapeAffichee + 1})`}
          legende="Cliquez sur une étape pour voir le tableau à ce moment-là."
        />
      )}
    </div>
  );
}

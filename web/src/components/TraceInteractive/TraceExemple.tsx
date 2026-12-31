import React, { type JSX, type ReactNode } from "react";
import clsx from "clsx";
import { useCompte } from "../Compte/CompteContext";
import { colonnesDe, ligneAttendue } from "./correction";
import { EXEMPLES, type NomExemple } from "./exemples";
import TraceInteractive from "./index";
import styles from "./styles.module.css";

interface PropsExemple {
  exemple: NomExemple;
  titre: string;
  /** Affiche l'invitation à utiliser le guide, qui commence par ce texte (ex. « Pour votre toute première trace »). */
  premiereFois?: ReactNode;
  children?: ReactNode;
}

/** Exemple à refaire avec le guide pas à pas. Comme les autres traces, il n'est pas dans la version hors ligne (examens). */
export default function TraceExemple({ exemple, titre, premiereFois, children }: PropsExemple): JSX.Element | null {
  const { horsLigne } = useCompte();
  if (horsLigne) return null;
  return (
    <>
      <h3>{titre}</h3>
      {premiereFois && (
        <p>
          👉 <strong>{premiereFois}, cliquez sur « Me guider pas à pas »</strong> : le guide vous montre quoi faire, une étape à la fois. 💪
        </p>
      )}
      {children}
      <TraceInteractive trace={EXEMPLES[exemple]} guide />
    </>
  );
}

/** Résultat attendu d'un exemple, en lecture seule : même tableau que celui à remplir (cases barrées, valeurs changées en vert). */
export function ResultatTrace({ exemple }: { exemple: NomExemple }): JSX.Element {
  const trace = EXEMPLES[exemple];
  const colonnes = colonnesDe(trace);
  const lignes = trace.etapes.map((e) => ligneAttendue(trace, e));
  return (
    <div className={clsx(styles.conteneur, styles.resultat)}>
      <div className={styles.defilementTableau}>
        <table className={clsx(styles.tableau, styles.tableauResultat)} aria-label={`Trace attendue : ${trace.titre}`}>
          <thead>
            <tr>
              <th rowSpan={3} className={styles.colIndex} aria-label="Numéro de la ligne du tableau" />
              <th rowSpan={3} className={styles.colLigne}>
                # ligne
              </th>
              <th rowSpan={3} className={styles.colContexte}>
                contexte
              </th>
              <th colSpan={colonnes.length} className={styles.enteteGroupe}>
                Portées et variables
              </th>
              <th rowSpan={3} className={styles.colAffichage}>
                affichage
              </th>
            </tr>
            <tr>
              {trace.portees.map((p) => (
                <th key={p.nom} colSpan={p.variables.length} className={clsx(styles.entetePortee, styles.debutPortee)}>
                  <span className={styles.genreEntete}>portée</span> {p.nom}
                </th>
              ))}
            </tr>
            <tr>
              {colonnes.map((c) => (
                <th key={`${c.portee}.${c.variable}`} className={clsx(styles.enteteVariable, c.debutPortee && styles.debutPortee)}>
                  {c.variable}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, r) => (
              <tr key={r}>
                <td className={styles.colIndex}>{r + 1}</td>
                <td className={styles.saisieLigne}>{l.ligne}</td>
                <td>{l.contexte}</td>
                {colonnes.map((c, k) => (
                  <td
                    key={`${c.portee}.${c.variable}`}
                    className={clsx(
                      styles.colVariable,
                      c.debutPortee && styles.debutPortee,
                      !l.valeurs[k] && styles.cBarree,
                      l.valeurs[k] && l.valeurs[k] !== lignes[r - 1]?.valeurs[k] && styles.valeurChangee,
                    )}
                  >
                    {l.valeurs[k]}
                  </td>
                ))}
                <td className={styles.saisieAffichage}>{l.affichage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.legende}>
        <span>
          <i className={styles.legendeBarre} /> variable inexistante ou inaccessible
        </span>
        <span>
          <i className={styles.legendeChange} /> valeur différente de la ligne du dessus
        </span>
      </div>
    </div>
  );
}

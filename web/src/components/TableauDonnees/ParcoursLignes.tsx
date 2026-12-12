import React, { JSX, useState } from "react";
import TableauDonnees from "./index";
import styles from "./parcours.module.css";
import { JEUX, Operation, Table, Valeur, appliquerTout } from "./moteur";

type Props = {
  jeu?: keyof typeof JEUX;
  /** Opérations qui produisent le DataFrame parcouru (ex. un filtre). */
  avant?: Operation[];
  /** Nom du DataFrame parcouru. */
  nom: string;
  /** Ligne affichée avant la boucle (ex. « Les éléments gazeux : »). */
  entete?: string;
  /** Gabarit de la ligne affichée à chaque tour : {colonne} est remplacé par row["colonne"]. */
  gabarit: string;
};

/** Valeur telle que Python l'affiche dans une f-string (1538.0, 35.45, Chlore). */
function commePython(table: Table, colonne: string, v: Valeur): string {
  if (v === null) return "nan";
  if (typeof v === "number" && table.decimales?.includes(colonne) && Number.isInteger(v)) return v.toFixed(1);
  return String(v);
}

/** Valeur telle que l'afficherait le débogueur (texte entre apostrophes). */
function commeRepr(table: Table, colonne: string, v: Valeur): string {
  return typeof v === "string" ? `'${v}'` : commePython(table, colonne, v);
}

/**
 * Parcours d'un DataFrame avec iterrows(), tour par tour : la ligne courante est surlignée dans le tableau,
 * les variables index et row[...] sont affichées, et la console se remplit au fil des tours.
 */
export default function ParcoursLignes({ jeu = "elements", avant = [], nom, entete, gabarit }: Props): JSX.Element {
  const table = appliquerTout(JEUX[jeu], avant);
  const n = table.lignes.length;
  // tour 0 : avant la boucle; tour k (1..n) : la k-ième ligne vient d'être traitée.
  const [tour, setTour] = useState(0);

  const colonnesLues = [...gabarit.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  const afficher = (pos: number) =>
    gabarit.replace(/\{(\w+)\}/g, (_, c) => commePython(table, c, table.lignes[pos].valeurs[c]));

  const sorties = [...(entete ? [entete] : []), ...Array.from({ length: tour }, (_, i) => afficher(i))];
  const pos = tour - 1;
  const ligne = pos >= 0 ? table.lignes[pos] : null;

  return (
    <div className={styles.parcours}>
      <div className={styles.commandes}>
        <button type="button" onClick={() => setTour(0)} disabled={tour === 0}>
          ⏮ Recommencer
        </button>
        <button type="button" onClick={() => setTour(tour - 1)} disabled={tour === 0}>
          ◀ Tour précédent
        </button>
        <button type="button" className={styles.principal} onClick={() => setTour(tour + 1)} disabled={tour === n}>
          Tour suivant ▶
        </button>
        <span className={styles.etat}>
          {tour === 0 ? "Avant la boucle" : `Tour ${tour} sur ${n}`}
          {tour === n && " · la boucle est terminée"}
        </span>
      </div>

      <TableauDonnees
        jeu={jeu}
        avant={avant}
        nom={nom}
        ligneActive={ligne ? pos : undefined}
        colonnesLues={colonnesLues}
      />

      <div className={styles.bas}>
        <div className={styles.variables}>
          <div className={styles.titre}>Variables à ce tour</div>
          {ligne ? (
            <table>
              <tbody>
                <tr>
                  <th>
                    <code>index</code>
                  </th>
                  <td>
                    <code>{ligne.index}</code>
                  </td>
                </tr>
                {colonnesLues.map((c) => (
                  <tr key={c}>
                    <th>
                      <code>row["{c}"]</code>
                    </th>
                    <td>
                      <code>{commeRepr(table, c, ligne.valeurs[c])}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className={styles.vide}>Cliquez sur « Tour suivant » pour entrer dans la boucle.</p>
          )}
        </div>
        <div className={styles.console}>
          <div className={styles.titre}>Console</div>
          <pre>{sorties.join("\n") || " "}</pre>
        </div>
      </div>
    </div>
  );
}

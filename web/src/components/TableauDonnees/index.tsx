import React, { JSX } from "react";
import clsx from "clsx";
import styles from "./styles.module.css";
import {
  JEUX,
  Operation,
  Table,
  appliquer,
  appliquerTout,
  codeMasque,
  formater,
  masque,
} from "./moteur";

export type PropsTableau = {
  /** Jeu de données (défaut : « elements », soit elements_extrait.csv). */
  jeu?: keyof typeof JEUX;
  /** Opérations appliquées avant l'affichage. */
  avant?: Operation[];
  /** Opération à illustrer sur le tableau obtenu après « avant ». */
  operation?: Operation;
  /**
   * « effet » : le tableau de départ, avec l'effet de l'opération marqué (lignes ou colonnes retirées estompées,
   * colonne du masque True/False pour un filtre).
   * « resultat » : le tableau obtenu après l'opération.
   */
  montrer?: "effet" | "resultat";
  /** « data » : mode Data de PyCharm (fichier CSV ouvert). « pandas » : ce qu'affiche print(df). */
  vue?: "data" | "pandas";
  /** Nom affiché dans l'onglet (fichier ou variable). */
  nom?: string;
  /** Légende sous le tableau. */
  legende?: React.ReactNode;
  /** Position de la ligne en cours de parcours (surlignée). */
  ligneActive?: number;
  /** Colonnes lues par la boucle (surlignées dans la ligne active). */
  colonnesLues?: string[];
};

/**
 * Petit tableau de données qui montre l'effet d'une opération (filtrer, trier, sélectionner, head),
 * soit dans le style du mode Data de PyCharm, soit dans le style de print(df).
 */
export default function TableauDonnees({
  jeu = "elements",
  avant = [],
  operation,
  montrer = "resultat",
  vue = "pandas",
  nom,
  legende,
  ligneActive,
  colonnesLues = [],
}: PropsTableau): JSX.Element {
  const depart = appliquerTout(JEUX[jeu], avant);
  const effet = montrer === "effet" && operation;
  const table: Table = operation && !effet ? appliquer(depart, operation) : depart;

  const m = effet && operation.type === "filtre" ? masque(depart, operation) : null;
  const gardees = effet && operation.type === "colonnes" ? operation.colonnes : null;
  const nbGardees = effet && operation.type === "head" ? operation.n : null;
  const tri = operation?.type === "tri" ? operation : null;
  const colonnesFiltre = operation?.type === "filtre" ? operation.conditions.map((c) => c.colonne) : [];
  const csv = vue === "data";
  const nomAffiche = nom ?? (csv ? "elements_extrait.csv" : "df");
  // Colonnes de nombres : en-tête aligné à droite, comme print(df).
  const numeriques = new Set(
    table.colonnes.filter((c) => table.lignes.some((l) => typeof l.valeurs[c] === "number")),
  );

  return (
    <figure className={styles.figure}>
      <div className={clsx(styles.cadre, csv ? styles.cadreData : styles.cadrePandas)}>
        <div className={styles.barre}>
          <span className={styles.onglet}>{csv ? "📄" : "🐼"} {nomAffiche}</span>
          {!csv && (
            <span className={styles.dimensions}>
              {table.lignes.length} ligne{table.lignes.length > 1 ? "s" : ""} × {table.colonnes.length} colonne
              {table.colonnes.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className={styles.defilement}>
          <table className={styles.tableau}>
            <thead>
              <tr>
                <th className={styles.gouttiere}>{csv ? "" : "index"}</th>
                {m && operation?.type === "filtre" && (
                  <th className={styles.colMasque}>
                    <code>{csv ? "garder?" : codeMasque(operation, "df")}</code>
                  </th>
                )}
                {table.colonnes.map((c) => {
                  const triee = tri && tri.colonne === c && montrer === "resultat";
                  const filtree = colonnesFiltre.includes(c);
                  return (
                    <th
                      key={c}
                      className={clsx(
                        gardees && !gardees.includes(c) && styles.estompee,
                        gardees?.includes(c) && styles.gardee,
                        (filtree || triee) && styles.active,
                        numeriques.has(c) && styles.enteteNombre,
                      )}
                    >
                      {c}
                      {csv && (
                        <span className={styles.icones} aria-hidden>
                          <span className={clsx(filtree && styles.iconeActive)} title="Filtre">⛛</span>
                          <span className={clsx(triee && styles.iconeActive)} title="Tri">
                            {triee ? (tri.decroissant ? "▼" : "▲") : "⇅"}
                          </span>
                        </span>
                      )}
                      {!csv && triee && <span className={styles.iconeActive}> {tri.decroissant ? "▼" : "▲"}</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {table.lignes.map((l, pos) => {
                const retiree = (m && !m[pos]) || (nbGardees !== null && pos >= nbGardees);
                return (
                  <tr
                    key={l.index}
                    className={clsx(
                      retiree && styles.retiree,
                      ligneActive === pos && styles.ligneActive,
                      ligneActive !== undefined && pos < ligneActive && styles.ligneFaite,
                    )}
                  >
                    <th className={styles.gouttiere}>{csv ? pos + 1 : l.index}</th>
                    {m && (
                      <td className={clsx(styles.colMasque, m[pos] ? styles.vrai : styles.faux)}>
                        {csv ? (m[pos] ? "✔ oui" : "✘ non") : m[pos] ? "True" : "False"}
                      </td>
                    )}
                    {table.colonnes.map((c) => {
                      const v = l.valeurs[c];
                      return (
                        <td
                          key={c}
                          className={clsx(
                            typeof v === "number" || v === null ? styles.nombre : styles.texte,
                            gardees && !gardees.includes(c) && styles.estompee,
                            gardees?.includes(c) && styles.gardee,
                            (colonnesFiltre.includes(c) || (tri?.colonne === c && montrer === "resultat")) &&
                              styles.celluleActive,
                            ligneActive === pos && colonnesLues.includes(c) && styles.celluleLue,
                          )}
                        >
                          {formater(table, c, v, csv ? "csv" : "pandas")}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              {table.lignes.length === 0 && (
                <tr>
                  <td colSpan={table.colonnes.length + 1} className={styles.vide}>
                    (aucune ligne : le DataFrame est vide)
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {csv && (
          <div className={styles.pied}>
            <span className={styles.piedActif}>Data</span>
            <span>Text</span>
          </div>
        )}
      </div>
      {legende && <figcaption className={styles.legende}>{legende}</figcaption>}
    </figure>
  );
}

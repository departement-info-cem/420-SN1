import React, { type JSX } from "react";
import styles from "./Notions.module.css";
import { LIBELLES_CARTE, type EtatCarte } from "./carte";
import IconeCarte from "./IconeCarte";

const STATUTS: [EtatCarte, string, string][] = [
  ["maitrisee", "Au moins un résultat réussi et aucun à revoir.", "1 exercice acquis, bonne réponse au questionnaire"],
  ["fragile", "Au moins un résultat à revoir, dans tous les autres cas.", "1 exercice à revoir, 1 exercice acquis"],
  ["a-retravailler", "Au moins deux résultats à revoir et aucun réussi.", "1 exercice à revoir, mauvaise réponse au questionnaire"],
  ["pas-vue", "Aucun résultat réussi ou à revoir.", "Exercices pas encore remis"],
];

/** Règles de la carte, pour l'enseignant·e (garder synchronisé avec carte.ts). */
export default function CommentCalcule(): JSX.Element {
  return (
    <details className={styles.calcul}>
      <summary>Comment c'est calculé</summary>
      <p>La carte sert à repérer qui accompagner, pas à évaluer. Seul·es les enseignant·es du groupe la voient.</p>
      <h3>Les statuts possibles</h3>
      <div className={styles.defile}>
        <table>
          <thead>
            <tr>
              <th scope="col">Statut</th>
              <th scope="col">Comment il est calculé</th>
              <th scope="col">Exemple</th>
            </tr>
          </thead>
          <tbody>
            {STATUTS.map(([etat, regle, exemple]) => (
              <tr key={etat}>
                <th scope="row">
                  <span className={styles.verdict}>
                    <IconeCarte etat={etat} taille={16} />
                    {LIBELLES_CARTE[etat]}
                  </span>
                </th>
                <td>{regle}</td>
                <td>{exemple}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>D'où vient l'information</h3>
      <div className={styles.defile}>
        <table>
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Compte dans le statut?</th>
              <th scope="col">Ce qui est enregistré</th>
              <th scope="col">Ce que tu peux savoir de la cause</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Exercices</th>
              <td>Oui</td>
              <td>Un verdict par notion, pour chaque exercice. Le tien remplace celui de l'IA.</td>
              <td>Cause précise : l'exercice, le code et l'explication de l'IA.</td>
            </tr>
            <tr>
              <th scope="row">Questionnaires</th>
              <td>Oui</td>
              <td>Pour chaque question, si la dernière réponse était bonne.</td>
              <td>Cause partielle : la question ratée, pas la réponse donnée.</td>
            </tr>
            <tr>
              <th scope="row">Traces</th>
              <td>Non</td>
              <td>Un seul résultat pour toute la trace.</td>
              <td>Indice seulement : la trace travaille plusieurs notions à la fois.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul>
        <li>Un exercice compte pour un seul résultat par notion : à revoir si au moins une de ses notions précises regroupées ici est à revoir.</li>
        <li>Une notion « Non démontrée » ne compte ni comme réussie ni comme à revoir.</li>
        <li>Sans consentement à la rétroaction par IA, seuls les questionnaires comptent.</li>
        <li>« Notions à revoir », sous un nom : le nombre de notions fragiles ou à retravailler, parmi toutes celles de la période choisie.</li>
        <li>Dernière ligne : le pourcentage est calculé parmi les étudiant·es qui ont au moins un résultat pour la notion.</li>
      </ul>
    </details>
  );
}

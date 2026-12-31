import React, { useMemo, useState, type CSSProperties, type JSX } from "react";
import Link from "@docusaurus/Link";
import { titreRencontre } from "../EspaceEtudiant/accueil";
import ex from "../Exercices/Exercices.module.css";
import { libelleSuivi, type EtudiantSuivi } from "../Exercices/groupe";
import type { ExerciceCatalogue } from "../Exercices/types";
import { calculerCarte, colonnesDe } from "../Notions/carte";
import { useNotions } from "../Notions/useNotions";
import { useQuestionnaires } from "../Notions/useQuestionnaires";
import { comparer } from "./apercu";
import { SOURCES } from "./PreparerCours";
import styles from "./Apercu.module.css";

const NOTIONS_MONTREES = 6;

/**
 * « Mes groupes côte à côte », à la dernière rencontre vue par tous. Les questionnaires de tous les groupes ne sont lus
 * qu'au clic : un document par étudiant·e.
 */
export default function ComparerGroupes({ rencontre, groupes, etudiants, pret, catalogue }: {
  rencontre: number;
  groupes: readonly string[];
  /** Même ordre que les groupes. */
  etudiants: readonly (readonly EtudiantSuivi[])[];
  pret: boolean;
  catalogue: readonly ExerciceCatalogue[];
}): JSX.Element {
  const [demande, setDemande] = useState(false);
  const tous = useMemo(() => etudiants.flat(), [etudiants]);
  const rencontres = useMemo(() => [rencontre], [rencontre]);
  const { maitrises, chargement: resultatsEnLecture, echecs: resultatsRates, reessayer: relireResultats } = useQuestionnaires(tous, rencontres, demande && pret);
  const correspondance = useNotions(rencontres, demande);
  const { notions } = correspondance;
  const chargement = resultatsEnLecture || correspondance.chargement;
  const echecs = resultatsRates + correspondance.echecs;
  const reessayer = () => {
    if (correspondance.echecs) correspondance.reessayer();
    if (resultatsRates) relireResultats();
  };
  const lignes = useMemo(() => {
    if (!demande) return [];
    const colonnes = colonnesDe(notions, rencontres, catalogue, SOURCES);
    return comparer(etudiants.map((e) => calculerCarte(e, colonnes, maitrises, SOURCES, "nom", libelleSuivi).colonnes), NOTIONS_MONTREES);
  }, [demande, etudiants, notions, rencontres, catalogue, maitrises]);
  const attente = demande && (!pret || chargement);
  const lien = (g: string) => `/mon-espace/carte-notions?groupe=${encodeURIComponent(g)}&rencontre=${rencontre}`;

  return (
    <section className={styles.bloc} aria-labelledby="h-comparer">
      <div>
        <h2 id="h-comparer">Mes groupes côte à côte</h2>
        <p className={styles.discret}>
          Rencontre {rencontre} ({titreRencontre(rencontre)}), la dernière vue par tous. Part des étudiant·es pour qui la notion est fragile ou à retravailler.
        </p>
      </div>
      {!demande ? (
        <button type="button" className="button button--secondary" onClick={() => setDemande(true)}>
          Comparer mes groupes
        </button>
      ) : attente ? (
        <p className={styles.discret} role="status">
          Lecture des résultats de tes groupes…
        </p>
      ) : (
        <>
          {echecs > 0 && (
            <p role="alert">
              Des questionnaires n'ont pas pu être lus : les chiffres peuvent être incomplets.{" "}
              <button type="button" className={ex.lien} onClick={reessayer}>
                Réessayer
              </button>
            </p>
          )}
          {lignes.length === 0 ? (
            <p>Aucun résultat pour cette rencontre.</p>
          ) : (
            <div className={styles.defilant}>
              <table className={styles.comparaison}>
                <thead>
                  <tr>
                    <th scope="col">Notion</th>
                    {groupes.map((g) => (
                      <th key={g} scope="col">
                        <Link to={lien(g)} aria-label={`Carte des notions du groupe ${g}`}>
                          {g}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l) => (
                    <tr key={l.id}>
                      <th scope="row">{l.nom}</th>
                      {l.pourcents.map((p, i) => (
                        <td key={groupes[i]} style={{ "--part": `${Math.round((p ?? 0) * 0.45)}%` } as CSSProperties}>
                          {p === null ? <span aria-label="Aucun résultat">—</span> : `${p} %`}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

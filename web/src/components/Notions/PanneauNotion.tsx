import React, { useMemo, type JSX } from "react";
import clsx from "clsx";
import { comparerNom, iagEtudiant } from "../Exercices/groupe";
import { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import { usePanneau } from "../Exercices/usePanneau";
import ex from "../Exercices/Exercices.module.css";
import styles from "./Notions.module.css";
import { difficultesDe, LIBELLES_CARTE, type Cellule, type ColonneCalculee } from "./carte";
import type { EtudiantSuivi } from "../Exercices/groupe";
import IconeCarte from "./IconeCarte";
import { useNomsQuestions } from "./useNomsQuestions";

const s = (n: number) => (n > 1 ? "s" : "");

/** Panneau 23b : ce qui pose problème dans une notion, et qui accompagner. */
export default function PanneauNotion({
  calculee,
  lignes,
  periode,
  avecExercices,
  fermer,
  ouvrirCase,
}: {
  calculee: ColonneCalculee;
  /** Étudiant·es inclus dans les pourcentages. */
  lignes: { etudiant: EtudiantSuivi; cellule: Cellule }[];
  periode: string;
  /** La source « Exercices » est choisie. */
  avecExercices: boolean;
  fermer: () => void;
  ouvrirCase: (identifiant: string) => void;
}): JSX.Element {
  const { panneau, titre } = usePanneau(fermer);
  const { colonne, avecResultat, enDifficulte, pourcent } = calculee;
  const noms = useNomsQuestions(useMemo(() => colonne.parties.map((p) => p.rencontre), [colonne]));
  const difficultes = difficultesDe(lignes.map((l) => l.cellule));
  const nomDe = (d: (typeof difficultes)[number]) => d.exo?.titre ?? noms.get(d.cle) ?? d.question?.id ?? d.cle;
  const premiere = difficultes[0];
  // « Surtout » seulement si une source se détache vraiment.
  const surtout = premiere && premiere.aRevoir >= 2 && premiere.aRevoir > (difficultes[1]?.aRevoir ?? 0) ? premiere : null;
  const sansConsentement = lignes.filter((l) => !iagEtudiant(l.etudiant)).length;

  return (
    <div className={clsx(ex.carte, ex.fondPanneau)} onClick={fermer}>
      <div ref={panneau} className={clsx(ex.panneauEvaluation, styles.panneau)} role="dialog" aria-modal="true" aria-labelledby="titre-notion" onClick={(e) => e.stopPropagation()}>
        <div className={ex.dialogueEntete}>
          <div>
            <div className={ex.fenetreCelluleSous}>Notion · {periode}</div>
            <h2 id="titre-notion" ref={titre} tabIndex={-1}>
              {colonne.nom}
            </h2>
          </div>
          <button type="button" className={ex.fermer} onClick={fermer} aria-label="Fermer le panneau">
            ×
          </button>
        </div>

        <p className={styles.resume}>
          {pourcent === null ? (
            "Personne n'a encore de résultat pour cette notion."
          ) : (
            <>
              <strong>
                {enDifficulte} étudiant·e{s(enDifficulte)} sur {avecResultat}
              </strong>{" "}
              avec un résultat {enDifficulte > 1 ? "ont" : "a"} cette notion fragile ou à retravailler ({pourcent} %).
              {surtout && (
                <>
                  {" "}
                  C'est surtout <strong>{nomDe(surtout)}</strong> qui pose problème.
                </>
              )}
            </>
          )}
        </p>

        <section>
          <h3 className={styles.titreSection}>Où sont les difficultés</h3>
          <ul className={styles.liste}>
            {difficultes.map((d) => (
              <li key={d.cle}>
                <div className={styles.ligneTitre}>
                  <span>
                    <strong>{nomDe(d)}</strong>
                    <span className={styles.sousLigne}>{d.exo ? d.exo.id : `Questionnaire de la rencontre ${d.question?.rencontre}`}</span>
                  </span>
                  <span className={styles.verdict}>{d.total ? `${d.aRevoir} à revoir sur ${d.total}` : "Aucun résultat"}</span>
                </div>
                <div className={styles.jauge} aria-hidden="true">
                  <span style={{ width: `${d.total ? (100 * d.aRevoir) / d.total : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className={styles.titreSection}>Qui accompagner</h3>
          {enDifficulte === 0 && <p className={ex.note}>Personne pour l'instant.</p>}
          {(["a-retravailler", "fragile"] as const).map((etat) => {
            const groupe = lignes.filter((l) => l.cellule.etat === etat).sort((a, b) => comparerNom(a.etudiant, b.etudiant));
            return (
              groupe.length > 0 && (
                <div key={etat} className={styles.quiAccompagner}>
                  <div className={styles.verdict}>
                    <IconeCarte etat={etat} taille={16} />
                    {LIBELLES_CARTE[etat]} ({groupe.length})
                  </div>
                  <ul>
                    {groupe.map(({ etudiant }) => (
                      <li key={etudiant.identifiant}>
                        <button type="button" className={ex.lien} onClick={() => ouvrirCase(etudiant.identifiant)}>
                          <NomOuChiffre e={etudiant} bouton={false} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            );
          })}
        </section>

        {avecExercices && sansConsentement > 0 && (
          <p className={ex.note}>
            {sansConsentement} étudiant·e{s(sansConsentement)} sans verdict d'exercice : rétroaction par IA pas acceptée.
          </p>
        )}

        <div className={ex.piedPanneau}>
          <button type="button" className="button button--primary" onClick={fermer}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

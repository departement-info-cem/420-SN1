import React, { useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { chargerServices } from "../Compte/CompteContext";
import { codeDe, signalerErreur } from "../Erreurs/signalerErreur";
import { dateLisible, estRevise } from "../Exercices/calculs";
import { IconeNotion } from "../Exercices/Comparaison";
import { iagEtudiant, peutModifierEvaluation, type EtudiantSuivi } from "../Exercices/groupe";
import { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import type { ExerciceCatalogue, ExerciceDoc } from "../Exercices/types";
import { usePanneau } from "../Exercices/usePanneau";
import ex from "../Exercices/Exercices.module.css";
import styles from "./Notions.module.css";
import { LIBELLES_CARTE, raisonDe, type Cellule, type Colonne, type ResultatExercice } from "./carte";
import IconeCarte from "./IconeCarte";
import { NOTIONS } from "../../data/notions";
import { tracesDe } from "./sources";
import { useNomsQuestions } from "./useNomsQuestions";

interface IndiceTrace {
  id: string;
  titre: string;
  /** Autres notions de la trace : son résultat vaut pour toutes. */
  autres: string[];
  /** Dernière tentative corrigée; null : jamais soumise. */
  pourcent: number | null;
}

const LIBELLES_VERDICT = { acquise: "Acquise", "a-revoir": "À revoir", "non-demontree": "Non démontrée" } as const;

function sansVerdict(r: ResultatExercice, consent: boolean): string {
  if (!r.doc) return "Pas remis";
  if (!consent) return "Remis, sans verdict";
  return r.doc.iagEnAttente ? "En correction" : "Pas de verdict";
}

function lirePourcent(donnees: string | null): number | null {
  try {
    const historique = donnees ? (JSON.parse(donnees) as { historique?: { total?: unknown }[] }).historique : null;
    const total = historique?.[historique.length - 1]?.total;
    return typeof total === "number" ? Math.round(total) : null;
  } catch {
    return null;
  }
}

function useTraces(uid: string | undefined, colonne: Colonne): { traces: IndiceTrace[]; erreur: boolean } {
  const [etat, setEtat] = useState<{ traces: IndiceTrace[]; erreur: boolean }>({ traces: [], erreur: false });
  useEffect(() => {
    let annule = false;
    void (async () => {
      const visees = (
        await Promise.all(
          colonne.parties
            .map(async (p) =>
              (await tracesDe(p.rencontre))
                .filter((t) => t.notionsCarte?.includes(p.notion.id))
                .map((t) => ({ t, autres: NOTIONS[p.rencontre].filter((n) => n.id !== p.notion.id && t.notionsCarte!.includes(n.id)).map((n) => n.nom) })),
            ),
        )
      ).flat();
      if (visees.length === 0) return;
      const s = await chargerServices();
      const traces = await Promise.all(
        visees.map(async ({ t, autres }) => {
          let donnees: string | null = null;
          try {
            donnees = uid ? await s.lireProgression(uid, "traces", t.id) : null;
          } catch (e) {
            // Attendu : rien enregistré par cet·te étudiant·e (pas de fiche de progression).
            if (codeDe(e) !== "permission-denied") throw e;
          }
          return { id: t.id, titre: t.titre, autres, pourcent: lirePourcent(donnees) };
        }),
      );
      if (!annule) setEtat({ traces, erreur: false });
    })().catch((e) => {
      signalerErreur("notions.traces", e, { annonce: false });
      if (!annule) setEtat({ traces: [], erreur: true });
    });
    return () => {
      annule = true;
    };
  }, [uid, colonne]);
  return etat;
}

/** Justifications de l'IAG par exercice et par notion : dans le document, sinon dans le brouillon en attente de validation. */
function useJustifications(uid: string | undefined, exercices: ResultatExercice[]): Map<string, string> {
  const [lues, setLues] = useState<Map<string, string>>(new Map());
  const aLire = exercices
    .filter((r) => r.verdict && r.doc?.commitSha && r.details.some((n) => !n.justification))
    .map((r) => `${r.exo.id}/${r.doc?.commitSha}`)
    .join(",");
  useEffect(() => {
    if (!uid || !aLire) return undefined;
    let annule = false;
    void chargerServices()
      .then((s) =>
        Promise.all(
          aLire.split(",").map(async (c) => {
            const [exercice, version] = c.split("/");
            return [...(await s.lireJustifications(uid, exercice, version))].map(([n, j]) => [`${exercice}/${n}`, j] as const);
          }),
        ),
      )
      // Sans les justifications, le panneau reste utile (verdicts affichés).
      .then((r) => !annule && setLues(new Map(r.flat())), (e) => signalerErreur("notions.justifications", e, { annonce: false }));
    return () => {
      annule = true;
    };
  }, [uid, aLire]);
  return lues;
}

/** Panneau 23a : pourquoi cette notion a ce statut pour cet·te étudiant·e. */
export default function PanneauCase({
  etudiant,
  colonne,
  cellule,
  periode,
  fermer,
  voirCode,
  modifier,
}: {
  etudiant: EtudiantSuivi;
  colonne: Colonne;
  cellule: Cellule;
  /** « R05 » ou « Toute la session ». */
  periode: string;
  fermer: () => void;
  voirCode: (exo: ExerciceCatalogue, doc: ExerciceDoc) => void;
  modifier: (exo: ExerciceCatalogue) => void;
}): JSX.Element {
  const { panneau, titre } = usePanneau(fermer);
  const consent = iagEtudiant(etudiant);
  const noms = useNomsQuestions(useMemo(() => colonne.parties.map((p) => p.rencontre), [colonne]));
  const { traces, erreur } = useTraces(etudiant.uid, colonne);
  const justifications = useJustifications(etudiant.uid, cellule.exercices);
  const nb = cellule.exercices.length;

  return (
    <div className={clsx(ex.carte, ex.fondPanneau)} onClick={fermer}>
      <div ref={panneau} className={clsx(ex.panneauEvaluation, styles.panneau)} role="dialog" aria-modal="true" aria-labelledby="titre-case" onClick={(e) => e.stopPropagation()}>
        <div className={ex.dialogueEntete}>
          <div>
            <div className={ex.fenetreCelluleSous}>
              <NomOuChiffre e={etudiant} /> · {periode}
            </div>
            <h2 id="titre-case" ref={titre} tabIndex={-1}>
              {colonne.nom}
            </h2>
          </div>
          <button type="button" className={ex.fermer} onClick={fermer} aria-label="Fermer le panneau">
            ×
          </button>
        </div>

        <div className={clsx(styles.statut, styles[`statut-${cellule.etat}`])}>
          <IconeCarte etat={cellule.etat} taille={22} />
          <div>
            <strong>{LIBELLES_CARTE[cellule.etat]}</strong>
            <div>Pourquoi : {raisonDe(cellule)}</div>
          </div>
        </div>

        {nb > 0 && (
          <section>
            <h3 className={styles.titreSection}>
              Exercices <span>{nb > 1 ? `${nb} travaillent cette notion` : "1 travaille cette notion"}</span>
            </h3>
            {!consent && <p className={ex.note}>Sans consentement à la rétroaction par IA : aucun verdict, les exercices ne comptent pas.</p>}
            <ul className={styles.liste}>
              {cellule.exercices.map((r) => {
                const { exo, doc } = r;
                const date = dateLisible(doc?.retroactionLe ?? 0);
                return (
                  <li key={exo.id}>
                    <div className={styles.ligneTitre}>
                      <span>
                        <strong>{exo.titre}</strong>
                        <span className={styles.sousLigne}>
                          {exo.id}
                          {date && ` · corrigé le ${date}`}
                        </span>
                      </span>
                      <span className={styles.verdict}>
                        {r.verdict ? (
                          <>
                            <IconeNotion etat={r.verdict} />
                            {LIBELLES_VERDICT[r.verdict]}
                          </>
                        ) : (
                          sansVerdict(r, consent)
                        )}
                      </span>
                    </div>
                    {r.verdict &&
                      r.details.map((n) => {
                        const justification = n.justification ?? justifications.get(`${exo.id}/${n.id}`);
                        return (
                          <div key={n.id} className={styles.detail}>
                            {/* Le nom précis n'aide que s'il diffère de celui de la carte, ou s'il y en a plusieurs. */}
                            {(r.details.length > 1 || n.label !== colonne.nom) && (
                              <div>
                                {n.label} : {n.etat === "a-venir" ? "à venir" : LIBELLES_VERDICT[n.etat].toLowerCase()}
                                {n.revisee && " (modifié par un·e enseignant·e)"}
                              </div>
                            )}
                            {justification && (
                              <div className={styles.justification}>
                                {n.revisee && "IA : "}
                                {justification}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    {doc && (doc.codeEtudiant || (etudiant.uid && peutModifierEvaluation(etudiant, doc))) && (
                      <div className={styles.liens}>
                        {doc.codeEtudiant && (
                          <button type="button" className={ex.lien} onClick={() => voirCode(exo, doc)} aria-label={`Voir son code : ${exo.titre}`}>
                            Voir son code
                          </button>
                        )}
                        {etudiant.uid && peutModifierEvaluation(etudiant, doc) && (
                          <button type="button" className={ex.lien} onClick={() => modifier(exo)} aria-label={`Modifier le verdict : ${exo.titre}`}>
                            Modifier le verdict
                          </button>
                        )}
                        {estRevise(doc) && consent && <span className={ex.badgeRevise}>Révisé</span>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {cellule.questions.length > 0 && (
          <section>
            <h3 className={styles.titreSection}>
              Questionnaire <span>dernière réponse seulement</span>
            </h3>
            <ul className={styles.liste}>
              {cellule.questions.map((q) => (
                <li key={`${q.rencontre}/${q.id}`} className={styles.ligneTitre}>
                  <span>
                    <strong>{noms.get(`${q.rencontre}/${q.id}`) ?? q.id}</strong>
                    <span className={styles.sousLigne}>Questionnaire de la rencontre {q.rencontre}</span>
                  </span>
                  <span className={styles.verdict}>
                    {q.reussie === undefined ? (
                      "Pas de réponse"
                    ) : (
                      <>
                        <IconeNotion etat={q.reussie ? "acquise" : "a-revoir"} />
                        {q.reussie ? "Bonne réponse" : "Mauvaise réponse"}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(traces.length > 0 || erreur) && (
          <section>
            <h3 className={styles.titreSection}>
              Traces <span>indice, ne compte pas dans le statut</span>
            </h3>
            {erreur && <p className={ex.note}>Les traces n'ont pas pu être lues. Ferme puis rouvre ce panneau pour réessayer.</p>}
            <ul className={clsx(styles.liste, styles.listeTraces)}>
              {traces.map((t) => (
                <li key={t.id}>
                  <div className={styles.ligneTitre}>
                    <strong>{t.titre}</strong>
                    <span className={styles.verdict}>{t.pourcent === null ? "Pas soumise" : `Réussie à ${t.pourcent} %`}</span>
                  </div>
                  {t.pourcent !== null && t.autres.length > 0 && (
                    <div className={styles.sousLigne}>
                      Dernière tentative. Le résultat vaut pour la trace entière, qui travaille aussi : {t.autres.join(", ")}.
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className={ex.piedPanneau}>
          <div className={ex.actionsPanneau}>
            <button type="button" className="button button--primary" onClick={fermer}>
              Fermer
            </button>
            {etudiant.groupe && colonne.parties.length === 1 && (
              <Link className="button button--secondary" to={`/mon-espace/suivi-exercices?groupe=${encodeURIComponent(etudiant.groupe)}&rencontre=${colonne.parties[0].rencontre}`}>
                Ouvrir le suivi de la rencontre {colonne.parties[0].rencontre}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

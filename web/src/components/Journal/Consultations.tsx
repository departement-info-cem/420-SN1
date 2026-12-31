import React, { useEffect, useMemo, useState, type JSX } from "react";
import clsx from "clsx";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { usePluginData } from "@docusaurus/useGlobalData";
import { useCompte } from "../Compte/CompteContext";
import BandeauSynchro from "../Erreurs/BandeauSynchro";
import ex from "../Exercices/Exercices.module.css";
import { comparerNom, correspond, estCompteTest, iagEtudiant, libelleSuivi, type EtudiantSuivi } from "../Exercices/groupe";
import { useExclureTests } from "../Exercices/SuiviGroupe";
import type { ExerciceCatalogue } from "../Exercices/types";
import { usePanneau } from "../Exercices/usePanneau";
import { useSuivi } from "../Exercices/useSuivi";
import { SESSION, TOUS } from "../MesGroupes/choix";
import EntetePage from "../MesGroupes/EntetePage";
import { AucuneLigne, ChoixGroupe, ChoixRencontre, Outils, TitreTableau } from "../MesGroupes/Filtres";
import NomEtudiant, { NomOuChiffre } from "../MesGroupes/NomEtudiant";
import { OptionsTests } from "../MesGroupes/Options";
import { EnTeteTri, useOrdre } from "../MesGroupes/tri";
import { useChoix } from "../MesGroupes/useChoix";
import { useRecherche } from "../MesGroupes/useRecherche";
import notions from "../Notions/Notions.module.css";
import { RENCONTRES } from "../Notions/rencontres";
import { solutionsGuidees } from "../SolutionsGuidees/donnees";
import Chronologie from "./Chronologie";
import { chronologie, contenus, filtrer, ligneJournal, nomPrediction, SEUIL_A_VOIR, solutionsParId, type InfoSolution, type Journal, type LigneJournal } from "./journal";
import styles from "./Journal.module.css";
import { useJournaux } from "./useJournaux";

type Tri = "nom" | "avant" | "apres" | "lues" | "predictions";
const AUCUN: Journal = [];
/** Lignes montrées dans chaque liste de contenus. */
const NB_CONTENUS = 5;

const part = (n: number, total: number): number => (total ? n / total : -1);
const COMPARER: Record<Tri, (a: LigneJournal, b: LigneJournal) => number> = {
  nom: (a, b) => comparerNom(a.etudiant, b.etudiant),
  avant: (a, b) => b.avant - a.avant,
  apres: (a, b) => b.apres - a.apres,
  lues: (a, b) => part(b.lues, b.retroactions) - part(a.lues, a.retroactions),
  predictions: (a, b) => b.predictions - a.predictions,
};

function PanneauPersonne({
  etudiant,
  journal,
  solutions,
  catalogue,
  rencontre,
  periode,
  fermer,
}: {
  etudiant: EtudiantSuivi;
  journal: Journal;
  solutions: ReadonlyMap<string, InfoSolution>;
  catalogue: readonly ExerciceCatalogue[];
  rencontre?: number;
  periode: string;
  fermer: () => void;
}): JSX.Element {
  const { panneau, titre } = usePanneau(fermer);
  const etapes = chronologie(journal, etudiant.exercices, solutions, catalogue, rencontre);
  return (
    <div className={clsx(ex.carte, ex.fondPanneau)} onClick={fermer}>
      <div ref={panneau} className={clsx(ex.panneauEvaluation, notions.panneau)} role="dialog" aria-modal="true" aria-labelledby="titre-journal" onClick={(e) => e.stopPropagation()}>
        <div className={ex.dialogueEntete}>
          <div>
            <div className={ex.fenetreCelluleSous}>
              <NomOuChiffre e={etudiant} /> · {periode}
            </div>
            <h2 id="titre-journal" ref={titre} tabIndex={-1}>
              Chronologie
            </h2>
          </div>
          <button type="button" className={ex.fermer} onClick={fermer} aria-label="Fermer le panneau">
            ×
          </button>
        </div>
        {etapes.length ? <Chronologie etapes={etapes} /> : <p className={ex.note}>Rien n'est noté pour cette période.</p>}
        <div className={ex.piedPanneau}>
          <div className={ex.actionsPanneau}>
            <button type="button" className="button button--primary" onClick={fermer}>
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Consultations : /mon-espace/consultations?groupe=…&rencontre=N (ou « session »). Ce que les étudiant·es ouvrent (solutions
 * guidées, rétroactions, réponses), comparé à leurs premières remises. Réservée aux enseignant·es, limitée à leurs groupes.
 */
export default function Consultations(): JSX.Element {
  const { statut, role, groupes, uid, horsLigne, demarrer, rafraichirAutorisation } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);
  useEffect(() => {
    if (statut === "connecte") rafraichirAutorisation();
  }, [statut, rafraichirAutorisation]);

  if (horsLigne) return <p className={ex.note}>Cette page n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid) return <p className={clsx(ex.note, ex.pageSuivi)}>Chargement…</p>;
  if (role !== "enseignant") return <p className={clsx(ex.note, ex.pageSuivi)}>Cette page est réservée aux enseignant·es.</p>;
  if (!groupes?.length) {
    return (
      <div className={clsx(ex.carte, ex.pageSuivi)}>
        <h1>Consultations</h1>
        <p className={ex.note}>Aucun groupe n'est associé à ton autorisation.</p>
      </div>
    );
  }
  return <Page prof={uid} groupes={groupes} />;
}

function Page({ prof, groupes }: { prof: string; groupes: string[] }): JSX.Element {
  const donnees = (usePluginData("docusaurus-plugin-exercices") ?? {}) as { exercices?: ExerciceCatalogue[] };
  const catalogue = useMemo(() => donnees.exercices ?? [], [donnees.exercices]);
  const solutions = useMemo(() => solutionsParId(solutionsGuidees, catalogue), [catalogue]);
  const { etats, toutRecharger, reessayer } = useSuivi(prof, groupes);
  const [exclureTests, setExclureTests] = useExclureTests();
  const [recherche, setRecherche] = useRecherche();
  const ordre = useOrdre<Tri>("nom");
  const [ouvert, setOuvert] = useState<string | null>(null);

  const { groupe: choix, rencontre: choisie, rencontreChoisie, choisirGroupe, choisirRencontre } = useChoix("consultations", groupes, RENCONTRES);
  const cleGroupes = (choix === TOUS ? groupes : [choix]).join(",");
  const groupesChoisis = useMemo(() => cleGroupes.split(","), [cleGroupes]);
  const etudiants = useMemo(() => groupesChoisis.flatMap((g) => etats[g]?.etudiants ?? []), [etats, groupesChoisis]);
  const pret = groupesChoisis.every((g) => etats[g]?.pret);
  // Un journal se remplit sur toute la session : c'est la vue de départ.
  const choixRencontre = rencontreChoisie ? choisie : SESSION;
  const rencontre = choixRencontre === SESSION ? undefined : (choixRencontre as number);
  const periode = rencontre === undefined ? "Toute la session" : `R${rencontre}`;

  const { journaux, chargement, echecs, reessayer: relire } = useJournaux(useMemo(() => (pret ? etudiants.map((e) => e.identifiant) : []), [pret, etudiants]));

  const comptes = useMemo(() => etudiants.filter((e) => !exclureTests || !estCompteTest(e)), [etudiants, exclureTests]);
  const lignes = useMemo(() => {
    const l = etudiants
      .filter((e) => correspond(e, recherche))
      .map((e) => ligneJournal(e, filtrer(journaux.get(e.identifiant) ?? AUCUN, rencontre), solutions, rencontre))
      .sort((a, b) => COMPARER[ordre.tri](a, b) || comparerNom(a.etudiant, b.etudiant));
    return ordre.inverse ? l.reverse() : l;
  }, [etudiants, recherche, journaux, rencontre, solutions, ordre.tri, ordre.inverse]);
  const vus = useMemo(
    () => contenus(comptes.map((etudiant) => ({ etudiant, journal: filtrer(journaux.get(etudiant.identifiant) ?? AUCUN, rencontre) })), solutions),
    [comptes, journaux, rencontre, solutions],
  );
  const personne = ouvert ? etudiants.find((e) => e.identifiant === ouvert) : undefined;

  return (
    <div className={clsx(ex.carte, ex.pageSuivi)}>
      <EntetePage titre="Consultations" nb={etudiants.length} etats={etats} groupes={groupesChoisis} toutRecharger={toutRecharger} />
      <ChoixGroupe groupes={groupes} valeur={choix} choisir={choisirGroupe} />
      <ChoixRencontre rencontres={RENCONTRES} valeur={choixRencontre} choisir={choisirRencontre} />
      <Outils recherche={recherche} chercher={setRecherche}>
        <OptionsTests nb={etudiants.filter(estCompteTest).length} exclure={exclureTests} changer={setExclureTests} />
      </Outils>
      <BandeauSynchro etats={etats} groupes={groupesChoisis} reessayer={reessayer} />
      {echecs > 0 && (
        <p className={clsx(ex.alerteEvaluation, styles.alerte)} role="alert">
          {echecs > 1 ? `${echecs} journaux n'ont pas pu être lus` : "Un journal n'a pas pu être lu"} : des nombres peuvent être incomplets.{" "}
          <button type="button" className={ex.lien} onClick={relire}>
            Réessayer
          </button>
        </p>
      )}
      {!pret || chargement ? (
        <p className={ex.note} aria-live="polite">
          {pret ? "Lecture des journaux…" : "Chargement du groupe…"}
        </p>
      ) : (
        <>
          <TitreTableau titre="Par étudiant·e" detail={periode} />
          {lignes.length === 0 ? (
            <AucuneLigne recherche={recherche} />
          ) : (
            <div className={clsx(ex.tableauSuivi, styles.tableau)} tabIndex={0} role="region" aria-label="Consultations par étudiant·e">
              <table>
                <caption className="sr-only">Solutions, rétroactions et prédictions par étudiant·e, {periode}</caption>
                <thead>
                  <tr>
                    <EnTeteTri ordre={ordre} par="nom">Étudiant·e</EnTeteTri>
                    <EnTeteTri ordre={ordre} par="avant">Solutions avant la remise</EnTeteTri>
                    <EnTeteTri ordre={ordre} par="apres">Solutions après la remise</EnTeteTri>
                    <EnTeteTri ordre={ordre} par="lues">Rétroactions ouvertes</EnTeteTri>
                    <EnTeteTri ordre={ordre} par="predictions">Prédictions réussies</EnTeteTri>
                    <th scope="col">Détails</th>
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l) => (
                    <tr key={l.etudiant.identifiant}>
                      <th scope="row">
                        <NomEtudiant e={l.etudiant} details={l.inconnu ? [`${l.inconnu} solution${l.inconnu > 1 ? "s" : ""} non située${l.inconnu > 1 ? "s" : ""}`] : []} />
                      </th>
                      <td>
                        {l.avant}
                        {l.aVoir && <span className={clsx(styles.moment, styles.avant)}>à en parler</span>}
                      </td>
                      <td>{l.apres}</td>
                      <td>{!iagEtudiant(l.etudiant) ? <span title="Sans consentement à la rétroaction par IA">sans IA</span> : l.retroactions ? `${l.lues} sur ${l.retroactions}` : "—"}</td>
                      <td>{l.predictions ? `${l.reussies} sur ${l.predictions}` : "—"}</td>
                      <td>
                        <button type="button" className={ex.lien} aria-haspopup="dialog" aria-label={`Chronologie de ${libelleSuivi(l.etudiant)}`} onClick={() => setOuvert(l.etudiant.identifiant)}>
                          Chronologie
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className={styles.listes}>
            <section>
              <h2 className={ex.titreTableau}>Solutions les plus ouvertes</h2>
              {vus.solutions.length === 0 ? (
                <p className={ex.note}>Aucune solution ouverte.</p>
              ) : (
                <ul className={styles.contenus}>
                  {vus.solutions.slice(0, NB_CONTENUS).map((s) => (
                    <li key={s.id}>
                      <strong>{s.titre}</strong>
                      <span className={styles.date}>
                        {s.personnes} sur {comptes.length} étudiant·es{s.avant > 0 && `, dont ${s.avant} avant la remise`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h2 className={ex.titreTableau}>Prédictions les plus difficiles</h2>
              {vus.predictions.length === 0 ? (
                <p className={ex.note}>Aucune prédiction ratée signalée.</p>
              ) : (
                <ul className={styles.contenus}>
                  {vus.predictions.slice(0, NB_CONTENUS).map((p) => (
                    <li key={p.id}>
                      <strong>{nomPrediction(p)}</strong>
                      <span className={styles.date}>
                        {p.ratees} sur {p.avis} disent s'être trompé·es ({p.personnes} ont ouvert la réponse)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <details className={notions.calcul}>
            <summary>Comment lire cette page</summary>
            <p>Elle sert à repérer qui accompagner et quoi réexpliquer, jamais à évaluer ni à prouver une faute. Chaque étudiant·e voit son propre journal.</p>
            <ul>
              <li>« Avant la remise » : première ouverture de la solution avant la première remise de l'exercice, ou exercice jamais remis.</li>
              <li>« Non située » : la solution n'est liée à aucun exercice, ou la date de la première remise n'a pas été notée.</li>
              <li>« À en parler » : au moins {SEUIL_A_VOIR} solutions ouvertes avant la remise, et plus souvent avant qu'après. L'étudiant·e a peut-être bloqué, ou travaillé en équipe.</li>
              <li>« Rétroactions ouvertes » : exercices dont la fenêtre de comparaison ou « Voir mes erreurs » a été ouverte depuis la dernière correction.</li>
              <li>« Prédictions réussies » : ce que l'étudiant·e a répondu, sans obligation, à « Avais-tu bien prédit? ».</li>
              <li>Le site ne note ni les pages visitées, ni le temps passé, ni les heures de connexion.</li>
            </ul>
          </details>
        </>
      )}
      {personne && (
        <PanneauPersonne
          etudiant={personne}
          journal={journaux.get(personne.identifiant) ?? AUCUN}
          solutions={solutions}
          catalogue={catalogue}
          rencontre={rencontre}
          periode={periode}
          fermer={() => setOuvert(null)}
        />
      )}
    </div>
  );
}

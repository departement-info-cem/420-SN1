import React, { useEffect, useMemo, type JSX } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { Redirect } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import EnteteEtudiant from "../EspaceEtudiant/EnteteEtudiant";
import { CONFIDENTIALITE } from "../EspaceEtudiant/liens";
import { useExercices } from "../Exercices/ExercicesContext";
import ex from "../Exercices/Exercices.module.css";
import { solutionsGuidees } from "../SolutionsGuidees/donnees";
import Chronologie from "./Chronologie";
import { chronologie, solutionsParId } from "./journal";
import { useJournaux } from "./useJournaux";

/** « Mon journal » : /mon-espace/journal, ce que le site note sur la personne connectée (loi 25, accès à ses renseignements). */
export default function MonJournal(): JSX.Element {
  const { statut, role, uid, identifiant, horsLigne, demarrer } = useCompte();
  const urlConnexion = useBaseUrl("/connexion");
  useEffect(() => demarrer(), [demarrer]);

  if (horsLigne) return <p className={clsx(ex.note, ex.pageSuivi)}>Cette page n'est pas disponible dans la version hors-ligne du site.</p>;
  if (statut === "anonyme" || statut === "refuse") return <Redirect to={urlConnexion} />;
  if (statut !== "connecte" || !uid || !identifiant) return <p className={clsx(ex.note, ex.pageSuivi)}>Chargement…</p>;
  if (role !== "etudiant") {
    return (
      <p className={clsx(ex.note, ex.pageSuivi)}>
        Cette page est pour les étudiant·es : rien n'est noté pour les enseignant·es. Pour tes groupes, ouvre les <Link to="/mon-espace/journaux">journaux</Link>.
      </p>
    );
  }
  return <PageEtudiant identifiant={identifiant} />;
}

function PageEtudiant({ identifiant }: { identifiant: string }): JSX.Element {
  const { catalogue, exercices } = useExercices();
  const { journaux, chargement, echecs, reessayer } = useJournaux(useMemo(() => [identifiant], [identifiant]));
  const solutions = useMemo(() => solutionsParId(solutionsGuidees, catalogue), [catalogue]);
  // Sans « avant/après la remise » : c'est son journal, pas un jugement.
  const etapes = useMemo(
    () => chronologie(journaux.get(identifiant) ?? [], exercices, solutions, catalogue).map(({ moment: _moment, ...e }) => e),
    [journaux, identifiant, exercices, solutions, catalogue],
  );

  return (
    <div className={clsx(ex.carte, ex.pageSuivi)}>
      <EnteteEtudiant actif="confidentialite" />
      <p>
        <Link to={CONFIDENTIALITE.vers}>← Confidentialité</Link>
      </p>
      <h1>Mon journal</h1>
      <p>
        Voici ce que le site note quand tu ouvres une solution, une rétroaction ou une réponse. Tes enseignant·es le voient aussi, avec l'ordre entre tes ouvertures et tes remises, pour mieux t'aider.
        Le journal ne compte pas dans ta note.
      </p>
      <p className={ex.note}>
        Le site ne note pas les pages que tu visites, le temps que tu y passes ni tes heures de connexion. Le journal est supprimé un mois après la session (
        <Link to="/confidentialite">politique de confidentialité</Link>).
      </p>
      {echecs > 0 ? (
        <p className={ex.alerteEvaluation} role="alert">
          Ton journal n'a pas pu être lu.{" "}
          <button type="button" className={ex.lien} onClick={reessayer}>
            Réessayer
          </button>
        </p>
      ) : chargement ? (
        <p className={ex.note} aria-live="polite">
          Lecture de ton journal…
        </p>
      ) : etapes.length ? (
        <Chronologie etapes={etapes} />
      ) : (
        <p className={ex.note}>Ton journal est vide.</p>
      )}
    </div>
  );
}

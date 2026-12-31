/**
 * Espace enseignant · Auto-évaluations (/mon-espace/auto-evaluations) : questionnaires que les étudiant·es font à la
 * maison (R02 à R11). Sans paramètre : la liste; ?rencontre=4 (&question=…&variante=2) : l'éditeur.
 */
import React, { type JSX } from "react";
import { useLocation } from "@docusaurus/router";
import Entete from "../Evaluations/Entete";
import styles from "../Evaluations/Evaluations.module.css";
import { aUnQuestionnaire } from "../Notions/sources";
import { ReserveEnseignants } from "./commun";
import Editeur from "./Editeur";
import Liste from "./Liste";

export default function Page(): JSX.Element {
  const parametres = new URLSearchParams(useLocation().search);
  const rencontre = Number(parametres.get("rencontre"));
  return (
    <ReserveEnseignants nom="L'éditeur des auto-évaluations">
      {(identifiant) =>
        aUnQuestionnaire(rencontre) ? (
          <div className={styles.page}>
            <Entete surtitre="Auto-évaluations" titre="Éditeur" />
            <Editeur key={rencontre} rencontre={rencontre} identifiant={identifiant} questionDemandee={parametres.get("question")} varianteDemandee={Number(parametres.get("variante") ?? 1) - 1} />
          </div>
        ) : (
          <div className={styles.page}>
            <Entete
              surtitre="Contenu du cours"
              titre="Auto-évaluations"
              sousTitre="Les questionnaires que les étudiant·es font à la maison. Une modification enregistrée est en ligne tout de suite, pour tous les groupes."
            />
            <Liste />
          </div>
        )
      }
    </ReserveEnseignants>
  );
}

/**
 * Espace enseignant · Traces (/mon-espace/traces) : traces d'exécution que les étudiant·es font à la maison (R01 à R05).
 * Sans paramètre : la liste; ?rencontre=4 (&trace=…&etape=2) : l'éditeur.
 */
import React, { type JSX } from "react";
import { useLocation } from "@docusaurus/router";
import { ReserveEnseignants } from "../AutoEvaluations/commun";
import Entete from "../Evaluations/Entete";
import styles from "../Evaluations/Evaluations.module.css";
import { aDesTraces } from "../Notions/sources";
import Editeur from "./Editeur";
import Liste from "./Liste";

export default function Page(): JSX.Element {
  const parametres = new URLSearchParams(useLocation().search);
  const rencontre = Number(parametres.get("rencontre"));
  return (
    <ReserveEnseignants nom="L'éditeur des traces">
      {(identifiant) =>
        aDesTraces(rencontre) ? (
          <div className={styles.page}>
            <Entete surtitre="Traces" titre="Éditeur" />
            <Editeur key={rencontre} rencontre={rencontre} identifiant={identifiant} traceDemandee={parametres.get("trace")} etapeDemandee={Number(parametres.get("etape") ?? 1) - 1} />
          </div>
        ) : (
          <div className={styles.page}>
            <Entete
              surtitre="Contenu du cours"
              titre="Traces"
              sousTitre="Les traces d'exécution que les étudiant·es font à la maison. Une modification enregistrée est en ligne tout de suite, pour tous les groupes."
            />
            <Liste />
          </div>
        )
      }
    </ReserveEnseignants>
  );
}

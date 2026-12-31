/**
 * Espace enseignant · Notions (/mon-espace/notions?rencontre=5) : ce qui compte dans chaque notion de la carte des notions
 * et de « Mes notions ».
 */
import React, { type JSX } from "react";
import { ReserveEnseignants } from "../AutoEvaluations/commun";
import Tableau from "./Tableau";

export default function Page(): JSX.Element {
  return <ReserveEnseignants nom="La gestion des notions">{(identifiant) => <Tableau identifiant={identifiant} />}</ReserveEnseignants>;
}

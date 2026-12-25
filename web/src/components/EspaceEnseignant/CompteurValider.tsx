import React, { type JSX } from "react";
import { useCompte } from "../Compte/CompteContext";
import Compteur from "../EspaceEtudiant/Compteur";
import { useAValider } from "./useAValider";

const AUCUN: string[] = [];

/** Nombre de rétroactions à valider. Chargé à la demande par le menu du compte (le suivi ne pèse pas sur les autres pages). */
export default function CompteurValider(): JSX.Element {
  const { uid, groupes } = useCompte();
  return <Compteur n={useAValider(uid ?? "", groupes ?? AUCUN)?.n ?? 0} texte="à valider" />;
}

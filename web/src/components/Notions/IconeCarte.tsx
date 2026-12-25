import React, { type JSX } from "react";
import { IconeStatut } from "../Exercices/SuiviGroupe";
import type { EtatCarte } from "./carte";

/** Pictogramme d'un statut de la carte : forme ET couleur différentes; décoratif, le statut est toujours aussi écrit. */
export default function IconeCarte({ etat, taille = 18 }: { etat: EtatCarte; taille?: number }): JSX.Element {
  if (etat === "maitrisee") return <IconeStatut statut="parfait" taille={taille} />;
  if (etat === "fragile") return <IconeStatut statut="a-ameliorer" taille={taille} />;
  if (etat === "pas-vue") return <IconeStatut statut="non-commence" taille={taille} />;
  return (
    <svg width={taille} height={taille} viewBox="0 0 16 16" aria-hidden style={{ flex: "none", verticalAlign: "middle" }}>
      <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--ex-erreur)" />
      <path d="M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6" stroke="var(--ex-fond)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

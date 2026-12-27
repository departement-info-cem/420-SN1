import React, { type JSX, type ReactNode } from "react";
import ex from "../Exercices/Exercices.module.css";
import type { EtatGroupe } from "../Exercices/suiviDonnees";

/** Titre, nombre d'étudiant·es et état du temps réel à gauche; actions de la page à droite. */
export default function EntetePage({
  titre,
  nb,
  etats,
  groupes,
  toutRecharger,
  children,
}: {
  titre: string;
  nb: number;
  etats: Record<string, EtatGroupe>;
  /** Groupes affichés. */
  groupes: readonly string[];
  toutRecharger: () => void;
  children?: ReactNode;
}): JSX.Element {
  const pret = groupes.every((g) => etats[g]?.pret);
  const sansIndex = groupes.some((g) => etats[g]?.sansIndex);
  const synchro = Math.max(0, ...groupes.map((g) => etats[g]?.synchroLe ?? 0));
  const heure = synchro > 0 ? `Dernière synchronisation : ${new Date(synchro).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" })}` : undefined;
  return (
    <div className={ex.enteteSuivi}>
      <div>
        <h1>{titre}</h1>
        <p className={ex.note}>
          {pret && `${nb} étudiant·e${nb > 1 ? "s" : ""} · `}
          <span title={heure}>{sansIndex ? "Mise à jour en temps réel indisponible" : "Mis à jour en temps réel"}</span>
          {/* Sans temps réel seulement : c'est alors la seule façon de voir les nouvelles remises. */}
          {sansIndex && (
            <>
              {" "}
              <button type="button" className="button button--sm button--secondary" onClick={toutRecharger}>
                Recharger
              </button>
            </>
          )}
        </p>
      </div>
      <div className={ex.actionsSuivi}>{children}</div>
    </div>
  );
}

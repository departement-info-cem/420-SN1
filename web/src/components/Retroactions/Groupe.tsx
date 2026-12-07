import React, { type JSX, useState } from "react";
import clsx from "clsx";
import CarteRetroaction from "./CarteRetroaction";
import { Chevron, Fleche } from "./Icones";
import { trier, type Groupe as DonneesGroupe, type TriRetroactions } from "./donnees";
import styles from "./styles.module.css";

/** Puces de tri : par date (récents/anciens) ou par note (critiques/meilleures). */
export function BoutonsTri({
  tri,
  onChange,
}: {
  tri: TriRetroactions;
  onChange: (tri: TriRetroactions) => void;
}): JSX.Element {
  const parDate = tri === "recent" || tri === "oldest";
  return (
    <>
      <button
        type="button"
        className={clsx(styles.puce, parDate && styles.puceActive)}
        onClick={() => onChange(tri === "recent" ? "oldest" : "recent")}
      >
        <Fleche haut={tri === "oldest"} />
        {tri === "oldest" ? "Anciens" : "Récents"}
      </button>
      <button
        type="button"
        className={clsx(styles.puce, !parDate && styles.puceActive)}
        onClick={() => onChange(tri === "worst" ? "best" : "worst")}
      >
        <Fleche haut={tri !== "best"} />
        {tri === "best" ? "Meilleures" : "Critiques"}
      </button>
    </>
  );
}

function couleurMoyenne(m: number): string {
  return m < 2.5 ? "var(--r1)" : m < 3.5 ? "var(--encre-2)" : "var(--r5)";
}

/** Répartition des notes d'un groupe, de 1 à 5 étoiles. */
function Distribution({ groupe }: { groupe: DonneesGroupe }): JSX.Element {
  const total = groupe.items.length;
  return (
    <span className={styles.distribution} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => {
        const nb = groupe.items.filter((r) => r.rating === n).length;
        return <span key={n} style={{ width: `${(nb / total) * 100}%`, background: `var(--r${n})` }} />;
      })}
    </span>
  );
}

/** Groupe de rétroactions (un sondage ou une page), repliable, avec son propre tri. */
export default function Groupe({
  groupe,
  ouvert,
  basculer,
  recherche,
}: {
  groupe: DonneesGroupe;
  ouvert: boolean;
  basculer: () => void;
  recherche: string;
}): JSX.Element {
  const [tri, setTri] = useState<TriRetroactions>("recent");

  return (
    <div className={styles.groupe}>
      <button type="button" className={styles.groupeEntete} onClick={basculer} aria-expanded={ouvert}>
        <Chevron ouvert={ouvert} />
        <span className={styles.groupeTitre} title={groupe.titre}>
          {groupe.titre || <span className={styles.sansTitre}>Sans identifiant</span>}
        </span>
        <Distribution groupe={groupe} />
        <span className={styles.moyenne} title={`Note moyenne sur ${groupe.items.length} rétroaction(s)`}>
          <strong style={{ color: couleurMoyenne(groupe.moyenne) }}>{groupe.moyenne.toFixed(1)}</strong>
          <span>· {groupe.items.length}</span>
        </span>
      </button>
      {ouvert && (
        <div className={styles.groupeContenu}>
          <div className={styles.barreTri}>
            <span>Tri</span>
            <BoutonsTri tri={tri} onChange={setTri} />
          </div>
          <div className={styles.groupeListe}>
            {trier(groupe.items, tri).map((r) => (
              <CarteRetroaction key={r.id} r={r} recherche={recherche} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export { couleurMoyenne };

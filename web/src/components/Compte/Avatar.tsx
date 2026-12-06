import React from "react";
import styles from "./styles.module.css";

/** Teintes des avatars générés (couleurs de la palette du Cégep, voir src/css/custom.css). */
const TEINTES = ["#0c3455", "#278637", "#d93b20", "#f37021", "#14b1e7", "#8dc640", "#fdb913", "#545454"];
const TEXTE_FONCE = new Set(["#14b1e7", "#8dc640", "#fdb913"]);

function hacher(texte: string): number {
  let h = 0;
  for (const c of texte) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h;
}

function initiales(nom: string): string {
  const mots = nom.trim().split(/[\s_.\-]+/).filter(Boolean);
  if (mots.length === 0) return "?";
  if (mots.length === 1) return Array.from(mots[0]).slice(0, 2).join("").toUpperCase();
  return (Array.from(mots[0])[0] + Array.from(mots[1])[0]).toUpperCase();
}

interface Props {
  /** Graine de la couleur (uid), stable même si le surnom change. */
  graine: string;
  /** Texte d'où proviennent les initiales (surnom, sinon matricule). */
  nom: string;
  image?: string | null;
  taille?: number;
}

/** Avatar rond : l'image téléversée, sinon les initiales sur une couleur tirée de l'uid. */
export default function Avatar({ graine, nom, image, taille = 32 }: Props): JSX.Element {
  const dimension = { width: taille, height: taille, fontSize: Math.round(taille * 0.4) };
  if (image) {
    return <img className={styles.avatar} src={image} alt="" style={dimension} />;
  }
  const teinte = TEINTES[hacher(graine) % TEINTES.length];
  return (
    <span
      className={styles.avatar}
      style={{ ...dimension, background: teinte, color: TEXTE_FONCE.has(teinte) ? "#0c3455" : "#fff" }}
      aria-hidden="true"
    >
      {initiales(nom)}
    </span>
  );
}

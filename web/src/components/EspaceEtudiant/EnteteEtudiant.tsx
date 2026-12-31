import React, { type JSX } from "react";
import Avatar from "../Compte/Avatar";
import CarteProfil from "../Compte/CarteProfil";
import { useCompte } from "../Compte/CompteContext";
import profilStyles from "../Compte/styles.module.css";
import { formaterDateLongue } from "../MonGroupe/monGroupe";
import { dateDuJour } from "../NavigationRapide/navigationRapide";
import OngletsEtudiant from "./OngletsEtudiant";
import type { CleOutil } from "./liens";

/**
 * Haut des pages de l'espace étudiant : avatar, surnom, groupe, puis onglets. Même place partout, pour que rien ne
 * bouge d'un onglet à l'autre. Le profil se modifie seulement à l'accueil. Absent de « Mon aide-mémoire », une page du cours.
 * `actif` absent : page sans onglet (« Mon journal »).
 */
export default function EnteteEtudiant({ actif }: { actif?: CleOutil }): JSX.Element {
  const { uid, groupe, profil } = useCompte();
  const sousTitre = `${groupe ? `Groupe ${groupe} · ` : ""}${formaterDateLongue(dateDuJour())}`;
  return (
    <>
      {actif === "accueil" ? (
        <CarteProfil accueil={sousTitre} />
      ) : (
        <div className={profilStyles.accueil}>
          <div className={profilStyles.entete}>
            <Avatar graine={uid!} nom={profil?.surnom || "Étudiant·e"} image={profil?.avatar} taille={60} />
            <div className={profilStyles.enteteTexte}>
              {/* Pas un titre : chaque page a le sien (h1). */}
              <div className={profilStyles.salut}>{profil?.surnom ? `Salut ${profil.surnom}` : "Bienvenue"}</div>
              <div className={profilStyles.sousTexte}>{sousTitre}</div>
            </div>
          </div>
        </div>
      )}
      <OngletsEtudiant actif={actif} />
    </>
  );
}

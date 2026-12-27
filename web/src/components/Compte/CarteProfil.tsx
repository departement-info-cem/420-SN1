import React, { useEffect, useState, type JSX } from "react";
import clsx from "clsx";
import { useHistory, useLocation } from "@docusaurus/router";
import { useCompte } from "./CompteContext";
import Avatar from "./Avatar";
import ModaleProfil from "./ModaleProfil";
import styles from "./styles.module.css";

/**
 * Carte de profil de la personne connectée : avatar, surnom et bouton pour les modifier (ModaleProfil.tsx). Facultatif :
 * la fenêtre ne s'ouvre jamais toute seule. `accueil` : sous-titre de l'en-tête. L'adresse ?profil=modifier (menu du
 * compte) ouvre la fenêtre.
 */
export default function CarteProfil({ accueil }: { accueil: string }): JSX.Element {
  const { uid, role, profil } = useCompte();
  const [edition, setEdition] = useState(false);
  const [succes, setSucces] = useState(false);
  const history = useHistory();
  const { search, pathname } = useLocation();
  const demande = new URLSearchParams(search).get("profil") === "modifier";

  const ouvrir = () => {
    setSucces(false);
    setEdition(true);
  };
  useEffect(() => {
    if (!demande) return;
    ouvrir();
    history.replace(pathname); // un rechargement ne rouvre pas la fenêtre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demande]);
  useEffect(() => {
    if (!succes) return undefined;
    const minuterie = window.setTimeout(() => setSucces(false), 5000);
    return () => window.clearTimeout(minuterie);
  }, [succes]);

  const nom = profil?.surnom || (role === "enseignant" ? "Enseignant·e" : "Étudiant·e");
  const action = profil ? "Modifier mon profil" : "Personnaliser mon profil";

  return (
    <div className={styles.accueil}>
      <div className={styles.entete}>
        <button type="button" className={styles.boutonAvatar} onClick={ouvrir} aria-label={action} title={action}>
          <Avatar graine={uid!} nom={nom} image={profil?.avatar} taille={60} />
          <span className={styles.pastilleCrayon} aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />
            </svg>
          </span>
        </button>
        <div className={styles.enteteTexte}>
          <h1>{profil?.surnom ? `Salut ${nom}` : "Bienvenue"}</h1>
          <div className={styles.sousTexte}>{accueil}</div>
        </div>
        <span role="status" className={styles.enregistre}>
          {succes && "✓ Profil enregistré"}
        </span>
        <button type="button" className={clsx("button button--sm", profil || role === "enseignant" ? "button--secondary" : "button--primary")} aria-haspopup="dialog" onClick={ouvrir}>
          {action}
        </button>
      </div>
      {edition && (
        <ModaleProfil
          fermer={() => setEdition(false)}
          enregistre={() => {
            setEdition(false);
            setSucces(true);
          }}
        />
      )}
    </div>
  );
}

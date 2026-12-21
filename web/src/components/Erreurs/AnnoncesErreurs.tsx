import React, { useEffect, useState, type JSX } from "react";
import { capterErreursGlobales, ecouterAnnonces, type AnnonceErreur } from "./signalerErreur";
import styles from "./Erreurs.module.css";

/** Durée d'affichage d'une annonce (elle reste tant que la souris est dessus). */
const DUREE = 10_000;

/**
 * Annonces d'erreur, en bas à droite de toutes les pages (montées une fois dans theme/Root.tsx) : chaque appel à
 * signalerErreur en affiche une, lisible, avec un bouton pour la fermer. Annoncées aux lecteurs d'écran (role="alert").
 * La même erreur répétée ne s'empile pas.
 */
export default function AnnoncesErreurs(): JSX.Element {
  const [annonces, setAnnonces] = useState<AnnonceErreur[]>([]);
  const [survol, setSurvol] = useState(false);

  // Erreurs internes de Firestore qui surgissent hors de notre code : captées une fois pour tout le site.
  useEffect(() => capterErreursGlobales(), []);

  useEffect(
    () =>
      ecouterAnnonces((a) =>
        setAnnonces((liste) => (liste.some((x) => x.message === a.message) ? liste : [...liste, a].slice(-3))),
      ),
    [],
  );

  useEffect(() => {
    if (!annonces.length || survol) return;
    const t = window.setTimeout(() => setAnnonces((liste) => liste.slice(1)), DUREE);
    return () => window.clearTimeout(t);
  }, [annonces, survol]);

  if (!annonces.length) return <div className={styles.pile} aria-live="assertive" />;
  return (
    <div className={styles.pile} aria-live="assertive" onMouseEnter={() => setSurvol(true)} onMouseLeave={() => setSurvol(false)}>
      {annonces.map((a) => (
        <div key={a.id} className={styles.annonce} role="alert">
          <span aria-hidden="true" className={styles.icone}>
            ⚠
          </span>
          <span className={styles.texte}>{a.message}</span>
          <button type="button" className={styles.fermer} aria-label="Fermer ce message" onClick={() => setAnnonces((liste) => liste.filter((x) => x.id !== a.id))}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

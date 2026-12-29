import React, { useEffect, useRef, useState, type JSX } from "react";
import styles from "./styles.module.css";

interface Props {
  /** Identifiant de la vidéo : la partie après « embed/ » ou « youtu.be/ », sans « ?si=… ». */
  id: string;
  /** Titre affiché avant le chargement et lu par les lecteurs d'écran. */
  titre: string;
  /** Largeur maximale en pixels (pleine largeur par défaut). */
  largeur?: number;
}

/**
 * Vidéo YouTube chargée seulement après un clic (loi 25) : avant, rien n'est demandé à Google, pas même la vignette.
 * À utiliser au lieu d'un <iframe> YouTube dans les pages. Offerte dans tous les .mdx (src/theme/MDXComponents.js).
 */
export default function VideoYouTube({ id, titre, largeur }: Props): JSX.Element {
  const [chargee, setChargee] = useState(false);
  const lecteur = useRef<HTMLIFrameElement>(null);

  // Le bouton disparaît au clic : le focus passe à la vidéo pour ne pas être perdu au clavier.
  useEffect(() => {
    if (chargee) lecteur.current?.focus();
  }, [chargee]);

  return (
    <div className={styles.cadre} style={largeur ? { maxWidth: largeur } : undefined}>
      {chargee ? (
        <iframe
          ref={lecteur}
          className={styles.lecteur}
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
          title={titre}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button type="button" className={styles.bouton} onClick={() => setChargee(true)}>
          <svg className={styles.icone} viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="24" />
            <path d="M19 15l15 9-15 9z" />
          </svg>
          <span className={styles.titre}>Regarder la vidéo : {titre}</span>
          <span className={styles.note}>En la lançant, votre adresse IP est transmise à YouTube (Google).</span>
        </button>
      )}
    </div>
  );
}

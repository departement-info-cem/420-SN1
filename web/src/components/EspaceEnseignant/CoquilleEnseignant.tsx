import React, { useEffect, useId, useRef, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useLocation } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import Compteur from "../EspaceEtudiant/Compteur";
import EtatCle from "../Identites/EtatCle";
import { useEchus } from "./echus";
import { ACCUEIL, CLE, SECTIONS, outilActif, sectionOuverte, type CleOutilEnseignant, type OutilEnseignant, type SectionEnseignant } from "./liens";
import styles from "./Coquille.module.css";

/** Écrans qui ne montrent rien de chiffré : pas de bouton de la clé. */
const SANS_CLE: CleOutilEnseignant[] = ["regles", "administration", "autoevaluations", "traces", "gestion-notions", "solutions"];

/** Sections ouvertes ou fermées par l'enseignant·e, gardées dans ce navigateur. */
const MEMOIRE = "sn1-menu-enseignant";
function lireChoix(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(MEMOIRE) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** Menu réduit à ses icônes (grand écran seulement), gardé dans ce navigateur. */
const MEMOIRE_REDUIT = "sn1-menu-enseignant-reduit";
function lireReduit(): boolean {
  try {
    return localStorage.getItem(MEMOIRE_REDUIT) === "1";
  } catch {
    return false;
  }
}

const Fleche = (): JSX.Element => (
  <svg className={styles.fleche} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M2 4l4 4 4-4" />
  </svg>
);

const Echus = (): JSX.Element => <Compteur n={useEchus()} texte="à supprimer (loi 25)" />;

/** Seul compteur du menu : à côté de « Groupes », ou du titre « Administration » quand la section est fermée. */
const compteurDe = (o: OutilEnseignant): ReactNode => o.cle === "administration" && o.onglet === "groupes" && (
  <span key={o.vers} className={styles.compteur}>
    <Echus />
  </span>
);

/**
 * Menu latéral des outils des enseignant·es, autour de chaque écran de l'espace. Sans enseignant·e connecté·e, l'écran est
 * rendu seul (il affiche lui-même le chargement, la connexion ou le refus). Écran étroit : le menu se déplie au-dessus.
 */
export default function CoquilleEnseignant({ actif, children }: { actif: CleOutilEnseignant; children: ReactNode }): JSX.Element {
  const { statut, role, admin, horsLigne } = useCompte();
  if (horsLigne || statut !== "connecte" || role !== "enseignant") return <>{children}</>;
  return (
    <Cadre actif={actif} admin={!!admin}>
      {children}
    </Cadre>
  );
}

/** Rendu seulement une fois la session connue, donc dans le navigateur : localStorage peut être lu dès le premier rendu. */
function Cadre({ actif, admin, children }: { actif: CleOutilEnseignant; admin: boolean; children: ReactNode }): JSX.Element {
  const [reduit, setReduit] = useState(lireReduit);
  const basculer = () => {
    setReduit(!reduit);
    try {
      localStorage.setItem(MEMOIRE_REDUIT, reduit ? "0" : "1");
    } catch {
      // Stockage refusé : le choix vaut pour cette page seulement.
    }
  };
  return (
    <div className={clsx(styles.coquille, reduit && styles.reduit)}>
      <Menu actif={actif} admin={admin} reduit={reduit} basculerReduit={basculer} />
      <div className={styles.contenu}>
        {!SANS_CLE.includes(actif) && (
          <div className={clsx(styles.barreCle, actif === "suivi" && styles.barreCleLarge)}>
            <EtatCle />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

function Menu({ actif, admin, reduit, basculerReduit }: { actif: CleOutilEnseignant; admin: boolean; reduit: boolean; basculerReduit: () => void }): JSX.Element {
  const { pathname, search } = useLocation();
  const [deplie, setDeplie] = useState(false);
  const [choix, setChoix] = useState(lireChoix);
  const id = useId();
  useEffect(() => setDeplie(false), [pathname, search]);

  // Menu réduit : hauteur du nom affiché à côté de l'icône survolée ou choisie au clavier, même quand le menu a défilé.
  const nav = useRef<HTMLElement>(null);
  const placerNom = () =>
    nav.current?.querySelectorAll<HTMLElement>(`.${styles.lien}:is(:hover, :focus-visible)`).forEach((l) => {
      const { top, height } = l.getBoundingClientRect();
      l.style.setProperty("--milieu", `${top + height / 2}px`);
    });

  const courant = outilActif(actif, search);
  // Section de la page affichée fermée à la main : seulement pour cette page (en arrivant sur une autre, elle est ouverte).
  const [fermeeSur, setFermeeSur] = useState<string>();
  const basculer = (s: SectionEnseignant) => {
    const ouvrir = !sectionOuverte(s, choix, courant, fermeeSur);
    setChoix((avant) => ({ ...avant, [s.cle]: ouvrir }));
    if (courant && s.outils.includes(courant)) setFermeeSur(ouvrir ? undefined : courant.vers);
  };
  useEffect(() => {
    try {
      localStorage.setItem(MEMOIRE, JSON.stringify(choix));
    } catch {
      // Stockage refusé : les choix valent pour cette page seulement.
    }
  }, [choix]);
  const lien = (o: OutilEnseignant) => (
    <Link to={o.vers} className={styles.lien} aria-current={o === courant ? "page" : undefined}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={o.icone} />
      </svg>
      <span className={styles.nom}>{o.nom}</span>
      {compteurDe(o)}
    </Link>
  );

  return (
    <nav ref={nav} className={styles.lateral} aria-label="Outils des enseignant·es" onPointerOver={placerNom} onFocus={placerNom}>
      <button type="button" className={styles.deplier} aria-expanded={deplie} aria-controls={id} onClick={() => setDeplie(!deplie)}>
        <span className={styles.discret}>Outils :</span> {(courant ?? CLE).nom}
        <Fleche />
      </button>
      <div id={id} className={clsx(styles.sections, deplie && styles.sectionsOuvertes)} onScroll={placerNom}>
        {lien(ACCUEIL)}
        {SECTIONS.filter((s) => !s.admin || admin).map((s) => {
          const ouverte = sectionOuverte(s, choix, courant, fermeeSur);
          return (
            <div key={s.cle} className={styles.section}>
              <button type="button" className={styles.titre} aria-expanded={ouverte} aria-controls={`${id}-${s.cle}`} onClick={() => basculer(s)}>
                <span className={styles.nom}>{s.titre}</span>
                {!ouverte && s.outils.map(compteurDe)}
                <Fleche />
              </button>
              <ul id={`${id}-${s.cle}`} hidden={!ouverte}>
                {s.outils.map((o) => (
                  <li key={o.vers}>{lien(o)}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <button type="button" className={clsx(styles.lien, styles.reduire)} onClick={basculerReduit}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 6l-6 6 6 6M18 6l-6 6 6 6" />
        </svg>
        <span className={styles.nom}>{reduit ? "Agrandir le menu" : "Réduire le menu"}</span>
      </button>
    </nav>
  );
}

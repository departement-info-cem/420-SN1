import React, { Suspense, lazy, useEffect, useId, useRef, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useBaseUrlUtils } from "@docusaurus/useBaseUrl";
import { useLocation } from "@docusaurus/router";
import Compteur from "../EspaceEtudiant/Compteur";
import { CLE, MENU } from "../EspaceEnseignant/liens";
import { LIEN_JOURNAL, LIEN_PROFIL, NOM_IAG, OUTILS } from "../EspaceEtudiant/liens";
import { useAClasser } from "../EspaceEtudiant/useAClasser";
import { useExercices } from "../Exercices/ExercicesContext";
import { useCompte } from "./CompteContext";
import Avatar from "./Avatar";
import styles from "./MenuCompte.module.css";

/** Chargé à l'ouverture du menu : les données des notions ne pèsent pas sur les autres pages du site. */
const CompteurNotions = lazy(() => import("../EspaceEtudiant/CompteurNotions"));

const Icone = ({ trace }: { trace: string }): JSX.Element => (
  <svg className={styles.icone} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={trace} />
  </svg>
);
const PROFIL = "M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7";
const REGLAGE = "M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4a2 2 0 1 0 0-4M8 15a2 2 0 1 0 0 4a2 2 0 1 0 0-4";
const JOURNAL = "M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 3v18M11.500 8H16M11.500 12H16";
const SORTIE = "M10 4H5v16h5M14 8l4 4-4 4M18 12H9";

/**
 * Menu de l'avatar, espace étudiant ou enseignant (bouton qui affiche une liste de liens). Se ferme avec Échap, un clic ailleurs, la sortie
 * du focus ou un changement de page. `mobile` : la liste se déplie dans le menu latéral du site.
 */
export default function MenuCompte({ nom, mobile = false, className, onNaviguer }: { nom: string; mobile?: boolean; className?: string; onNaviguer?: () => void }): JSX.Element {
  const { uid, role, groupe, groupes, profil, deconnecter } = useCompte();
  const { ouvrirConsentement } = useExercices();
  const { pathname, search } = useLocation();
  const { withBaseUrl } = useBaseUrlUtils();
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const aClasser = useAClasser();
  const enseignant = role === "enseignant";

  useEffect(() => setOuvert(false), [pathname, search]);
  useEffect(() => {
    if (!ouvert || mobile) return undefined;
    const ailleurs = (e: Event) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOuvert(false);
      bouton.current?.focus();
    };
    document.addEventListener("pointerdown", ailleurs);
    document.addEventListener("focusin", ailleurs);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", ailleurs);
      document.removeEventListener("focusin", ailleurs);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert, mobile]);

  const choisir = (action?: () => void) => () => {
    setOuvert(false);
    onNaviguer?.();
    action?.();
  };
  const lien = (cle: string, texte: string, vers: string, icone: string, plus?: ReactNode) => (
    <li key={cle}>
      <Link className={styles.lien} to={vers} aria-current={cle !== "profil" && withBaseUrl(vers.split("?")[0]) === pathname ? "page" : undefined} onClick={choisir()}>
        <Icone trace={icone} />
        {texte}
        {plus}
      </Link>
    </li>
  );
  const action = (texte: string, icone: string, faire: () => void) => (
    <li>
      <button type="button" className={styles.lien} onClick={choisir(faire)}>
        <Icone trace={icone} />
        {texte}
      </button>
    </li>
  );

  const avatar = (taille: number) => <Avatar graine={uid!} nom={nom} image={profil?.avatar} taille={taille} />;
  const compteurs: Record<string, ReactNode> = enseignant
    ? {}
    : { notions: <Suspense fallback={null}><CompteurNotions /></Suspense>, aide: <Compteur n={aClasser} texte="à classer" /> };
  const liste = ouvert && (
    <div id={id} className={clsx(styles.panneau, mobile && styles.panneauMobile)}>
      {!mobile && (
        <div className={styles.identite}>
          {avatar(44)}
          <div>
            <strong>{nom}</strong>
            <div className={styles.discret}>
              {enseignant ? `Enseignant·e${groupes?.length ? ` · ${groupes.length} groupe${groupes.length > 1 ? "s" : ""}` : ""}` : `Étudiant·e${groupe ? ` · Groupe ${groupe}` : ""}`}
            </div>
          </div>
        </div>
      )}
      <ul>
        {(enseignant ? MENU : OUTILS).map((o) => lien(o.cle, o.nom, o.vers, o.icone, compteurs[o.cle]))}
      </ul>
      <ul>
        {lien("profil", "Modifier mon profil", LIEN_PROFIL, PROFIL)}
        {!enseignant && lien("journal", "Mon journal", LIEN_JOURNAL, JOURNAL)}
        {enseignant ? lien(CLE.cle, CLE.nom, CLE.vers, CLE.icone) : action(NOM_IAG, REGLAGE, ouvrirConsentement)}
        {action("Me déconnecter", SORTIE, () => void deconnecter())}
      </ul>
    </div>
  );
  const attributs = { type: "button", "aria-expanded": ouvert, "aria-controls": ouvert ? id : undefined, onClick: () => setOuvert(!ouvert) } as const;

  if (mobile) {
    return (
      <li className="menu__list-item">
        <button {...attributs} className={clsx("menu__link", styles.boutonMobile, className)}>
          {avatar(22)} {nom} <Fleche />
        </button>
        {liste}
      </li>
    );
  }
  return (
    <div ref={racine} className={clsx("navbar__item", styles.racine, className)}>
      <button ref={bouton} {...attributs} className={styles.bouton} aria-label={`Menu du compte : ${nom}`} title={nom}>
        {avatar(22)}
        <span className={styles.nom}>{nom}</span>
        <Fleche />
      </button>
      {liste}
    </div>
  );
}

const Fleche = (): JSX.Element => (
  <svg className={styles.fleche} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M2 4l4 4 4-4" />
  </svg>
);

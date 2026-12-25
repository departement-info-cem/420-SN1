import React, { useEffect, useId, useState, type JSX, type ReactNode } from "react";
import clsx from "clsx";
import Link from "@docusaurus/Link";
import { useLocation } from "@docusaurus/router";
import { useCompte } from "../Compte/CompteContext";
import EtatCle from "../Identites/EtatCle";
import CompteurValider from "./CompteurValider";
import { SECTIONS, type CleOutilEnseignant } from "./liens";
import styles from "./Coquille.module.css";

/** Écrans qui ne montrent rien de chiffré : pas de bouton de la clé. */
const SANS_CLE: CleOutilEnseignant[] = ["regles", "administration", "solutions"];

/**
 * Menu latéral des outils des enseignant·es, autour de chaque écran de l'espace. Sans enseignant·e connecté·e, l'écran est
 * rendu seul (il affiche lui-même le chargement, la connexion ou le refus). Écran étroit : le menu se déplie au-dessus.
 */
export default function CoquilleEnseignant({ actif, children }: { actif: CleOutilEnseignant; children: ReactNode }): JSX.Element {
  const { statut, role, admin, horsLigne } = useCompte();
  const { pathname } = useLocation();
  const [ouvert, setOuvert] = useState(false);
  const id = useId();
  useEffect(() => setOuvert(false), [pathname]);

  if (horsLigne || statut !== "connecte" || role !== "enseignant") return <>{children}</>;
  const nom = SECTIONS.flatMap((s) => s.outils).find((o) => o.cle === actif)?.nom;
  return (
    <div className={styles.coquille}>
      <nav className={styles.lateral} aria-label="Outils des enseignant·es">
        <button type="button" className={styles.deplier} aria-expanded={ouvert} aria-controls={id} onClick={() => setOuvert(!ouvert)}>
          <span className={styles.discret}>Outils :</span> {nom}
          <svg className={styles.fleche} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M2 4l4 4 4-4" />
          </svg>
        </button>
        <div id={id} className={clsx(styles.sections, ouvert && styles.sectionsOuvertes)}>
          {SECTIONS.map((s, i) => (
            <div key={s.titre ?? "accueil"} role="group" aria-labelledby={s.titre && `${id}-${i}`}>
              {s.titre && (
                <div id={`${id}-${i}`} className={styles.titre}>
                  {s.titre}
                </div>
              )}
              <ul>
                {s.outils
                  .filter((o) => !o.admin || admin)
                  .map((o) => (
                    <li key={o.cle}>
                      <Link to={o.vers} className={styles.lien} aria-current={o.cle === actif ? "page" : undefined}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d={o.icone} />
                        </svg>
                        <span className={styles.nom}>{o.nom}</span>
                        {o.cle === "validation" && <CompteurValider />}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      <div className={styles.contenu}>
        {!SANS_CLE.includes(actif) && (
          <div className={styles.barreCle}>
            <EtatCle />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

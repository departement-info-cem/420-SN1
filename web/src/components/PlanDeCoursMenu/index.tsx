import React, { useEffect, useRef, useState } from "react";
import useBaseUrl from "@docusaurus/useBaseUrl";
import styles from "./PlanDeCoursMenu.module.css";

interface DocumentPdf {
  label: string;
  file: string; // dans web/static/pdf
}

interface Section {
  titre: string;
  documents: DocumentPdf[];
}

// Menu « Documents » de l'accueil : documents de référence, ouverts dans une nouvelle fenêtre.
const SECTIONS: Section[] = [
  {
    titre: "Plan de cours",
    documents: [
      { label: "Plan de cours A26", file: "PC_2026A_420-SN1-RE_Departement-Informatique.pdf" },
      { label: "Annexe - Département informatique", file: "PC_2026A_ANNEXE_Département-Informatique.pdf" },
      { label: "Annexe - Kevin et Mathieu", file: "PC_2026A_ANNEXE_Kevin_Mathieu.pdf" },
      { label: "Annexe - Joris", file: "PC_2026A_ANNEXE_Joris.pdf" },
    ],
  },
  {
    titre: "Cégep",
    documents: [{ label: "Calendrier scolaire 2026-2027", file: "Calendrier-2026-2027.pdf" }],
  },
];

/**
 * Clavier : flèche bas ouvre le menu et place le focus sur le premier document (Entrée ou Espace l'ouvre aussi);
 * flèches haut/bas, Début et Fin pour se déplacer; Échap referme et rend le focus au bouton.
 */
export default function PlanDeCoursMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const boutonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Base URL des PDF (gère le sous-chemin /420-SN1/ du site)
  const pdfBase = useBaseUrl("/pdf/");

  // Fermer le menu lorsqu'on clique ou déplace le focus en dehors
  useEffect(() => {
    if (!open) return;
    const fermerSiDehors = (event: Event) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", fermerSiDehors);
    document.addEventListener("focusin", fermerSiDehors);
    return () => {
      document.removeEventListener("mousedown", fermerSiDehors);
      document.removeEventListener("focusin", fermerSiDehors);
    };
  }, [open]);

  const elements = () =>
    Array.from(menuRef.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]') ?? []);

  const ouvrir = (focusPremier: boolean) => {
    setOpen(true);
    if (focusPremier) requestAnimationFrame(() => elements()[0]?.focus());
  };

  const fermer = () => {
    setOpen(false);
    boutonRef.current?.focus();
  };

  const clavierBouton = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      ouvrir(true);
    }
  };

  const clavierMenu = (e: React.KeyboardEvent) => {
    const liste = elements();
    const i = liste.indexOf(document.activeElement as HTMLAnchorElement);
    const aller = (j: number) => liste[(j + liste.length) % liste.length]?.focus();
    if (e.key === "ArrowDown") aller(i + 1);
    else if (e.key === "ArrowUp") aller(i - 1);
    else if (e.key === "Home") aller(0);
    else if (e.key === "End") aller(liste.length - 1);
    else if (e.key === "Escape") fermer();
    else return;
    e.preventDefault();
  };

  return (
    <div className={styles.menuContainer} ref={containerRef}>
      <button
        ref={boutonRef}
        type="button"
        className={`${styles.menuButton} ${open ? styles.active : ""}`}
        onClick={() => (open ? setOpen(false) : ouvrir(false))}
        onKeyDown={clavierBouton}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="menu-documents"
      >
        <span className={styles.icon} aria-hidden="true">📄</span>
        <span className={styles.label}>Documents</span>
        <span className={styles.caret} aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>

      {open && (
        <div
          id="menu-documents"
          ref={menuRef}
          className={styles.dropdown}
          role="menu"
          aria-label="Documents (s'ouvrent dans une nouvelle fenêtre)"
          onKeyDown={clavierMenu}
        >
          {SECTIONS.map((section) => (
            <div key={section.titre} role="group" aria-label={section.titre}>
              <div className={styles.sectionTitre} aria-hidden="true">{section.titre}</div>
              {section.documents.map((doc) => (
                <a
                  key={doc.file}
                  className={styles.dropdownItem}
                  role="menuitem"
                  href={pdfBase + encodeURIComponent(doc.file)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                >
                  {doc.label}
                </a>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

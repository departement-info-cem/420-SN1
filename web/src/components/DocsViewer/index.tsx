import React, { useState } from "react";
import styles from "./DocsViewer.module.css";
import { useMonGroupe } from "../MonGroupe";

interface TabConfig {
  id: string;
  label: string;
  icon?: React.ReactNode;
  // Onglet ordinaire : contenu affiché sous les onglets.
  component?: React.ReactNode;
  // Onglet lien : ouvre cette adresse dans une nouvelle fenêtre au lieu d'afficher un contenu.
  // Les onglets liens sont placés avant le contenu « extra » (menu), dont un séparateur les sépare.
  href?: string;
  // Onglet propre à un enseignant (nom tel que dans les calendriers de sidebars.js) :
  // un étudiant connecté ne voit que celui de l'enseignant de son groupe, libellé « Horaire de … ».
  enseignant?: string;
}

interface DocsViewerProps {
  tabs: TabConfig[];
  defaultTabId?: string;
  // Contenu additionnel affiché après les liens, à droite d'un séparateur (ex : menu Documents)
  extra?: React.ReactNode;
}

export default function DocsViewer({ tabs, defaultTabId, extra }: DocsViewerProps) {
  const [activeTabId, setActiveTabId] = useState<string>(
    defaultTabId || tabs[0]?.id || ""
  );
  const monGroupe = useMonGroupe();

  const visibles = tabs.filter(
    (tab) => !monGroupe || !tab.enseignant || tab.enseignant === monGroupe.enseignant
  );
  const vues = visibles.filter((tab) => !tab.href);
  const liens = visibles.filter((tab) => tab.href);
  // Une seule vue : son contenu est toujours affiché, sans bouton d'onglet
  const activeTab = vues.length === 1 ? vues[0] : vues.find((tab) => tab.id === activeTabId);
  const libelle = (tab: TabConfig) =>
    monGroupe && tab.enseignant ? `Horaire de ${tab.label}` : tab.label;

  return (
    <div className={styles.container}>
      <nav className={styles.toggleContainer} aria-label="Documents et liens du cours">
        {vues.length > 1 && vues.map((tab) => (
          <button
            key={tab.id}
            className={`${styles.toggleButton} ${
              activeTabId === tab.id ? styles.active : ""
            }`}
            onClick={() => setActiveTabId(tab.id)}
          >
            {tab.icon && <span className={styles.tabIcon}>{tab.icon}</span>}
            <span className={styles.tabLabel}>{tab.label}</span>
          </button>
        ))}
        {liens.map((tab) => (
          <a
            key={tab.id}
            className={`${styles.toggleButton} ${styles.lien}`}
            href={tab.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${libelle(tab)} (nouvelle fenêtre)`}
            title={`${libelle(tab)} (nouvelle fenêtre)`}
          >
            {tab.icon && <span className={styles.tabIcon} aria-hidden="true">{tab.icon}</span>}
            <span className={styles.tabLabel}>{libelle(tab)}</span>
          </a>
        ))}
        {/* Liens directs (les plus consultés) d'abord, puis le menu (ex : Documents) après un séparateur */}
        {extra && liens.length > 0 && <span className={styles.separateur} aria-hidden="true" />}
        {extra}
      </nav>

      <div className={styles.viewContainer}>
        {activeTab && activeTab.component}
      </div>
    </div>
  );
}

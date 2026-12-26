import React, { type JSX } from "react";
import { demanderCle } from "./demandeCle";
import { useCleDeverrouillee } from "./magasin";
import { CHIFFRE } from "./numeros";
import styles from "./Identites.module.css";

/**
 * Valeur chiffrée : un clic demande la clé. Hors du parcours au clavier (plusieurs par ligne) : le bouton de la barre
 * d'onglets fait la même chose. Encore chiffrée avec la clé saisie : fiche ajoutée avant la création de cette clé.
 */
export default function Chiffre(): JSX.Element {
  if (useCleDeverrouillee()) {
    return (
      <span className={styles.inaccessible} title="Pas encore accessible avec ta clé">
        {CHIFFRE}
      </span>
    );
  }
  return (
    <button type="button" tabIndex={-1} className={styles.chiffre} title="Cliquer pour afficher (demande ta clé)" onClick={() => demanderCle("afficher les noms, les matricules et les comptes GitHub")}>
      {CHIFFRE}
    </button>
  );
}

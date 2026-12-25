/**
 * Demander la clé au moment où une action en a besoin : la fenêtre de saisie s'ouvre avec la raison, puis l'action
 * reprend toute seule. La fenêtre est affichée par le bouton de la clé (EtatCle), présent dans la barre d'onglets.
 */
import { cleCourante } from "./magasin";

export interface DemandeCle {
  /** Complète « Pour …, colle ta clé privée. » (ex. « modifier un étudiant »). */
  raison: string;
  /** Lancée après la saisie de la bonne clé; rien si la fenêtre est annulée. */
  suite?: () => void;
}

let hote: ((demande: DemandeCle) => void) | null = null;

export function brancherHote(ouvrir: (demande: DemandeCle) => void): () => void {
  hote = ouvrir;
  return () => {
    if (hote === ouvrir) hote = null;
  };
}

/** Lance « suite » tout de suite si la clé est déjà saisie. */
export function demanderCle(raison: string, suite?: () => void): void {
  if (cleCourante()) suite?.();
  else hote?.({ raison, suite });
}
